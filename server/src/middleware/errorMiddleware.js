export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let status = error.statusCode || error.status || 500;
  if (error.name === "ValidationError" || error.name === "CastError") {
    status = 400;
  }

  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred."
      : error.message || "An unexpected server error occurred.";

  const response = { success: false, message };
  if (error.details) {
    response.details = error.details;
  } else if (error.name === "ValidationError") {
    response.details = Object.values(error.errors).map((item) => ({
      path: item.path,
      message: item.message,
    }));
  }

  res.status(status).json(response);
}
