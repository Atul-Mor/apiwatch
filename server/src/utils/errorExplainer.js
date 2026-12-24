const httpExplanations = {
  400: "The API rejected the request as invalid. Check its URL and request requirements.",
  401: "The API requires authentication. APIWatch currently sends no credentials.",
  403: "The API refused access to this resource.",
  404: "The requested API endpoint was not found. Check the URL path.",
  408: "The API timed out while processing the request.",
  429: "The API rate limit was reached. Wait before trying again.",
  500: "The API reported an internal server error.",
  502: "A gateway received an invalid response from the API service.",
  503: "The API service is temporarily unavailable.",
  504: "A gateway timed out waiting for the API service.",
};

export function explainError({ status, errors = [], code, message } = {}) {
  if (status && httpExplanations[status]) {
    return httpExplanations[status];
  }

  if (errors.length > 0) {
    return `The response did not match the check: ${errors.join(" ")}`;
  }

  if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
    return "The request timed out. The API may be slow or unavailable.";
  }

  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return "The API hostname could not be resolved. Check the URL and DNS availability.";
  }

  if (code === "ECONNREFUSED") {
    return "The API refused the connection. Check that the service is available.";
  }

  if (message) {
    return `The API request failed: ${message}`;
  }

  return "The API request failed for an unexpected reason.";
}
