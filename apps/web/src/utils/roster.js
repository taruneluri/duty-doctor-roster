import { isoDay } from "./calendar.js";

export function assignmentsFor(assignments, date, shiftCode) {
  return assignments.filter((assignment) => assignment.rosterDate === date && assignment.shiftCode === shiftCode);
}

export function statusFor(dayShifts, date, shiftCode) {
  return dayShifts.find((status) => status.rosterDate === date && status.shiftCode === shiftCode) ?? null;
}

export function validationFor(validationResults, date, shiftCode) {
  return validationResults.filter(
    (result) => result.rosterDate === date && (!shiftCode || result.shiftName === shiftCode || result.metadata?.shiftCode === shiftCode)
  );
}

export function leaveForDoctor(leaves, doctorId, date) {
  return leaves.find((leave) => leave.doctorId === doctorId && leave.leaveDate === date);
}

export function doctorReasons({ doctor, shift, date, leaves, assignments, eligibility }) {
  const reasons = [];
  const allowed = eligibility.find((row) => row.doctorId === doctor.id && row.shiftTypeId === shift.id);

  if (shift.femaleOnly && doctor.gender !== "Female") reasons.push("Female-only shift");
  if (!allowed?.isAllowed) reasons.push("Shift not allowed");
  if (doctor.weeklyOffDay === isoDay(date)) reasons.push("Weekly off");
  if (leaveForDoctor(leaves, doctor.id, date)) reasons.push("Approved leave");
  if (assignments.some((assignment) => assignment.rosterDate === date && assignment.doctorId === doctor.id)) {
    reasons.push("Already assigned");
  }

  if (doctor.name === "Dr. Rohan Khanna" && shift.code === "NIGHT" && isoDay(date) > 4) {
    reasons.push("Rohan nights are Mon-Thu");
  }

  if (doctor.name === "Dr. Imran Siddiqui" && !["DAY", "NIGHT"].includes(shift.code)) {
    reasons.push("Imran can only work Day or limited Night");
  }

  return reasons;
}

export function workloadRows(data) {
  if (data?.summary?.doctorWorkload?.length) return data.summary.doctorWorkload;

  return (data?.doctors ?? []).map((doctor) => {
    const rows = (data?.assignments ?? []).filter((assignment) => assignment.doctorId === doctor.id);
    const count = (code) => rows.filter((assignment) => assignment.shiftCode === code).length;
    return {
      doctorId: doctor.id,
      doctorName: doctor.name,
      total: rows.length,
      morning: count("MORNING"),
      day: count("DAY"),
      obgyn: count("OBGYN"),
      afternoon: count("AFTERNOON"),
      night: count("NIGHT"),
      manualOverrides: rows.filter((assignment) => assignment.isManualOverride).length
    };
  });
}
