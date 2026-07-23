import { Router } from "express";
import { asyncHandler, createHttpError, sendSuccess } from "../middleware/http.js";
import { validate } from "../middleware/validate.js";
import { writeLimiter } from "../middleware/rateLimits.js";
import { createLeave, deleteLeave, listLeaves, updateLeave } from "../repositories/leaveRepository.js";
import { leaveCreateSchema, leavePatchSchema } from "../validation/schemas.js";

export const leavesRouter = Router();

leavesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const monthQuery = req.query.month ?? "2026-06";
    if (!/^\d{4}-\d{2}$/.test(monthQuery)) {
      throw createHttpError(400, "INVALID_MONTH", "month query parameter must be YYYY-MM.");
    }
    const [year, month] = monthQuery.split("-").map(Number);
    const leaves = await listLeaves(undefined, { year, month, doctorId: req.query.doctorId });
    sendSuccess(res, leaves, "Leaves loaded successfully.");
  })
);

leavesRouter.post(
  "/",
  writeLimiter,
  validate(leaveCreateSchema),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await createLeave(undefined, req.body), "Leave saved successfully.", 201);
  })
);

leavesRouter.patch(
  "/:id",
  writeLimiter,
  validate(leavePatchSchema),
  asyncHandler(async (req, res) => {
    const leave = await updateLeave(undefined, req.params.id, req.body);
    if (!leave) throw createHttpError(404, "LEAVE_NOT_FOUND", "Leave was not found.");
    sendSuccess(res, leave, "Leave updated successfully.");
  })
);

leavesRouter.delete(
  "/:id",
  writeLimiter,
  asyncHandler(async (req, res) => {
    const deleted = await deleteLeave(undefined, req.params.id);
    if (!deleted) throw createHttpError(404, "LEAVE_NOT_FOUND", "Leave was not found.");
    sendSuccess(res, { deleted: true }, "Leave removed successfully.");
  })
);
