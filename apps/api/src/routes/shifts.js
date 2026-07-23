import { Router } from "express";
import { asyncHandler, sendSuccess } from "../middleware/http.js";
import { listShifts } from "../repositories/masterRepository.js";

export const shiftsRouter = Router();

shiftsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, await listShifts(), "Shifts loaded successfully.");
  })
);
