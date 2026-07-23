import {
  allocateDayShifts,
  allocateMorningAndAfternoonShifts,
  allocateNightShifts,
  allocateObgynShifts,
  allocateRohanFixedPattern
} from "./allocators.js";
import { determineActiveShifts } from "./shiftActivation.js";
import { createGenerationState, getAllAssignments, getAllDayShiftStatuses } from "./state.js";
import { buildSummary, validateRoster } from "./validators.js";

export function generateMonthlyRoster(input) {
  const state = createGenerationState(input);

  allocateRohanFixedPattern(state);
  determineActiveShifts(state);
  allocateNightShifts(state);
  allocateObgynShifts(state);
  allocateMorningAndAfternoonShifts(state);
  allocateDayShifts(state);
  validateRoster(state);

  const summary = buildSummary(state);

  return {
    assignments: getAllAssignments(state),
    dayShifts: getAllDayShiftStatuses(state),
    validationResults: state.validationResults,
    summary,
    state
  };
}
