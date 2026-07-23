import { DOCTOR_NAMES, SHIFT_CODES, VALIDATION_CODES } from "./constants.js";
import { validateAssignmentRules } from "./availability.js";
import {
  getAllAssignments,
  getAssignmentsForDate,
  getAssignmentsForSlot,
  getDayShiftStatus,
  getMonthlyShiftCount,
  getWeeklyTotal
} from "./state.js";

export function validateRoster(state) {
  const results = [];

  for (const assignment of getAllAssignments(state)) {
    const doctor = state.doctorsById.get(assignment.doctorId);
    if (!doctor) continue;
    const violations = validateAssignmentRules(state, doctor, assignment.shiftCode, assignment.rosterDate, {
      ignoreLocalId: assignment.localId
    });

    for (const violation of violations) {
      results.push({
        severity: assignment.source === "generated" ? "error" : "warning",
        ruleCode: violation.code,
        message: violation.message,
        rosterDate: assignment.rosterDate,
        doctorId: assignment.doctorId,
        shiftTypeId: assignment.shiftTypeId,
        metadata: { assignmentId: assignment.id ?? assignment.localId }
      });
    }
  }

  for (const date of state.dates) {
    for (const shift of state.shifts) {
      const status = getDayShiftStatus(state, date, shift.code);
      if (status?.isActive && getAssignmentsForSlot(state, date, shift.code).length < shift.minimumDoctors) {
        results.push({
          severity: "warning",
          ruleCode: VALIDATION_CODES.ACTIVE_SHIFT_UNFILLED,
          message: `${shift.name} is active but unfilled on ${date}.`,
          rosterDate: date,
          shiftTypeId: shift.id,
          metadata: { shiftCode: shift.code }
        });
      }
    }

    const doctorCounts = new Map();
    for (const assignment of getAssignmentsForDate(state, date)) {
      doctorCounts.set(assignment.doctorId, (doctorCounts.get(assignment.doctorId) ?? 0) + 1);
    }

    for (const [doctorId, count] of doctorCounts.entries()) {
      if (count > 1) {
        results.push({
          severity: "error",
          ruleCode: VALIDATION_CODES.MULTIPLE_SHIFTS_SAME_DAY,
          message: `${state.doctorsById.get(doctorId)?.name ?? "Doctor"} has multiple assignments on ${date}.`,
          rosterDate: date,
          doctorId,
          metadata: { count }
        });
      }
    }
  }

  for (const doctor of state.doctors) {
    for (const date of state.dates) {
      const count = getWeeklyTotal(state, doctor.id, date);
      if (count > doctor.maxShiftsPerWeek) {
        results.push({
          severity: "error",
          ruleCode: VALIDATION_CODES.WEEKLY_LIMIT_EXCEEDED,
          message: `${doctor.name} exceeds six assignments in the week containing ${date}.`,
          rosterDate: date,
          doctorId: doctor.id,
          metadata: { count }
        });
        break;
      }
    }
  }

  addDistributionWarnings(state, results);
  state.validationResults.push(...results);
  return state.validationResults;
}

export function buildSummary(state) {
  const assignments = getAllAssignments(state);
  const activeShifts = [...state.dayShifts.values()].filter((status) => status.isActive).length;
  const inactiveShifts = [...state.dayShifts.values()].filter((status) => !status.isActive).length;
  const manualOverrides = assignments.filter((assignment) => assignment.isManualOverride).length;
  const warnings = state.validationResults.filter((result) => result.severity === "warning").length;
  const errors = state.validationResults.filter((result) => result.severity === "error").length;

  const doctorWorkload = state.doctors.map((doctor) => ({
    doctorId: doctor.id,
    doctorName: doctor.name,
    total: assignments.filter((assignment) => assignment.doctorId === doctor.id).length,
    morning: getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.MORNING),
    day: getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.DAY),
    obgyn: getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.OBGYN),
    afternoon: getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.AFTERNOON),
    night: getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.NIGHT),
    manualOverrides: assignments.filter((assignment) => assignment.doctorId === doctor.id && assignment.isManualOverride).length
  }));

  return {
    assignmentCount: assignments.length,
    generatedAssignmentCount: state.generatedAssignmentCount,
    preservedManualCount: state.preservedManualCount,
    activeShifts,
    inactiveShifts,
    manualOverrides,
    warnings,
    errors,
    unfilledActiveShifts: state.validationResults.filter(
      (result) => result.ruleCode === VALIDATION_CODES.ACTIVE_SHIFT_UNFILLED
    ).length,
    doctorWorkload,
    nightDistribution: doctorWorkload.map(({ doctorId, doctorName, night }) => ({
      doctorId,
      doctorName,
      night
    })),
    obgynDistribution: doctorWorkload
      .filter((row) =>
        [DOCTOR_NAMES.MEERA, DOCTOR_NAMES.PRIYA, DOCTOR_NAMES.KAVYA].includes(row.doctorName)
      )
      .map(({ doctorId, doctorName, obgyn }) => ({ doctorId, doctorName, obgyn }))
  };
}

function addDistributionWarnings(state, results) {
  const obgynDoctors = [DOCTOR_NAMES.MEERA, DOCTOR_NAMES.PRIYA, DOCTOR_NAMES.KAVYA]
    .map((name) => state.doctorsByName.get(name))
    .filter(Boolean);
  const obgynCounts = obgynDoctors.map((doctor) => getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.OBGYN));

  if (obgynCounts.length > 0 && Math.max(...obgynCounts) - Math.min(...obgynCounts) > 1) {
    results.push({
      severity: "warning",
      ruleCode: VALIDATION_CODES.OBGYN_DISTRIBUTION_IMBALANCE,
      message: "OBGYN duties could not be distributed within one assignment.",
      metadata: { counts: obgynCounts }
    });
  }

  const nightDoctors = [DOCTOR_NAMES.MEERA, DOCTOR_NAMES.ADITYA, DOCTOR_NAMES.PRIYA, DOCTOR_NAMES.KAVYA]
    .map((name) => state.doctorsByName.get(name))
    .filter(Boolean);
  const nightCounts = nightDoctors.map((doctor) => getMonthlyShiftCount(state, doctor.id, SHIFT_CODES.NIGHT));

  if (nightCounts.length > 0 && Math.max(...nightCounts) - Math.min(...nightCounts) > 2) {
    results.push({
      severity: "warning",
      ruleCode: VALIDATION_CODES.NIGHT_DISTRIBUTION_IMBALANCE,
      message: "Night Shift duties are imbalanced because hard constraints reduced choices.",
      metadata: { counts: nightCounts }
    });
  }
}
