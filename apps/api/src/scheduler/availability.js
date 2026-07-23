import { DOCTOR_NAMES, SHIFT_CODES, VALIDATION_CODES } from "./constants.js";
import { isoDayOfWeek, nextDate, previousDate, toDateOnly } from "./dateUtils.js";
import {
  doctorWorkedShiftOnDate,
  getDoctorAssignmentOnDate,
  getMonthlyShiftCount,
  getPreviousAssignmentForDoctor,
  getWeeklyTotal
} from "./state.js";

export function isDoctorOnLeave(state, doctorId, date) {
  return state.leaves.has(`${doctorId}:${toDateOnly(date)}`);
}

export function isDoctorWeeklyOff(doctor, date) {
  return doctor.weeklyOffDay === isoDayOfWeek(date);
}

export function isShiftAllowed(state, doctorId, shiftCode) {
  const row = state.eligibility.get(`${doctorId}:${shiftCode}`);
  return row ? row.isAllowed : false;
}

export function getEligibilityRow(state, doctorId, shiftCode) {
  return state.eligibility.get(`${doctorId}:${shiftCode}`) ?? null;
}

export function didDoctorWorkNightOnDate(state, doctorId, date) {
  const normalizedDate = toDateOnly(date);

  if (state.dates.includes(normalizedDate)) {
    return doctorWorkedShiftOnDate(state, doctorId, normalizedDate, SHIFT_CODES.NIGHT);
  }

  const previousAssignment = getPreviousAssignmentForDoctor(state, doctorId, normalizedDate);
  const shiftCode = previousAssignment?.shiftCode ?? previousAssignment?.shift_code;
  return shiftCode === SHIFT_CODES.NIGHT;
}

export function isPostNightRecoveryDay(state, doctor, date) {
  if (!doctor.postNightRecoveryRequired) return false;
  return didDoctorWorkNightOnDate(state, doctor.id, previousDate(date));
}

export function hasConsecutiveNightConflict(state, doctor, date) {
  if (doctor.consecutiveNightsAllowed) return false;
  return (
    didDoctorWorkNightOnDate(state, doctor.id, previousDate(date)) ||
    didDoctorWorkNightOnDate(state, doctor.id, nextDate(date))
  );
}

export function unavailableReasonsForDate(state, doctor, date) {
  const reasons = [];

  if (isDoctorWeeklyOff(doctor, date)) {
    reasons.push({
      code: VALIDATION_CODES.DOCTOR_ON_WEEKLY_OFF,
      message: `${doctor.name} has a weekly off on this date.`
    });
  }

  if (isDoctorOnLeave(state, doctor.id, date)) {
    reasons.push({
      code: VALIDATION_CODES.DOCTOR_ON_APPROVED_LEAVE,
      message: `${doctor.name} is on approved leave.`
    });
  }

  if (isPostNightRecoveryDay(state, doctor, date)) {
    reasons.push({
      code: VALIDATION_CODES.POST_NIGHT_RECOVERY_VIOLATION,
      message: `${doctor.name} is in post-night recovery.`
    });
  }

  const existing = getDoctorAssignmentOnDate(state, doctor.id, date);
  if (existing) {
    reasons.push({
      code: VALIDATION_CODES.MULTIPLE_SHIFTS_SAME_DAY,
      message: `${doctor.name} already has ${existing.shiftName} on this date.`
    });
  }

  return reasons;
}

export function validateAssignmentRules(state, doctor, shiftCode, date, options = {}) {
  const shift = state.shiftsByCode.get(shiftCode);
  const violations = [];
  const normalizedDate = toDateOnly(date);
  const existingAssignment = getDoctorAssignmentOnDate(
    state,
    doctor.id,
    normalizedDate,
    options.ignoreLocalId ?? null
  );

  if (!shift) {
    violations.push({
      code: VALIDATION_CODES.SHIFT_NOT_ALLOWED,
      message: "Selected shift does not exist."
    });
    return violations;
  }

  const weeklyCountBeforeThisAssignment =
    getWeeklyTotal(state, doctor.id, normalizedDate) - (options.ignoreLocalId ? 1 : 0);
  const monthlyShiftCountBeforeThisAssignment =
    getMonthlyShiftCount(state, doctor.id, shiftCode) - (options.ignoreLocalId ? 1 : 0);

  if (shift.femaleOnly && doctor.gender !== "Female") {
    violations.push({
      code: VALIDATION_CODES.OBGYN_GENDER_RESTRICTION,
      message: `${shift.name} can only be assigned to eligible female doctors.`
    });
  }

  if (!isShiftAllowed(state, doctor.id, shiftCode)) {
    violations.push({
      code: VALIDATION_CODES.SHIFT_NOT_ALLOWED,
      message: `${doctor.name} is not eligible for ${shift.name}.`
    });
  }

  if (isDoctorWeeklyOff(doctor, normalizedDate)) {
    violations.push({
      code: VALIDATION_CODES.DOCTOR_ON_WEEKLY_OFF,
      message: `${doctor.name} has a mandatory weekly off.`
    });
  }

  if (isDoctorOnLeave(state, doctor.id, normalizedDate)) {
    violations.push({
      code: VALIDATION_CODES.DOCTOR_ON_APPROVED_LEAVE,
      message: `${doctor.name} is on approved leave.`
    });
  }

  if (existingAssignment) {
    violations.push({
      code: VALIDATION_CODES.MULTIPLE_SHIFTS_SAME_DAY,
      message: `${doctor.name} already has ${existingAssignment.shiftName} on this date.`
    });
  }

  if (weeklyCountBeforeThisAssignment >= doctor.maxShiftsPerWeek) {
    violations.push({
      code: VALIDATION_CODES.WEEKLY_LIMIT_EXCEEDED,
      message: `${doctor.name} already has six shifts in this scheduling week.`
    });
  }

  if (doctor.name === DOCTOR_NAMES.ROHAN) {
    if (shiftCode === SHIFT_CODES.NIGHT && isoDayOfWeek(normalizedDate) > 4) {
      violations.push({
        code: VALIDATION_CODES.ROHAN_NIGHT_DAY_RESTRICTION,
        message: "Dr. Rohan Khanna's Night Shifts may only occur Monday through Thursday."
      });
    }

    if (shiftCode === SHIFT_CODES.OBGYN) {
      violations.push({
        code: VALIDATION_CODES.SHIFT_NOT_ALLOWED,
        message: "Dr. Rohan Khanna is not eligible for OBGYN Shift."
      });
    }
  }

  if (doctor.name === DOCTOR_NAMES.IMRAN) {
    if (![SHIFT_CODES.DAY, SHIFT_CODES.NIGHT].includes(shiftCode)) {
      violations.push({
        code: VALIDATION_CODES.SHIFT_NOT_ALLOWED,
        message: "Dr. Imran Siddiqui can only work Day Shift, with limited Night Shift exceptions."
      });
    }

    if (shiftCode === SHIFT_CODES.NIGHT && monthlyShiftCountBeforeThisAssignment >= 2) {
      violations.push({
        code: VALIDATION_CODES.IMRAN_MONTHLY_NIGHT_LIMIT,
        message: "Dr. Imran Siddiqui cannot exceed two Night Shifts in a month."
      });
    }
  }

  if (
    isPostNightRecoveryDay(state, doctor, normalizedDate) &&
    shiftCode !== SHIFT_CODES.AFTERNOON
  ) {
    violations.push({
      code: VALIDATION_CODES.POST_NIGHT_RECOVERY_VIOLATION,
      message: "Post-night recovery only permits Afternoon Shift or no assignment."
    });
  }

  if (shiftCode === SHIFT_CODES.NIGHT && hasConsecutiveNightConflict(state, doctor, normalizedDate)) {
    violations.push({
      code: VALIDATION_CODES.CONSECUTIVE_NIGHT_VIOLATION,
      message: `${doctor.name} cannot work consecutive Night Shifts.`
    });
  }

  const eligibility = getEligibilityRow(state, doctor.id, shiftCode);
  if (eligibility?.monthlyLimit != null && monthlyShiftCountBeforeThisAssignment >= eligibility.monthlyLimit) {
    violations.push({
      code: shiftCode === SHIFT_CODES.NIGHT && doctor.name === DOCTOR_NAMES.IMRAN
        ? VALIDATION_CODES.IMRAN_MONTHLY_NIGHT_LIMIT
        : VALIDATION_CODES.SHIFT_NOT_ALLOWED,
      message: `${doctor.name} has reached the monthly limit for ${shift.name}.`
    });
  }

  if (eligibility?.weeklyLimit != null && weeklyCountBeforeThisAssignment >= eligibility.weeklyLimit) {
    violations.push({
      code: VALIDATION_CODES.WEEKLY_LIMIT_EXCEEDED,
      message: `${doctor.name} has reached the weekly limit for ${shift.name}.`
    });
  }

  return violations;
}

export function canAssign(state, doctor, shiftCode, date, options = {}) {
  const violations = validateAssignmentRules(state, doctor, shiftCode, date, options);
  return {
    ok: violations.length === 0,
    violations
  };
}

export function getAvailableDoctors(state, date, shiftCode, filter = () => true) {
  return state.doctors.filter((doctor) => filter(doctor) && canAssign(state, doctor, shiftCode, date).ok);
}
