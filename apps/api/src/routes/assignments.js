import { Router } from "express";
import { asyncHandler, sendSuccess } from "../middleware/http.js";
import { writeLimiter } from "../middleware/rateLimits.js";
import { validate } from "../middleware/validate.js";
import {
  patchManualAssignment,
  removeAssignment,
  saveManualAssignment,
  validateAssignmentOnly
} from "../services/manualAssignmentService.js";
import {
  assignmentCreateSchema,
  assignmentPatchSchema,
  assignmentValidateSchema
} from "../validation/schemas.js";

export const assignmentsRouter = Router();

assignmentsRouter.post(
  "/rosters/:rosterId/assignments",
  writeLimiter,
  validate(assignmentCreateSchema.omit({ rosterId: true })),
  asyncHandler(async (req, res) => {
    const assignment = await saveManualAssignment({
      ...req.body,
      rosterId: req.params.rosterId
    });
    sendSuccess(res, assignment, "Manual assignment saved successfully.", 201);
  })
);

assignmentsRouter.patch(
  "/assignments/:assignmentId",
  writeLimiter,
  validate(assignmentPatchSchema),
  asyncHandler(async (req, res) => {
    const assignment = await patchManualAssignment(req.params.assignmentId, req.body);
    sendSuccess(res, assignment, "Assignment updated successfully.");
  })
);

assignmentsRouter.delete(
  "/assignments/:assignmentId",
  writeLimiter,
  asyncHandler(async (req, res) => {
    sendSuccess(res, await removeAssignment(req.params.assignmentId), "Assignment removed successfully.");
  })
);

assignmentsRouter.post(
  "/assignments/validate",
  validate(assignmentValidateSchema),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await validateAssignmentOnly(req.body), "Assignment validation completed.");
  })
);
