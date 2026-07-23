import { DOCTOR_NAMES, SHIFT_CODES } from "./constants.js";

export function createSeedData(overrides = {}) {
  const shifts = [
    shift("shift-morning", SHIFT_CODES.MORNING, "Morning Shift", 1, 2, false, false),
    shift("shift-day", SHIFT_CODES.DAY, "Day Shift", 2, 4, false, true),
    shift("shift-obgyn", SHIFT_CODES.OBGYN, "OBGYN Shift", 3, 5, true, false),
    shift("shift-afternoon", SHIFT_CODES.AFTERNOON, "Afternoon Shift", 4, 3, false, false),
    shift("shift-night", SHIFT_CODES.NIGHT, "Night Shift", 5, 1, false, false, true)
  ];

  const doctors = [
    doctor("doctor-meera", DOCTOR_NAMES.MEERA, "Female", 3, true, false),
    doctor("doctor-rohan", DOCTOR_NAMES.ROHAN, "Male", 5, false, true),
    doctor("doctor-aditya", DOCTOR_NAMES.ADITYA, "Male", 4, true, false),
    doctor("doctor-priya", DOCTOR_NAMES.PRIYA, "Female", 2, true, false),
    doctor("doctor-imran", DOCTOR_NAMES.IMRAN, "Male", 7, true, false),
    doctor("doctor-kavya", DOCTOR_NAMES.KAVYA, "Female", 6, true, false)
  ];

  const eligibility = [];
  for (const d of doctors) {
    for (const s of shifts) {
      eligibility.push({
        doctorId: d.id,
        shiftTypeId: s.id,
        shiftCode: s.code,
        isAllowed: isAllowed(d.name, s.code),
        monthlyLimit: d.name === DOCTOR_NAMES.IMRAN && s.code === SHIFT_CODES.NIGHT ? 2 : null,
        weeklyLimit: null
      });
    }
  }

  const doctorByName = new Map(doctors.map((d) => [d.name, d]));
  const leaves = [
    leave(doctorByName.get(DOCTOR_NAMES.MEERA).id, "2026-06-05"),
    leave(doctorByName.get(DOCTOR_NAMES.ADITYA).id, "2026-06-12"),
    leave(doctorByName.get(DOCTOR_NAMES.PRIYA).id, "2026-06-19"),
    leave(doctorByName.get(DOCTOR_NAMES.KAVYA).id, "2026-06-23")
  ];

  return {
    year: 2026,
    month: 6,
    doctors,
    shifts,
    eligibility,
    leaves,
    manualAssignments: [],
    manualDayShifts: [],
    previousAssignments: [],
    ...overrides
  };
}

function doctor(id, name, gender, weeklyOffDay, postNightRecoveryRequired, consecutiveNightsAllowed) {
  return {
    id,
    name,
    gender,
    weeklyOffDay,
    maxShiftsPerWeek: 6,
    postNightRecoveryRequired,
    consecutiveNightsAllowed,
    isActive: true
  };
}

function shift(id, code, name, displayOrder, retentionPriority, femaleOnly, allowsMultipleDoctors, crossesMidnight = false) {
  return {
    id,
    code,
    name,
    startTime: code === SHIFT_CODES.NIGHT ? "20:00" : "10:00",
    endTime: code === SHIFT_CODES.NIGHT ? "08:00" : "18:00",
    crossesMidnight,
    femaleOnly,
    minimumDoctors: 1,
    displayOrder,
    retentionPriority,
    allowsMultipleDoctors,
    isActive: true
  };
}

function leave(doctorId, leaveDate) {
  return {
    id: `${doctorId}-${leaveDate}`,
    doctorId,
    leaveDate,
    reason: "Seed approved leave",
    status: "approved"
  };
}

function isAllowed(doctorName, shiftCode) {
  if (doctorName === DOCTOR_NAMES.ROHAN && shiftCode === SHIFT_CODES.OBGYN) return false;
  if (doctorName === DOCTOR_NAMES.ADITYA && shiftCode === SHIFT_CODES.OBGYN) return false;
  if (doctorName === DOCTOR_NAMES.IMRAN) return [SHIFT_CODES.DAY, SHIFT_CODES.NIGHT].includes(shiftCode);
  return true;
}
