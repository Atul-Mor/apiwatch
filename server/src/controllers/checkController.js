import ApiCheck from "../models/ApiCheck.js";
import { runApiCheck, validateTargetUrl } from "../services/apiTester.js";
import { validateCheckInput } from "../services/validator.js";

function badRequest(message, details) {
  const error = new Error(message);
  error.statusCode = 400;
  error.details = details;
  return error;
}

function notFound() {
  const error = new Error("API check was not found.");
  error.statusCode = 404;
  return error;
}

function allowedFields(body) {
  const source = body && typeof body === "object" ? body : {};
  const values = {};
  for (const key of ["name", "url", "expectedStatus", "requiredFields"]) {
    if (Object.hasOwn(source, key)) {
      values[key] = source[key];
    }
  }
  return values;
}

export async function createCheck(req, res) {
  const values = allowedFields(req.body);
  const errors = validateCheckInput(values);
  if (errors.length) {
    throw badRequest("API check configuration is invalid.", errors);
  }
  validateTargetUrl(values.url);

  const check = await ApiCheck.create(values);
  res.status(201).json({ success: true, data: check });
}

export async function listChecks(req, res) {
  const checks = await ApiCheck.find().sort({ updatedAt: -1 });
  res.json({ success: true, data: checks });
}

export async function getCheck(req, res) {
  const check = await ApiCheck.findById(req.params.id);
  if (!check) {
    throw notFound();
  }
  res.json({ success: true, data: check });
}

export async function updateCheck(req, res) {
  const values = allowedFields(req.body);
  if (!Object.keys(values).length) {
    throw badRequest("Provide at least one API check field to update.");
  }

  const errors = validateCheckInput(values, { partial: true });
  if (errors.length) {
    throw badRequest("API check configuration is invalid.", errors);
  }
  if (values.url !== undefined) {
    values.url = values.url.trim();
    validateTargetUrl(values.url);
  }

  const check = await ApiCheck.findById(req.params.id);
  if (!check) {
    throw notFound();
  }

  if (values.url !== undefined && values.url !== check.url) {
    check.baseline = undefined;
    check.results = [];
  }

  check.set(values);
  await check.save();
  res.json({ success: true, data: check });
}

export async function deleteCheck(req, res) {
  const check = await ApiCheck.findByIdAndDelete(req.params.id);
  if (!check) {
    throw notFound();
  }
  res.json({ success: true, message: "API check deleted." });
}

export async function runCheck(req, res) {
  const check = await ApiCheck.findById(req.params.id);
  if (!check) {
    throw notFound();
  }

  const result = await runApiCheck(check);
  check.results.push(result);
  if (check.results.length > 10) {
    check.results = check.results.slice(-10);
  }
  await check.save();

  res.json({ success: true, data: result });
}

export async function saveBaseline(req, res) {
  const check = await ApiCheck.findById(req.params.id);
  if (!check) {
    throw notFound();
  }

  const latestResult = check.results[check.results.length - 1];
  if (!latestResult) {
    throw badRequest("Run this API check before saving a baseline.");
  }
  if (latestResult.passed !== true || latestResult.responseReceived !== true) {
    throw badRequest(
      "The latest test must pass and include a response before saving a baseline.",
    );
  }

  check.baseline = {
    status: latestResult.status,
    responseBody: latestResult.responseBody,
    savedAt: new Date(),
  };
  await check.save();
  res.json({ success: true, data: check.baseline });
}
