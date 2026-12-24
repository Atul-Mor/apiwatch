import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeUrl, isPublicAddress, validateTargetUrl } from "../src/services/apiTester.js";
import { validateCheckInput, validateResponse } from "../src/services/validator.js";
import { compareResponses } from "../src/services/responseComparator.js";
import { explainError } from "../src/utils/errorExplainer.js";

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

test("compares response bodies and HTTP statuses structurally", () => {
  const comparison = compareResponses(
    { status: 200, responseBody: { user: { name: "Ada" }, items: [1, 2] } },
    { status: 201, responseBody: { user: { name: "Grace" }, items: [1, 2, 3] } },
  );

  assert.equal(comparison.matches, false);
  assert.deepEqual(
    comparison.changes.map((change) => change.path),
    ["$status", "$.user.name", "$.items[2]"],
  );
  assert.equal(
    compareResponses(
      { status: 200, responseBody: { ok: true } },
      { status: 200, responseBody: { ok: true } },
    ).matches,
    true,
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
