import { randomUUID } from "node:crypto";
import { DOCTOR_ORDER, SHIFT_CODES } from "./constants.js";
import { getMonthDates, groupDatesByWeek, toDateOnly, weekKey } from "./dateUtils.js";

function normalizeDoctor(doctor) {
  return {
    id: doctor.id,
    name: doctor.name,
    gender: doctor.gender,
    weeklyOffDay: doctor.weeklyOffDay ?? doctor.weekly_off_day,
    maxShiftsPerWeek: doctor.maxShiftsPerWeek ?? doctor.max_shifts_per_week ?? 6,
    postNightRecoveryRequired:
      doctor.postNightRecoveryRequired ?? doctor.post_night_recovery_required ?? true,
    consecutiveNightsAllowed:
      doctor.consecutiveNightsAllowed ?? doctor.consecutive_nights_allowed ?? false,
    isActive: doctor.isActive ?? doctor.is_active ?? true
  };
}

function normalizeShift(shift) {
  return {
    id: shift.id,
    code: shift.code,
    name: shift.name,
    startTime: shift.startTime ?? shift.start_time,
    endTime: shift.endTime ?? shift.end_time,
    crossesMidnight: shift.crossesMidnight ?? shift.crosses_midnight ?? false,
    femaleOnly: shift.femaleOnly ?? shift.female_only ?? false,
    minimumDoctors: shift.minimumDoctors ?? shift.minimum_doctors ?? 1,
    displayOrder: shift.displayOrder ?? shift.display_order ?? 0,
    retentionPriority: shift.retentionPriority ?? shift.retention_priority ?? 99,
    allowsMultipleDoctors: shift.allowsMultipleDoctors ?? shift.allows_multiple_doctors ?? false,
    isActive: shift.isActive ?? shift.is_active ?? true
  };
}

function normalizeEligibility(row, shiftsById) {
  return {
    doctorId: row.doctorId ?? row.doctor_id,
    shiftTypeId: row.shiftTypeId ?? row.shift_type_id,
    shiftCode: row.shiftCode ?? row.shift_code ?? shiftsById.get(row.shiftTypeId ?? row.shift_type_id)?.code,
    isAllowed: row.isAllowed ?? row.is_allowed,
    monthlyLimit: row.monthlyLimit ?? row.monthly_limit ?? null,
    weeklyLimit: row.weeklyLimit ?? row.weekly_limit ?? null
  };
}

export function createGenerationState(input) {
  const dates = getMonthDates(input.year, input.month);
  const doctors = input.doctors.map(normalizeDoctor).filter((doctor) => doctor.isActive);
  const shifts = input.shifts.map(normalizeShift).filter((shift) => shift.isActive);
  const doctorsById = new Map(doctors.map((doctor) => [doctor.id, doctor]));
  const doctorsByName = new Map(doctors.map((doctor) => [doctor.name, doctor]));
  const shiftsByCode = new Map(shifts.map((shift) => [shift.code, shift]));
  const shiftsById = new Map(shifts.map((shift) => [shift.id, shift]));
  const eligibility = new Map();

  for (const row of input.eligibility ?? []) {
    const normalized = normalizeEligibility(row, shiftsById);
    if (normalized.shiftCode) {
      eligibility.set(`${normalized.doctorId}:${normalized.shiftCode}`, normalized);
    }
  }

  const state = {
    year: input.year,
    month: input.month,
    dates,
    weeks: groupDatesByWeek(dates),
    doctors,
    shifts,
    doctorsById,
    doctorsByName,
    shiftsByCode,
    shiftsById,
    eligibility,
    leaves: new Map(),
    leaveRecords: input.leaves ?? [],
    assignments: new Map(),
    dayShifts: new Map(),
    previousAssignments: input.previousAssignments ?? [],
    validationResults: [],
    generatedAssignmentCount: 0,
    preservedManualCount: 0,
    orderIndex: new Map(DOCTOR_ORDER.map((name, index) => [name, index])),
    counts: {
      monthlyTotal: new Map(),
      monthlyShift: new Map(),
      weeklyTotal: new Map()
    }
  };

  for (const leave of input.leaves ?? []) {
    const doctorId = leave.doctorId ?? leave.doctor_id;
    const date = toDateOnly(leave.leaveDate ?? leave.leave_date);
    state.leaves.set(`${doctorId}:${date}`, { ...leave, doctorId, leaveDate: date });
  }

  for (const date of dates) {
    state.assignments.set(date, new Map());
    for (const shift of shifts) {
      state.assignments.get(date).set(shift.code, []);
      state.dayShifts.set(dayShiftKey(date, shift.code), {
        rosterDate: date,
        shiftTypeId: shift.id,
        shiftCode: shift.code,
        isActive: true,
        source: "generated",
        isManualOverride: false,
        inactiveReason: null
      });
    }
  }

  for (const status of input.manualDayShifts ?? []) {
    const shift = shiftsById.get(status.shiftTypeId ?? status.shift_type_id);
    const date = toDateOnly(status.rosterDate ?? status.roster_date);
    if (!shift || !state.dayShifts.has(dayShiftKey(date, shift.code))) continue;
    state.dayShifts.set(dayShiftKey(date, shift.code), {
      id: status.id,
      rosterDate: date,
      shiftTypeId: shift.id,
      shiftCode: shift.code,
      isActive: status.isActive ?? status.is_active,
      source: status.source ?? "manual",
      isManualOverride: status.isManualOverride ?? status.is_manual_override ?? true,
      inactiveReason: status.inactiveReason ?? status.inactive_reason ?? null,
      updatedBy: status.updatedBy ?? status.updated_by ?? null
    });
  }

  for (const assignment of input.manualAssignments ?? []) {
    const shift = shiftsById.get(assignment.shiftTypeId ?? assignment.shift_type_id);
    const doctor = doctorsById.get(assignment.doctorId ?? assignment.doctor_id);
    if (!shift || !doctor) continue;
    addAssignment(state, {
      id: assignment.id,
      date: toDateOnly(assignment.rosterDate ?? assignment.roster_date),
      shiftCode: shift.code,
      doctor,
      source: assignment.source ?? "manual",
      isManualOverride: assignment.isManualOverride ?? assignment.is_manual_override ?? true,
      overrideNote: assignment.overrideNote ?? assignment.override_note ?? null,
      hasValidationViolation:
        assignment.hasValidationViolation ?? assignment.has_validation_violation ?? false,
      violationCodes: assignment.violationCodes ?? assignment.violation_codes ?? []
    });
    state.preservedManualCount += 1;
  }

  return state;
}

export function dayShiftKey(date, shiftCode) {
  return `${date}:${shiftCode}`;
}

export function getDayShiftStatus(state, date, shiftCode) {
  return state.dayShifts.get(dayShiftKey(date, shiftCode));
}

export function setDayShiftStatus(state, date, shiftCode, patch) {
  const current = getDayShiftStatus(state, date, shiftCode);
  const shift = state.shiftsByCode.get(shiftCode);
  if (!current || !shift) return;
  state.dayShifts.set(dayShiftKey(date, shiftCode), {
    ...current,
    ...patch,
    rosterDate: date,
    shiftCode,
    shiftTypeId: shift.id
  });
}

export function addAssignment(state, assignment) {
  const date = toDateOnly(assignment.date ?? assignment.rosterDate);
  const shift = state.shiftsByCode.get(assignment.shiftCode);
  const doctor = assignment.doctor ?? state.doctorsById.get(assignment.doctorId);
  if (!shift || !doctor) return null;

  const row = {
    localId: assignment.localId ?? randomUUID(),
    id: assignment.id,
    rosterDate: date,
    shiftTypeId: shift.id,
    shiftCode: shift.code,
    shiftName: shift.name,
    doctorId: doctor.id,
    doctorName: doctor.name,
    source: assignment.source ?? "generated",
    isManualOverride: assignment.isManualOverride ?? false,
    overrideNote: assignment.overrideNote ?? null,
    hasValidationViolation: assignment.hasValidationViolation ?? false,
    violationCodes: assignment.violationCodes ?? [],
    allowsMultipleDoctorsSnapshot: shift.allowsMultipleDoctors
  };

  state.assignments.get(date)?.get(shift.code)?.push(row);
  incrementCounts(state, doctor.id, shift.code, date);
  if (row.source === "generated") state.generatedAssignmentCount += 1;
  return row;
}

export function removeAssignmentFromState(state, localId) {
  for (const [date, shiftMap] of state.assignments.entries()) {
    for (const [shiftCode, rows] of shiftMap.entries()) {
      const index = rows.findIndex((row) => row.localId === localId);
      if (index >= 0) {
        const [assignment] = rows.splice(index, 1);
        decrementCounts(state, assignment.doctorId, shiftCode, date);
        return assignment;
      }
    }
  }
  return null;
}

export function getAssignmentsForSlot(state, date, shiftCode) {
  return state.assignments.get(toDateOnly(date))?.get(shiftCode) ?? [];
}

export function getAssignmentsForDate(state, date) {
  return [...(state.assignments.get(toDateOnly(date))?.values() ?? [])].flat();
}

export function getDoctorAssignmentOnDate(state, doctorId, date, ignoreLocalId = null) {
  return getAssignmentsForDate(state, date).find(
    (assignment) => assignment.doctorId === doctorId && assignment.localId !== ignoreLocalId
  );
}

export function doctorWorkedShiftOnDate(state, doctorId, date, shiftCode) {
  return getAssignmentsForSlot(state, toDateOnly(date), shiftCode).some(
    (assignment) => assignment.doctorId === doctorId
  );
}

export function getPreviousAssignmentForDoctor(state, doctorId, date) {
  const inMonth = state.dates.includes(date);
  if (inMonth) {
    return getDoctorAssignmentOnDate(state, doctorId, date);
  }

  return (state.previousAssignments ?? []).find((assignment) => {
    const rowDate = toDateOnly(assignment.rosterDate ?? assignment.roster_date);
    return rowDate === date && (assignment.doctorId ?? assignment.doctor_id) === doctorId;
  });
}

export function getMonthlyShiftCount(state, doctorId, shiftCode) {
  return state.counts.monthlyShift.get(`${doctorId}:${shiftCode}`) ?? 0;
}

export function getMonthlyTotal(state, doctorId) {
  return state.counts.monthlyTotal.get(doctorId) ?? 0;
}

export function getWeeklyTotal(state, doctorId, date) {
  return state.counts.weeklyTotal.get(`${doctorId}:${weekKey(date)}`) ?? 0;
}

export function getAllAssignments(state) {
  return state.dates.flatMap((date) =>
    [...state.assignments.get(date).entries()].flatMap(([, rows]) => rows)
  );
}

export function getAllDayShiftStatuses(state) {
  return state.dates.flatMap((date) =>
    state.shifts
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((shift) => getDayShiftStatus(state, date, shift.code))
  );
}

function incrementCounts(state, doctorId, shiftCode, date) {
  state.counts.monthlyTotal.set(doctorId, getMonthlyTotal(state, doctorId) + 1);
  state.counts.monthlyShift.set(
    `${doctorId}:${shiftCode}`,
    getMonthlyShiftCount(state, doctorId, shiftCode) + 1
  );
  state.counts.weeklyTotal.set(
    `${doctorId}:${weekKey(date)}`,
    getWeeklyTotal(state, doctorId, date) + 1
  );
}

function decrementCounts(state, doctorId, shiftCode, date) {
  state.counts.monthlyTotal.set(doctorId, Math.max(0, getMonthlyTotal(state, doctorId) - 1));
  state.counts.monthlyShift.set(
    `${doctorId}:${shiftCode}`,
    Math.max(0, getMonthlyShiftCount(state, doctorId, shiftCode) - 1)
  );
  state.counts.weeklyTotal.set(
    `${doctorId}:${weekKey(date)}`,
    Math.max(0, getWeeklyTotal(state, doctorId, date) - 1)
  );
}

export function hasManualDataForSlot(state, date, shiftCode) {
  const status = getDayShiftStatus(state, date, shiftCode);
  return Boolean(status?.isManualOverride || getAssignmentsForSlot(state, date, shiftCode).some((a) => a.isManualOverride));
}

export function isDayShift(shiftCode) {
  return shiftCode === SHIFT_CODES.DAY;
}
