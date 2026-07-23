import { createHttpError } from "./http.js";

export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(
        createHttpError(400, "VALIDATION_ERROR", "Request validation failed.", {
          issues: result.error.issues
        })
      );
      return;
    }

    req[source] = result.data;
    next();
  };
}
