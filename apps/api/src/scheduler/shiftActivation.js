import { SHIFT_CODES } from "./constants.js";
import { unavailableReasonsForDate } from "./availability.js";
import {
  getAssignmentsForSlot,
  getDayShiftStatus,
  getDoctorAssignmentOnDate,
  setDayShiftStatus
} from "./state.js";

export function determineActiveShifts(state) {
  for (const date of state.dates) {
    const unavailableCount = state.doctors.filter(
      (doctor) => unavailableReasonsForDate(state, doctor, date).length > 0
    ).length;

    if (unavailableCount >= 2) {
      deactivateGeneratedShift(state, date, SHIFT_CODES.OBGYN, "Reduced staffing: two or more doctors unavailable.");
    }

    if (unavailableCount >= 3) {
      deactivateGeneratedShift(state, date, SHIFT_CODES.DAY, "Reduced staffing: three or more doctors unavailable.");
    }

    const unassignedDoctorCount = state.doctors.filter((doctor) => {
      if (getDoctorAssignmentOnDate(state, doctor.id, date)) return false;
      return unavailableReasonsForDate(state, doctor, date).filter(
        (reason) => reason.code !== "MULTIPLE_SHIFTS_SAME_DAY"
      ).length === 0;
    }).length;

    const activeGenerated = state.shifts
      .filter((shift) => getDayShiftStatus(state, date, shift.code)?.isActive)
      .sort((a, b) => b.retentionPriority - a.retentionPriority);

    let requiredOpenSlots = activeGenerated.filter((shift) => {
      const status = getDayShiftStatus(state, date, shift.code);
      const existingCount = getAssignmentsForSlot(state, date, shift.code).length;
      return !status?.isManualOverride && existingCount < shift.minimumDoctors;
    }).length;
    while (requiredOpenSlots > unassignedDoctorCount && activeGenerated.length > 0) {
      const shift = activeGenerated.shift();
      const status = getDayShiftStatus(state, date, shift.code);
      if (!status?.isManualOverride && status?.isActive) {
        deactivateGeneratedShift(
          state,
          date,
          shift.code,
          "Reduced staffing fallback retained higher priority shifts first."
        );
        requiredOpenSlots -= 1;
      }
    }
  }
}

function deactivateGeneratedShift(state, date, shiftCode, reason) {
  const status = getDayShiftStatus(state, date, shiftCode);
  if (!status || status.isManualOverride) return;

  setDayShiftStatus(state, date, shiftCode, {
    isActive: false,
    source: "generated",
    inactiveReason: reason
  });
}
