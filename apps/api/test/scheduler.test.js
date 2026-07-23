import { describe, expect, test } from "vitest";
import { canAssign } from "../src/scheduler/availability.js";
import { DOCTOR_NAMES, SHIFT_CODES, VALIDATION_CODES } from "../src/scheduler/constants.js";
import { addDays, isoDayOfWeek, weekKey } from "../src/scheduler/dateUtils.js";
import { generateMonthlyRoster } from "../src/scheduler/generator.js";
import { createGenerationState } from "../src/scheduler/state.js";
import { createSeedData } from "../src/scheduler/testData.js";
import { validateRoster } from "../src/scheduler/validators.js";

function generated() {
  const input = createSeedData();
  return {
    input,
    output: generateMonthlyRoster(input)
  };
}

function doctor(input, name) {
  return input.doctors.find((item) => item.name === name);
}

function shift(input, code) {
  return input.shifts.find((item) => item.code === code);
}

function assignmentsFor(output, doctorId, date) {
  return output.assignments.filter((assignment) => assignment.doctorId === doctorId && assignment.rosterDate === date);
}

describe("monthly scheduler", () => {
  test("weekly off prevents automatic assignment", () => {
    const { input, output } = generated();

    for (const assignment of output.assignments) {
      const assignedDoctor = input.doctors.find((item) => item.id === assignment.doctorId);
      expect(isoDayOfWeek(assignment.rosterDate)).not.toBe(assignedDoctor.weeklyOffDay);
    }
  });

  test("approved leave prevents automatic assignment", () => {
    const { output } = generated();

    const leavePairs = new Set([
      "doctor-meera:2026-06-05",
      "doctor-aditya:2026-06-12",
      "doctor-priya:2026-06-19",
      "doctor-kavya:2026-06-23"
    ]);

    for (const assignment of output.assignments) {
      expect(leavePairs.has(`${assignment.doctorId}:${assignment.rosterDate}`)).toBe(false);
    }
  });

  test("a doctor cannot work two shifts in one day", () => {
    const { output } = generated();
    const seen = new Set();

    for (const assignment of output.assignments) {
      const key = `${assignment.doctorId}:${assignment.rosterDate}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  test("weekly assignment count cannot exceed six", () => {
    const { input, output } = generated();
    const counts = new Map();

    for (const assignment of output.assignments) {
      const key = `${assignment.doctorId}:${weekKey(assignment.rosterDate)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    for (const [key, count] of counts.entries()) {
      const doctorId = key.split(":")[0];
      const assignedDoctor = input.doctors.find((item) => item.id === doctorId);
      expect(count).toBeLessThanOrEqual(assignedDoctor.maxShiftsPerWeek);
    }
  });

  test("only eligible female doctors receive OBGYN Shift", () => {
    const { input, output } = generated();
    const obgynAssignments = output.assignments.filter((assignment) => assignment.shiftCode === SHIFT_CODES.OBGYN);

    expect(obgynAssignments.length).toBeGreaterThan(0);
    for (const assignment of obgynAssignments) {
      const assignedDoctor = input.doctors.find((item) => item.id === assignment.doctorId);
      expect(assignedDoctor.gender).toBe("Female");
      expect([DOCTOR_NAMES.MEERA, DOCTOR_NAMES.PRIYA, DOCTOR_NAMES.KAVYA]).toContain(assignedDoctor.name);
    }
  });

  test("OBGYN duties are balanced", () => {
    const { output } = generated();
    const counts = output.summary.obgynDistribution.map((row) => row.obgyn);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  test("Dr. Rohan Khanna receives Monday-through-Thursday Night Shifts where possible", () => {
    const { input, output } = generated();
    const rohan = doctor(input, DOCTOR_NAMES.ROHAN);
    const monThuDates = output.state.dates.filter((date) => isoDayOfWeek(date) >= 1 && isoDayOfWeek(date) <= 4);

    for (const date of monThuDates) {
      expect(assignmentsFor(output, rohan.id, date).some((assignment) => assignment.shiftCode === SHIFT_CODES.NIGHT)).toBe(true);
    }
  });

  test("Dr. Rohan Khanna may work consecutive nights", () => {
    const { input, output } = generated();
    const rohan = doctor(input, DOCTOR_NAMES.ROHAN);
    expect(assignmentsFor(output, rohan.id, "2026-06-01")[0].shiftCode).toBe(SHIFT_CODES.NIGHT);
    expect(assignmentsFor(output, rohan.id, "2026-06-02")[0].shiftCode).toBe(SHIFT_CODES.NIGHT);
  });

  test("other doctors cannot work consecutive nights", () => {
    const { input, output } = generated();
    const nonRohanIds = input.doctors.filter((item) => item.name !== DOCTOR_NAMES.ROHAN).map((item) => item.id);

    for (const assignment of output.assignments.filter((item) => item.shiftCode === SHIFT_CODES.NIGHT)) {
      if (!nonRohanIds.includes(assignment.doctorId)) continue;
      const nextNight = output.assignments.find(
        (item) =>
          item.doctorId === assignment.doctorId &&
          item.shiftCode === SHIFT_CODES.NIGHT &&
          item.rosterDate === addDays(assignment.rosterDate, 1)
      );
      expect(nextNight).toBeUndefined();
    }
  });

  test("post-night recovery only permits Afternoon Shift or off", () => {
    const { input, output } = generated();
    const recoveryDoctorIds = input.doctors
      .filter((item) => item.name !== DOCTOR_NAMES.ROHAN && item.postNightRecoveryRequired)
      .map((item) => item.id);

    for (const assignment of output.assignments.filter((item) => item.shiftCode === SHIFT_CODES.NIGHT)) {
      if (!recoveryDoctorIds.includes(assignment.doctorId)) continue;
      const nextAssignments = assignmentsFor(output, assignment.doctorId, addDays(assignment.rosterDate, 1));
      expect(nextAssignments.every((item) => item.shiftCode === SHIFT_CODES.AFTERNOON)).toBe(true);
    }
  });

  test("Dr. Imran Siddiqui receives no Morning, Afternoon, or OBGYN assignments", () => {
    const { input, output } = generated();
    const imran = doctor(input, DOCTOR_NAMES.IMRAN);
    const invalid = output.assignments.filter(
      (assignment) =>
        assignment.doctorId === imran.id &&
        [SHIFT_CODES.MORNING, SHIFT_CODES.AFTERNOON, SHIFT_CODES.OBGYN].includes(assignment.shiftCode)
    );
    expect(invalid).toHaveLength(0);
  });

  test("Dr. Imran Siddiqui receives no more than two Night Shifts per month", () => {
    const { input, output } = generated();
    const imran = doctor(input, DOCTOR_NAMES.IMRAN);
    expect(output.assignments.filter((assignment) => assignment.doctorId === imran.id && assignment.shiftCode === SHIFT_CODES.NIGHT).length).toBeLessThanOrEqual(2);
  });

  test("remaining Night Shifts are balanced", () => {
    const { output } = generated();
    const counts = output.summary.nightDistribution
      .filter((row) => ![DOCTOR_NAMES.ROHAN, DOCTOR_NAMES.IMRAN].includes(row.doctorName))
      .map((row) => row.night);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  test("reduced staffing deactivates OBGYN before Day Shift", () => {
    const { output } = generated();
    const obgynStatus = output.dayShifts.find((item) => item.rosterDate === "2026-06-06" && item.shiftCode === SHIFT_CODES.OBGYN);
    const dayStatus = output.dayShifts.find((item) => item.rosterDate === "2026-06-06" && item.shiftCode === SHIFT_CODES.DAY);

    expect(obgynStatus.isActive).toBe(false);
    expect(dayStatus.isActive).toBe(true);
  });

  test("manual overrides survive regeneration", () => {
    const input = createSeedData();
    const imran = doctor(input, DOCTOR_NAMES.IMRAN);
    const day = shift(input, SHIFT_CODES.DAY);
    input.manualAssignments = [
      {
        id: "manual-day-imran",
        rosterDate: "2026-06-10",
        shiftTypeId: day.id,
        doctorId: imran.id,
        source: "manual",
        isManualOverride: true,
        overrideNote: "Locked by administrator"
      }
    ];

    const output = generateMonthlyRoster(input);
    expect(output.summary.preservedManualCount).toBe(1);
    expect(output.assignments.some((assignment) => assignment.id === "manual-day-imran" && assignment.source === "manual")).toBe(true);
  });

  test("generated assignments are not duplicated for doctor-date-shift", () => {
    const { output } = generated();
    const keys = new Set();

    for (const assignment of output.assignments) {
      const key = `${assignment.doctorId}:${assignment.rosterDate}:${assignment.shiftCode}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
  });

  test("manual exceptional overrides are validated with violation metadata", () => {
    const input = createSeedData();
    const meera = doctor(input, DOCTOR_NAMES.MEERA);
    const morning = shift(input, SHIFT_CODES.MORNING);
    input.manualAssignments = [
      {
        id: "manual-invalid",
        rosterDate: "2026-06-03",
        shiftTypeId: morning.id,
        doctorId: meera.id,
        source: "manual",
        isManualOverride: true,
        hasValidationViolation: true,
        violationCodes: [VALIDATION_CODES.DOCTOR_ON_WEEKLY_OFF],
        overrideNote: "Emergency exception"
      }
    ];

    const state = createGenerationState(input);
    validateRoster(state);

    expect(
      state.validationResults.some(
        (result) =>
          result.ruleCode === VALIDATION_CODES.DOCTOR_ON_WEEKLY_OFF &&
          result.doctorId === meera.id &&
          result.severity === "warning"
      )
    ).toBe(true);
  });

  test("June 2026 seed leave dates appear as unavailable", () => {
    const input = createSeedData();
    const state = createGenerationState(input);
    const priya = doctor(input, DOCTOR_NAMES.PRIYA);
    const result = canAssign(state, priya, SHIFT_CODES.DAY, "2026-06-19");

    expect(result.ok).toBe(false);
    expect(result.violations.map((violation) => violation.code)).toContain(VALIDATION_CODES.DOCTOR_ON_APPROVED_LEAVE);
  });

  test("previous-month Night Shift affects first-day recovery", () => {
    const input = createSeedData();
    const meera = doctor(input, DOCTOR_NAMES.MEERA);
    const night = shift(input, SHIFT_CODES.NIGHT);
    input.previousAssignments = [
      {
        rosterDate: "2026-05-31",
        shiftTypeId: night.id,
        shiftCode: SHIFT_CODES.NIGHT,
        doctorId: meera.id
      }
    ];

    const output = generateMonthlyRoster(input);
    const juneFirstAssignments = assignmentsFor(output, meera.id, "2026-06-01");
    expect(juneFirstAssignments.every((assignment) => assignment.shiftCode === SHIFT_CODES.AFTERNOON)).toBe(true);
  });

  test("full June 2026 generation validates all hard constraints", () => {
    const { output } = generated();
    expect(output.summary.errors).toBe(0);
    expect(output.validationResults.filter((result) => result.severity === "error")).toHaveLength(0);
    expect(output.summary.assignmentCount).toBeGreaterThan(0);
  });
});
