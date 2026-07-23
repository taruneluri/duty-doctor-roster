import { Router } from "express";
import { asyncHandler, createHttpError, sendSuccess } from "../middleware/http.js";
import { generationLimiter, writeLimiter } from "../middleware/rateLimits.js";
import { validate } from "../middleware/validate.js";
import { getRosterPayload } from "../repositories/rosterRepository.js";
import {
  deleteGeneratedRoster,
  generateRosterForMonth,
  resetRoster,
  resetSingleDate,
  validateRosterForMonth
} from "../services/rosterService.js";
import { generateRosterSchema } from "../validation/schemas.js";

export const rostersRouter = Router();

rostersRouter.get(
  "/:year/:month",
  asyncHandler(async (req, res) => {
    const { year, month } = parseYearMonthParams(req.params);
    sendSuccess(res, await getRosterPayload(undefined, year, month), "Roster loaded successfully.");
  })
);

rostersRouter.post(
  "/:year/:month/generate",
  generationLimiter,
  validate(generateRosterSchema),
  asyncHandler(async (req, res) => {
    const { year, month } = parseYearMonthParams(req.params);
    const payload = await generateRosterForMonth(year, month, req.body);
    sendSuccess(res, payload, "Roster generated successfully.");
  })
);

rostersRouter.post(
  "/:year/:month/validate",
  writeLimiter,
  asyncHandler(async (req, res) => {
    const { year, month } = parseYearMonthParams(req.params);
    sendSuccess(res, await validateRosterForMonth(year, month), "Roster validated successfully.");
  })
);

rostersRouter.delete(
  "/:year/:month/generated",
  writeLimiter,
  asyncHandler(async (req, res) => {
    const { year, month } = parseYearMonthParams(req.params);
    sendSuccess(res, await deleteGeneratedRoster(year, month), "Generated data cleared successfully.");
  })
);

rostersRouter.post(
  "/:year/:month/reset",
  writeLimiter,
  asyncHandler(async (req, res) => {
    const { year, month } = parseYearMonthParams(req.params);
    sendSuccess(res, await resetRoster(year, month), "Roster reset successfully.");
  })
);

rostersRouter.post(
  "/:rosterId/days/:date/reset",
  writeLimiter,
  asyncHandler(async (req, res) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date)) {
      throw createHttpError(400, "INVALID_DATE", "Date must be YYYY-MM-DD.");
    }
    sendSuccess(res, await resetSingleDate(req.params.rosterId, req.params.date), "Date reset successfully.");
  })
);

function parseYearMonthParams(params) {
  const year = Number(params.year);
  const month = Number(params.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw createHttpError(400, "INVALID_YEAR_MONTH", "Year and month route parameters are invalid.");
  }
  return { year, month };
}
