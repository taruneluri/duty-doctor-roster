export function asyncHandler(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      next(error);
    }
  };
}

export function sendSuccess(res, data, message = "OK", status = 200) {
  res.status(status).json({
    success: true,
    data,
    message
  });
}

export function createHttpError(status, code, message, details = {}) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.details = details;
  return error;
}

export function notFoundHandler(_req, _res, next) {
  next(createHttpError(404, "NOT_FOUND", "The requested resource was not found."));
}

export function errorHandler(error, _req, res, _next) {
  const status = error.status ?? 500;
  const code = error.code ?? "INTERNAL_ERROR";
  const message = status === 500 ? "An unexpected server error occurred." : error.message;

  if (status === 500) {
    console.error(error);
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      details: error.details ?? {}
    }
  });
}
