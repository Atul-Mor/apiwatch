import dns from "node:dns";
import net from "node:net";
import axios from "axios";
import { validateResponse } from "./validator.js";
import { compareResponses } from "./responseComparator.js";
import { explainError } from "../utils/errorExplainer.js";

const REQUEST_TIMEOUT_MS = 10000;
const DNS_LOOKUP_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const blockedHostSuffixes = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".intranet",
  ".home.arpa",
  ".test",
  ".invalid",
  ".example",
  ".onion",
  ".arpa",
];

function normalizeHostname(hostname) {
  return hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

function unsafeUrlError(message, code) {
  const error = new Error(message);
  error.statusCode = 400;
  if (code) {
    error.code = code;
  }
  return error;
}

function ipv4ToNumber(address) {
  return address.split(".").reduce((value, part) => (value * 256 + Number(part)) >>> 0, 0);
}

function ipv4InRange(address, base, bits) {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4ToNumber(address) & mask) === (ipv4ToNumber(base) & mask);
}

function ipv4FromNumber(value) {
  return [24n, 16n, 8n, 0n]
    .map((shift) => Number((value >> shift) & 255n))
    .join(".");
}

function parseIpv6(address) {
  const normalized = address.toLowerCase().split("%")[0];
  if (normalized.includes(".")) {
    const lastColon = normalized.lastIndexOf(":");
    const ipv4 = normalized.slice(lastColon + 1);
    if (net.isIPv4(ipv4) !== 4) {
      return null;
    }
    const parts = ipv4.split(".").map(Number);
    const first = ((parts[0] << 8) | parts[1]).toString(16);
    const second = ((parts[2] << 8) | parts[3]).toString(16);
    address = `${normalized.slice(0, lastColon + 1)}${first}:${second}`;
  } else {
    address = normalized;
  }

  const halves = address.split("::");
  if (halves.length > 2) {
    return null;
  }
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) {
    return null;
  }
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) {
    return null;
  }
  return groups.reduce((value, part) => (value << 16n) | BigInt(`0x${part}`), 0n);
}

function ipv6Range(start, prefixLength) {
  return {
    start,
    end: start + (1n << BigInt(128 - prefixLength)),
  };
}

export function isPublicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) {
    const blockedRanges = [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.88.99.0", 24],
      ["192.31.196.0", 24],
      ["192.52.193.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["192.175.48.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ];
    return !blockedRanges.some(([base, bits]) => ipv4InRange(address, base, bits));
  }

  if (family !== 6 || address.includes("%")) {
    return false;
  }

  const value = parseIpv6(address);
  if (value === null) {
    return false;
  }

  const mappedIpv4Prefix = 0xffffn;
  if ((value >> 32n) === mappedIpv4Prefix) {
    return isPublicAddress(ipv4FromNumber(value & 0xffffffffn));
  }

  const globalUnicastStart = 0x20000000000000000000000000000000n;
  const globalUnicastEnd = 0x40000000000000000000000000000000n;
  const blockedRanges = [
    ipv6Range(0x20010000000000000000000000000000n, 23),
    ipv6Range(0x20010db8000000000000000000000000n, 32),
    ipv6Range(0x20020000000000000000000000000000n, 16),
    ipv6Range(0x3ffe0000000000000000000000000000n, 16),
    ipv6Range(0x3fff0000000000000000000000000000n, 20),
  ];

  return (
    value >= globalUnicastStart &&
    value < globalUnicastEnd &&
    !blockedRanges.some(({ start, end }) => value >= start && value < end)
  );
}

export function validateTargetUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw unsafeUrlError("URL must be a valid absolute HTTP or HTTPS address.");
  }

  const hostname = normalizeHostname(url.hostname);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !hostname ||
    url.username ||
    url.password
  ) {
    throw unsafeUrlError("Only HTTP or HTTPS URLs without embedded credentials are allowed.");
  }

  if (
    hostname === "localhost" ||
    !hostname.includes(".") && net.isIP(hostname) === 0 ||
    blockedHostSuffixes.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw unsafeUrlError("Local and internal hostnames are not allowed.");
  }

  if (net.isIP(hostname) && !isPublicAddress(hostname)) {
    throw unsafeUrlError("Private, reserved, and local IP addresses are not allowed.");
  }

  return url;
}

export async function assertSafeUrl(value, lookup = dns.promises.lookup) {
  const url = validateTargetUrl(value);
  const hostname = normalizeHostname(url.hostname);
  if (net.isIP(hostname)) {
    return { url, address: hostname, family: net.isIP(hostname) };
  }

  let addresses;
  try {
    let timer;
    // dns.lookup uses the OS resolver and cannot be cancelled; this bounds waiting, not the lookup itself.
    const lookupPromise = lookup(hostname, { all: true, verbatim: true });
    const timeoutPromise = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        const error = new Error(`DNS lookup for "${hostname}" timed out.`);
        error.code = "ETIMEDOUT";
        reject(error);
      }, DNS_LOOKUP_TIMEOUT_MS);
    });

    try {
      addresses = await Promise.race([lookupPromise, timeoutPromise]);
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    throw unsafeUrlError(
      `Could not resolve API hostname "${hostname}": ${error.message}`,
      error.code,
    );
  }

  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw unsafeUrlError(
      "The API hostname resolves to a private, reserved, or internal address.",
    );
  }

  return { url, ...addresses[0] };
}

export async function runApiCheck(check) {
  const startedAt = Date.now();
  const result = {
    runAt: new Date(),
    status: null,
    durationMs: null,
    responseReceived: false,
    passed: false,
    errors: [],
    explanation: "",
    comparison: { matches: null, changes: [] },
  };

  try {
    const target = await assertSafeUrl(check.url);
    const expectedHostname = normalizeHostname(target.url.hostname);
    const pinnedLookup = (hostname, options, callback) => {
      if (normalizeHostname(hostname) !== expectedHostname) {
        callback(new Error("Request attempted to resolve an unexpected hostname."));
        return;
      }
      const answer = { address: target.address, family: target.family };
      if (options && options.all) {
        callback(null, [answer]);
      } else {
        callback(null, answer.address, answer.family);
      }
    };

    const response = await axios.get(check.url, {
      timeout: REQUEST_TIMEOUT_MS,
      maxContentLength: MAX_RESPONSE_BYTES,
      maxBodyLength: MAX_RESPONSE_BYTES,
      maxRedirects: 0,
      proxy: false,
      lookup: pinnedLookup,
      validateStatus: () => true,
    });

    result.status = response.status;
    result.durationMs = Date.now() - startedAt;
    result.responseReceived = true;
    result.responseBody = response.data;

    const validation = validateResponse(
      { status: response.status, data: response.data },
      check,
    );
    result.errors = validation.errors;
    result.passed = validation.valid;
    if (check.baseline?.savedAt) {
      result.comparison = compareResponses(
        check.baseline.responseBody,
        response.data,
      );
    }
    if (!result.passed) {
      result.explanation = explainError({
        status: response.status,
        errors: validation.errors,
      });
    }
  } catch (error) {
    result.durationMs = Date.now() - startedAt;
    result.errors = [error.message];
    result.explanation = explainError({
      code: error.code,
      message: error.message,
    });
  }

  return result;
}
