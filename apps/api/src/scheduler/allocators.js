import { DOCTOR_NAMES, SHIFT_CODES, VALIDATION_CODES } from "./constants.js";
import { canAssign } from "./availability.js";
import { isoDayOfWeek } from "./dateUtils.js";
import {
  addAssignment,
  getAssignmentsForSlot,
  getDayShiftStatus,
  getMonthlyShiftCount,
  getMonthlyTotal,
  getWeeklyTotal
} from "./state.js";

export function allocateRohanFixedPattern(state) {
  const rohan = state.doctorsByName.get(DOCTOR_NAMES.ROHAN);
  if (!rohan) return;

  for (const [week, dates] of state.weeks.entries()) {
    const nightDates = dates.filter((date) => isoDayOfWeek(date) >= 1 && isoDayOfWeek(date) <= 4);
    const targetNightCount = nightDates.length;

    for (const date of nightDates) {
      if (doctorAlreadyHasShiftInWeek(state, rohan.id, week, SHIFT_CODES.NIGHT) >= targetNightCount) break;
      if (getAssignmentsForSlot(state, date, SHIFT_CODES.NIGHT).some((row) => row.doctorId === rohan.id)) continue;
      tryAssign(state, date, SHIFT_CODES.NIGHT, rohan);
    }

    const actualNightCount = doctorAlreadyHasShiftInWeek(state, rohan.id, week, SHIFT_CODES.NIGHT);
    if (actualNightCount < targetNightCount) {
      addValidation(state, {
        severity: "warning",
        ruleCode: VALIDATION_CODES.ROHAN_WEEKLY_NIGHT_TARGET_UNMET,
        message: `Dr. Rohan Khanna received ${actualNightCount} of ${targetNightCount} target Night Shifts for week ${week}.`,
        metadata: { week, actualNightCount, targetNightCount }
      });
    }

    assignRohanWeeklyTarget(state, rohan, week, dates, SHIFT_CODES.MORNING, VALIDATION_CODES.ROHAN_WEEKLY_MORNING_TARGET_UNMET);
    assignRohanWeeklyTarget(state, rohan, week, dates, SHIFT_CODES.AFTERNOON, VALIDATION_CODES.ROHAN_WEEKLY_AFTERNOON_TARGET_UNMET);
  }
}

export function allocateNightShifts(state) {
  for (const date of state.dates) {
    if (!isActive(state, date, SHIFT_CODES.NIGHT) || isSlotFilled(state, date, SHIFT_CODES.NIGHT)) continue;

    const regularPool = [
      DOCTOR_NAMES.MEERA,
      DOCTOR_NAMES.ADITYA,
      DOCTOR_NAMES.PRIYA,
      DOCTOR_NAMES.KAVYA
    ];

    let candidate = selectCandidate(
      state,
      date,
      SHIFT_CODES.NIGHT,
      (doctor) => regularPool.includes(doctor.name),
      nightCandidateSorter(state, date)
    );

    if (!candidate) {
      candidate = selectCandidate(
        state,
        date,
        SHIFT_CODES.NIGHT,
        (doctor) => doctor.name === DOCTOR_NAMES.IMRAN,
        nightCandidateSorter(state, date)
      );
    }

    if (candidate) {
      addAssignment(state, { date, shiftCode: SHIFT_CODES.NIGHT, doctor: candidate, source: "generated" });
    } else {
      addUnfilledWarning(state, date, SHIFT_CODES.NIGHT);
    }
  }
}

export function allocateObgynShifts(state) {
  for (const date of state.dates) {
    if (!isActive(state, date, SHIFT_CODES.OBGYN) || isSlotFilled(state, date, SHIFT_CODES.OBGYN)) continue;

    const candidate = selectCandidate(
      state,
      date,
      SHIFT_CODES.OBGYN,
      (doctor) => doctor.gender === "Female",
      (a, b) =>
        getMonthlyShiftCount(state, a.id, SHIFT_CODES.OBGYN) - getMonthlyShiftCount(state, b.id, SHIFT_CODES.OBGYN) ||
        remainingShiftOpportunities(state, a, date, SHIFT_CODES.OBGYN) -
          remainingShiftOpportunities(state, b, date, SHIFT_CODES.OBGYN) ||
        getMonthlyTotal(state, a.id) - getMonthlyTotal(state, b.id) ||
        orderIndex(state, a) - orderIndex(state, b)
    );

    if (candidate) {
      addAssignment(state, { date, shiftCode: SHIFT_CODES.OBGYN, doctor: candidate, source: "generated" });
    } else {
      addUnfilledWarning(state, date, SHIFT_CODES.OBGYN);
    }
  }
}

export function allocateMorningAndAfternoonShifts(state) {
  for (const shiftCode of [SHIFT_CODES.MORNING, SHIFT_CODES.AFTERNOON]) {
    for (const date of state.dates) {
      if (!isActive(state, date, shiftCode) || isSlotFilled(state, date, shiftCode)) continue;

      const candidate = selectCandidate(
        state,
        date,
        shiftCode,
        () => true,
        (a, b) =>
          getWeeklyTotal(state, a.id, date) - getWeeklyTotal(state, b.id, date) ||
          getMonthlyTotal(state, a.id) - getMonthlyTotal(state, b.id) ||
          orderIndex(state, a) - orderIndex(state, b)
      );

      if (candidate) {
        addAssignment(state, { date, shiftCode, doctor: candidate, source: "generated" });
      } else {
        addUnfilledWarning(state, date, shiftCode);
      }
    }
  }
}

export function allocateDayShifts(state) {
  for (const date of state.dates) {
    if (!isActive(state, date, SHIFT_CODES.DAY)) continue;

    if (!isSlotFilled(state, date, SHIFT_CODES.DAY)) {
      const candidate = selectCandidate(
        state,
        date,
        SHIFT_CODES.DAY,
        () => true,
        (a, b) =>
          imranFirst(a, b) ||
          getWeeklyTotal(state, a.id, date) - getWeeklyTotal(state, b.id, date) ||
          getMonthlyTotal(state, a.id) - getMonthlyTotal(state, b.id) ||
          orderIndex(state, a) - orderIndex(state, b)
      );

      if (candidate) {
        addAssignment(state, { date, shiftCode: SHIFT_CODES.DAY, doctor: candidate, source: "generated" });
      } else {
        addUnfilledWarning(state, date, SHIFT_CODES.DAY);
      }
    }

    const remaining = state.doctors
      .filter((doctor) => canAssign(state, doctor, SHIFT_CODES.DAY, date).ok)
      .sort(
        (a, b) =>
          getMonthlyTotal(state, a.id) - getMonthlyTotal(state, b.id) ||
          getWeeklyTotal(state, a.id, date) - getWeeklyTotal(state, b.id, date) ||
          orderIndex(state, a) - orderIndex(state, b)
      );

    for (const doctor of remaining) {
      if (canAssign(state, doctor, SHIFT_CODES.DAY, date).ok) {
        addAssignment(state, { date, shiftCode: SHIFT_CODES.DAY, doctor, source: "generated" });
      }
    }
  }
}

export function addValidation(state, result) {
  state.validationResults.push({
    severity: result.severity ?? "warning",
    ruleCode: result.ruleCode,
    message: result.message,
    rosterDate: result.rosterDate ?? null,
    doctorId: result.doctorId ?? null,
    shiftTypeId: result.shiftTypeId ?? null,
    metadata: result.metadata ?? {}
  });
}

function assignRohanWeeklyTarget(state, rohan, week, dates, shiftCode, warningCode) {
  if (doctorAlreadyHasShiftInWeek(state, rohan.id, week, shiftCode) > 0) return;

  const preferredDates = dates
    .filter((date) => isoDayOfWeek(date) !== 5)
    .sort((a, b) => rohanTargetDateRank(a) - rohanTargetDateRank(b));

  for (const date of preferredDates) {
    if (tryAssign(state, date, shiftCode, rohan)) return;
  }

  addValidation(state, {
    severity: "warning",
    ruleCode: warningCode,
    message: `Dr. Rohan Khanna could not receive a weekly ${state.shiftsByCode.get(shiftCode)?.name ?? shiftCode} for week ${week}.`,
    metadata: { week, shiftCode }
  });
}

function rohanTargetDateRank(date) {
  const day = isoDayOfWeek(date);
  if (day === 6) return 1;
  if (day === 7) return 2;
  return 10 + day;
}

function tryAssign(state, date, shiftCode, doctor) {
  const result = canAssign(state, doctor, shiftCode, date);
  if (!result.ok) return false;
  addAssignment(state, { date, shiftCode, doctor, source: "generated" });
  return true;
}

function doctorAlreadyHasShiftInWeek(state, doctorId, week, shiftCode) {
  const dates = state.weeks.get(week) ?? [];
  return dates.reduce(
    (count, date) =>
      count +
      getAssignmentsForSlot(state, date, shiftCode).filter((assignment) => assignment.doctorId === doctorId).length,
    0
  );
}

function isActive(state, date, shiftCode) {
  return getDayShiftStatus(state, date, shiftCode)?.isActive ?? false;
}

function isSlotFilled(state, date, shiftCode) {
  const shift = state.shiftsByCode.get(shiftCode);
  return getAssignmentsForSlot(state, date, shiftCode).length >= (shift?.minimumDoctors ?? 1);
}

function selectCandidate(state, date, shiftCode, filter, sorter) {
  return state.doctors
    .filter((doctor) => filter(doctor) && canAssign(state, doctor, shiftCode, date).ok)
    .sort(sorter)[0];
}

function nightCandidateSorter(state, date) {
  return (a, b) =>
    getMonthlyShiftCount(state, a.id, SHIFT_CODES.NIGHT) - getMonthlyShiftCount(state, b.id, SHIFT_CODES.NIGHT) ||
    getWeeklyTotal(state, a.id, date) - getWeeklyTotal(state, b.id, date) ||
    getMonthlyTotal(state, a.id) - getMonthlyTotal(state, b.id) ||
    orderIndex(state, a) - orderIndex(state, b);
}

function orderIndex(state, doctor) {
  return state.orderIndex.get(doctor.name) ?? 99;
}

function imranFirst(a, b) {
  if (a.name === DOCTOR_NAMES.IMRAN && b.name !== DOCTOR_NAMES.IMRAN) return -1;
  if (b.name === DOCTOR_NAMES.IMRAN && a.name !== DOCTOR_NAMES.IMRAN) return 1;
  return 0;
}

function addUnfilledWarning(state, date, shiftCode) {
  const shift = state.shiftsByCode.get(shiftCode);
  addValidation(state, {
    severity: "warning",
    ruleCode: VALIDATION_CODES.ACTIVE_SHIFT_UNFILLED,
    message: `${shift?.name ?? shiftCode} is active but unfilled on ${date}.`,
    rosterDate: date,
    shiftTypeId: shift?.id,
    metadata: { shiftCode }
  });
}

function remainingShiftOpportunities(state, doctor, fromDate, shiftCode) {
  return state.dates
    .filter((date) => date >= fromDate)
    .filter((date) => isActive(state, date, shiftCode))
    .filter((date) => canAssign(state, doctor, shiftCode, date).ok).length;
}
