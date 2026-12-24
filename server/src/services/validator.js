const supportedTypes = new Set([
  "string",
  "number",
  "boolean",
  "object",
  "array",
  "null",
]);

function getValueAtPath(value, path) {
  return path.split(".").reduce((current, part) => {
    if (
      current === null ||
      typeof current !== "object" ||
      !Object.hasOwn(current, part)
    ) {
      return undefined;
    }

    return current[part];
  }, value);
}

export function validateCheckInput(input, { partial = false } = {}) {
  const errors = [];

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return [{ path: "body", message: "Request body must be a JSON object." }];
  }

  if (!partial || input.name !== undefined) {
    if (typeof input.name !== "string" || !input.name.trim()) {
      errors.push({ path: "name", message: "Name is required." });
    } else if (input.name.trim().length > 100) {
      errors.push({ path: "name", message: "Name must be 100 characters or fewer." });
    }
  }

  if (!partial || input.url !== undefined) {
    if (typeof input.url !== "string" || !input.url.trim()) {
      errors.push({ path: "url", message: "URL is required." });
    }
  }

  if (input.expectedStatus !== undefined) {
    if (
      !Number.isInteger(input.expectedStatus) ||
      input.expectedStatus < 100 ||
      input.expectedStatus > 599
    ) {
      errors.push({
        path: "expectedStatus",
        message: "Expected status must be an HTTP status code from 100 to 599.",
      });
    }
  }

  if (input.requiredFields !== undefined) {
    if (!Array.isArray(input.requiredFields)) {
      errors.push({
        path: "requiredFields",
        message: "Required fields must be an array.",
      });
    } else {
      input.requiredFields.forEach((field, index) => {
        if (
          !field ||
          typeof field.path !== "string" ||
          !/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(field.path)
        ) {
          errors.push({
            path: `requiredFields.${index}.path`,
            message: "Field path must be a dot-separated JSON property path.",
          });
        }

        if (!field || !supportedTypes.has(field.type)) {
          errors.push({
            path: `requiredFields.${index}.type`,
            message: "Field type must be string, number, boolean, object, array, or null.",
          });
        }
      });
    }
  }

  return errors;
}

export function validateResponse({ status, data }, check) {
  const errors = [];

  if (status !== check.expectedStatus) {
    errors.push(`Expected HTTP ${check.expectedStatus}, received HTTP ${status}.`);
  }

  for (const field of check.requiredFields || []) {
    const value = getValueAtPath(data, field.path);
    if (value === undefined) {
      errors.push(`Required JSON field "${field.path}" is missing.`);
      continue;
    }

    const actualType = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (actualType !== field.type) {
      errors.push(
        `JSON field "${field.path}" must be ${field.type}; received ${actualType}.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
