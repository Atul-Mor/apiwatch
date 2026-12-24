import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import dns from "node:dns";
import {
  assertSafeUrl,
  isPublicAddress,
  runApiCheck,
  validateTargetUrl,
} from "../src/services/apiTester.js";
import { validateCheckInput, validateResponse } from "../src/services/validator.js";
import { compareResponses } from "../src/services/responseComparator.js";
import { explainError } from "../src/utils/errorExplainer.js";

async function runWithResponse(check, response, onRequest) {
  const originalGet = axios.get;
  axios.get = async (...args) => {
    onRequest?.(...args);
    return response;
  };
  try {
    return await runApiCheck(check);
  } finally {
    axios.get = originalGet;
  }
}

test("validates expected status and required JSON field types", () => {
  const check = {
    expectedStatus: 200,
    requiredFields: [
      { path: "user.name", type: "string" },
      { path: "user.active", type: "boolean" },
      { path: "tags", type: "array" },
    ],
  };

  assert.deepEqual(
    validateResponse(
      { status: 200, data: { user: { name: "Ada", active: true }, tags: [] } },
      check,
    ),
    { valid: true, errors: [] },
  );

  const invalid = validateResponse(
    { status: 201, data: { user: { name: 7 }, tags: {} } },
    check,
  );
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 4);

  assert.equal(
    validateResponse(
      { status: 200, data: {} },
      { expectedStatus: 200, requiredFields: [{ path: "__proto__", type: "object" }] },
    ).valid,
    false,
  );
});

test("rejects malformed check configuration", () => {
  const errors = validateCheckInput({
    name: "",
    url: 123,
    expectedStatus: 99,
    requiredFields: [{ path: "user..name", type: "date" }],
  });

  assert.equal(errors.length, 5);
});

test("identical JSON response bodies produce no differences", () => {
  const body = { user: { name: "Ada" }, items: [1, 2] };
  assert.deepEqual(compareResponses(body, structuredClone(body)), {
    matches: true,
    changes: [],
  });
});

test("detects added, removed, and changed JSON fields", () => {
  const comparison = compareResponses(
    { user: { name: "Ada", active: true }, oldField: 1 },
    { user: { name: "Grace", active: true }, newField: 2 },
  );

  assert.equal(comparison.matches, false);
  assert.deepEqual(
    comparison.changes.map(({ path, baseline, latest }) => ({
      path,
      kind:
        baseline === undefined
          ? "added"
          : latest === undefined
            ? "removed"
            : "changed",
    })),
    [
      { path: "$.user.name", kind: "changed" },
      { path: "$.oldField", kind: "removed" },
      { path: "$.newField", kind: "added" },
    ],
  );
});

test("compares null values correctly", () => {
  assert.deepEqual(compareResponses(null, "value"), {
    matches: false,
    changes: [{ path: "$", baseline: null, latest: "value" }],
  });

  assert.deepEqual(compareResponses("value", null), {
    matches: false,
    changes: [{ path: "$", baseline: "value", latest: null }],
  });

  assert.deepEqual(compareResponses(null, null), {
    matches: true,
    changes: [],
  });
});

test("detects array changes, including nested objects", () => {
  assert.deepEqual(compareResponses([1], [1, 2]), {
    matches: false,
    changes: [{ path: "$[1]", baseline: undefined, latest: 2 }],
  });

  assert.deepEqual(compareResponses([1, 2], [1]), {
    matches: false,
    changes: [{ path: "$[1]", baseline: 2, latest: undefined }],
  });

  assert.deepEqual(compareResponses([1, 2], [1, 3]), {
    matches: false,
    changes: [{ path: "$[1]", baseline: 2, latest: 3 }],
  });

  assert.deepEqual(
    compareResponses(
      { users: [{ name: "Ada" }] },
      { users: [{ name: "Grace" }] },
    ),
    {
      matches: false,
      changes: [
        { path: "$.users[0].name", baseline: "Ada", latest: "Grace" },
      ],
    },
  );
});

test("valid API response passes without a saved baseline", async () => {
  const result = await runWithResponse(
    {
      url: "https://8.8.8.8/users/1",
      expectedStatus: 200,
      requiredFields: [
        { path: "id", type: "number" },
        { path: "name", type: "string" },
        { path: "email", type: "string" },
      ],
    },
    {
      status: 200,
      data: { id: 1, name: "Ada", email: "ada@example.com" },
    },
  );

  assert.equal(result.passed, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.comparison, { matches: null, changes: [] });
});

test("DNS lookup timeout returns a failed check result", async (t) => {
  const originalLookup = dns.promises.lookup;
  dns.promises.lookup = () => new Promise(() => {});
  t.mock.timers.enable({ apis: ["setTimeout"] });

  try {
    const pendingResult = runWithResponse(
      {
        url: "https://example.com/users/1",
        expectedStatus: 200,
        requiredFields: [],
      },
      { status: 200, data: {} },
    );

    t.mock.timers.tick(5000);
    const result = await pendingResult;

    assert.equal(result.passed, false);
    assert.equal(result.status, null);
    assert.match(result.errors[0], /DNS lookup.*timed out/i);
    assert.match(result.explanation, /timed out/i);
  } finally {
    dns.promises.lookup = originalLookup;
    t.mock.timers.reset();
  }
});

test("HTTP status metadata is excluded from response body comparison", async () => {
  const body = { id: 1, name: "Ada" };
  const result = await runWithResponse(
    {
      url: "https://8.8.8.8/users/1",
      expectedStatus: 201,
      requiredFields: [{ path: "id", type: "number" }],
      baseline: {
        status: 200,
        responseBody: body,
        savedAt: new Date(),
      },
    },
    { status: 201, data: body },
  );

  assert.equal(result.passed, true);
  assert.deepEqual(result.comparison, { matches: true, changes: [] });
});

test("baseline differences do not fail valid API responses", async () => {
  const result = await runWithResponse(
    {
      url: "https://8.8.8.8/users/1",
      expectedStatus: 200,
      requiredFields: [
        { path: "id", type: "number" },
        { path: "name", type: "string" },
      ],
      baseline: {
        status: 200,
        responseBody: { id: 1, name: "Ada" },
        savedAt: new Date(),
      },
    },
    { status: 200, data: { id: 1, name: "Grace" } },
  );

  assert.equal(result.passed, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.comparison.matches, false);
  assert.deepEqual(
    result.comparison.changes.map((change) => change.path),
    ["$.name"],
  );
});

test("explains common HTTP, validation, and timeout errors", () => {
  assert.match(explainError({ status: 404 }), /not found/i);
  assert.match(explainError({ errors: ["missing field"] }), /did not match/i);
  assert.match(explainError({ code: "ETIMEDOUT" }), /timed out/i);
});

test("rejects private and reserved IP addresses", () => {
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "172.20.1.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "192.0.2.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
    "::ffff:127.0.0.1",
    "::ffff:192.168.1.1",
  ]) {
    assert.equal(isPublicAddress(address), false, `${address} should not be public`);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2001:4860:4860::8888"), true);
});

test("rejects unsafe URL forms and local destinations", () => {
  for (const url of [
    "file:///etc/passwd",
    "http://user:password@example.com/",
    "http://localhost/",
    "http://service.local/",
    "http://127.0.0.1/",
    "http://[::1]/",
  ]) {
    assert.throws(() => validateTargetUrl(url));
  }

  assert.equal(validateTargetUrl("https://example.com/api").hostname, "example.com");
});

test("resolves and pins a public address while rejecting unsafe DNS results", async () => {
  const publicTarget = await assertSafeUrl(
    "https://example.com/api",
    async () => [{ address: "93.184.216.34", family: 4 }],
  );
  assert.equal(publicTarget.address, "93.184.216.34");

  await assert.rejects(
    assertSafeUrl(
      "https://example.com/",
      async () => [
        { address: "93.184.216.34", family: 4 },
        { address: "10.0.0.5", family: 4 },
      ],
    ),
    /private, reserved, or internal/,
  );
});

test("does not follow redirects and records redirect status as a failed check", async () => {
  let requestOptions;
  let requestCount = 0;
  const result = await runWithResponse(
    {
      url: "https://8.8.8.8/redirect",
      expectedStatus: 200,
      requiredFields: [],
    },
    {
      status: 302,
      headers: { location: "http://127.0.0.1/private" },
      data: {},
    },
    (_url, options) => {
      requestCount += 1;
      requestOptions = options;
    },
  );

  assert.equal(requestOptions.maxRedirects, 0);
  assert.equal(requestCount, 1);
  assert.equal(result.status, 302);
  assert.equal(result.responseReceived, true);
  assert.equal(result.passed, false);
  assert.match(result.errors[0], /Expected HTTP 200, received HTTP 302/);
});

test("sets the configured response-size limit on Axios", async () => {
  let requestOptions;
  await runWithResponse(
    {
      url: "https://8.8.8.8/large-response",
      expectedStatus: 200,
      requiredFields: [],
    },
    { status: 200, data: {} },
    (_url, options) => {
      requestOptions = options;
    },
  );

  assert.equal(requestOptions.maxContentLength, 1024 * 1024);
});
