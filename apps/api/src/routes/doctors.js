import { Router } from "express";
import { query } from "../db/pool.js";
import { asyncHandler, createHttpError, sendSuccess } from "../middleware/http.js";
import { getDoctorById, listDoctors } from "../repositories/masterRepository.js";
import { getDoctorAvailability } from "../services/availabilityService.js";

export const doctorsRouter = Router();

doctorsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    sendSuccess(res, await listDoctors(), "Doctors loaded successfully.");
  })
);

doctorsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const doctor = await getDoctorById({ query }, req.params.id);
    if (!doctor) throw createHttpError(404, "DOCTOR_NOT_FOUND", "Doctor was not found.");
    sendSuccess(res, doctor, "Doctor loaded successfully.");
  })
);

doctorsRouter.get(
  "/:id/availability",
  asyncHandler(async (req, res) => {
    const date = req.query.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) {
      throw createHttpError(400, "INVALID_DATE", "date query parameter must be YYYY-MM-DD.");
    }

    const availability = await getDoctorAvailability(req.params.id, date);
    if (!availability) throw createHttpError(404, "DOCTOR_NOT_FOUND", "Doctor was not found.");
    sendSuccess(res, availability, "Availability loaded successfully.");
  })
);
