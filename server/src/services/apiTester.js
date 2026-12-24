import dns from "node:dns";
import net from "node:net";
import axios from "axios";
import { validateResponse } from "./validator.js";
import { compareResponses } from "./responseComparator.js";
import { explainError } from "../utils/errorExplainer.js";

const REQUEST_TIMEOUT_MS = 10000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const blockedHostSuffixes = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".intranet",
];

function normalizeHostname(hostname) {
  return hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

function unsafeUrlError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function ipv4ToNumber(address) {
  return address.split(".").reduce((value, part) => (value * 256 + Number(part)) >>> 0, 0);
}

function ipv4InRange(address, base, bits) {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4ToNumber(address) & mask) === (ipv4ToNumber(base) & mask);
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
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ];
    return !blockedRanges.some(([base, bits]) => ipv4InRange(address, base, bits));
  }

  if (family !== 6 || address.includes("%") || address.toLowerCase().startsWith("::ffff:")) {
    return false;
  }

  const value = parseIpv6(address);
  if (value === null) {
    return false;
  }

  const globalUnicastStart = 0x20000000000000000000000000000000n;
  const globalUnicastEnd = 0x40000000000000000000000000000000n;
  const blockedRanges = [
    [0x20010000000000000000000000000000n, 0x20010000000000000000000000000000n + (1n << 96n)],
    [0x20010db8000000000000000000000000n, 0x20010dc0000000000000000000000000n],
    [0x20020000000000000000000000000000n, 0x20030000000000000000000000000000n],
    [0x3fff0000000000000000000000000000n, 0x40000000000000000000000000000000n],
  ];

  return (
    value >= globalUnicastStart &&
    value < globalUnicastEnd &&
    !blockedRanges.some(([start, end]) => value >= start && value < end)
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
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch (error) {
    throw unsafeUrlError(`Could not resolve API hostname "${hostname}": ${error.message}`);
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

  try {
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
    if (check.baseline) {
      result.comparison = compareResponses(check.baseline, {
        status: response.status,
        responseBody: response.data,
      });
      if (!result.comparison.matches) {
        result.errors.push("The latest response differs from the saved baseline.");
        result.passed = false;
      }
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
