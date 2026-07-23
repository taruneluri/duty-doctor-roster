import { Router } from "express";
import { assignmentsRouter } from "./assignments.js";
import { doctorsRouter } from "./doctors.js";
import { leavesRouter } from "./leaves.js";
import { rosterDayShiftsRouter } from "./rosterDayShifts.js";
import { rostersRouter } from "./rosters.js";
import { shiftsRouter } from "./shifts.js";

export const apiRouter = Router();

apiRouter.use("/doctors", doctorsRouter);
apiRouter.use("/shifts", shiftsRouter);
apiRouter.use("/leaves", leavesRouter);
apiRouter.use("/rosters", rostersRouter);
apiRouter.use(assignmentsRouter);
apiRouter.use(rosterDayShiftsRouter);
