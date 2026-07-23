import { Router } from "express";
import { withTransaction } from "../db/transaction.js";
import { asyncHandler, createHttpError, sendSuccess } from "../middleware/http.js";
import { writeLimiter } from "../middleware/rateLimits.js";
import { validate } from "../middleware/validate.js";
import { updateDayShiftRow } from "../repositories/rosterRepository.js";
import { dayShiftPatchSchema } from "../validation/schemas.js";

export const rosterDayShiftsRouter = Router();

rosterDayShiftsRouter.patch(
  "/roster-day-shifts/:id",
  writeLimiter,
  validate(dayShiftPatchSchema),
  asyncHandler(async (req, res) => {
    const dayShift = await withTransaction((client) => updateDayShiftRow(client, req.params.id, req.body));
    if (!dayShift) {
      throw createHttpError(404, "ROSTER_DAY_SHIFT_NOT_FOUND", "Roster shift status was not found.");
    }
    sendSuccess(res, dayShift, "Shift status updated successfully.");
  })
);
