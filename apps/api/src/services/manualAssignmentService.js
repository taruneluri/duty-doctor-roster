import { withTransaction } from "../db/transaction.js";
import { createHttpError } from "../middleware/http.js";
import {
  createManualAssignmentRow,
  deleteAssignmentRow,
  getRosterById,
  loadGenerationInput,
  selectAssignmentById,
  updateAssignmentRow
} from "../repositories/rosterRepository.js";
import { validateAssignmentRules } from "../scheduler/availability.js";
import { createGenerationState } from "../scheduler/state.js";
import { parseYearMonthFromRosterMonth } from "./rosterService.js";

export async function validateManualAssignment(client, input) {
  const roster = await getRosterById(client, input.rosterId);
  if (!roster) {
    throw createHttpError(404, "ROSTER_NOT_FOUND", "Roster was not found.");
  }

  const { year, month } = parseYearMonthFromRosterMonth(roster.rosterMonth);
  const generationInput = await loadGenerationInput(client, roster, year, month, { includeGenerated: true });
  generationInput.manualAssignments = generationInput.manualAssignments.filter(
    (assignment) => assignment.id !== input.assignmentId
  );

  const state = createGenerationState(generationInput);
  const doctor = state.doctorsById.get(input.doctorId);
  const shift = state.shiftsById.get(input.shiftTypeId);

  if (!doctor) {
    throw createHttpError(404, "DOCTOR_NOT_FOUND", "Doctor was not found.");
  }

  if (!shift) {
    throw createHttpError(404, "SHIFT_NOT_FOUND", "Shift was not found.");
  }

  const violations = validateAssignmentRules(state, doctor, shift.code, input.rosterDate);
  return {
    valid: violations.length === 0,
    violations,
    doctor,
    shift
  };
}

export async function saveManualAssignment(input) {
  return withTransaction(async (client) => {
    const validation = await validateManualAssignment(client, input);
    enforceExceptionalOverridePolicy(validation, input);

    return createManualAssignmentRow(client, {
      ...input,
      hasValidationViolation: !validation.valid,
      violationCodes: validation.violations.map((violation) => violation.code),
      updatedBy: input.updatedBy ?? "admin"
    });
  });
}

export async function patchManualAssignment(assignmentId, input) {
  return withTransaction(async (client) => {
    const existing = await selectAssignmentById(client, assignmentId);
    if (!existing) {
      throw createHttpError(404, "ASSIGNMENT_NOT_FOUND", "Assignment was not found.");
    }

    const validation = await validateManualAssignment(client, {
      rosterId: existing.rosterId,
      rosterDate: existing.rosterDate,
      shiftTypeId: existing.shiftTypeId,
      doctorId: input.doctorId ?? existing.doctorId,
      assignmentId
    });
    enforceExceptionalOverridePolicy(validation, input);

    const updated = await updateAssignmentRow(client, assignmentId, {
      doctorId: input.doctorId,
      overrideNote: input.overrideNote,
      hasValidationViolation: !validation.valid,
      violationCodes: validation.violations.map((violation) => violation.code),
      updatedBy: input.updatedBy ?? "admin"
    });

    if (!updated) {
      throw createHttpError(404, "ASSIGNMENT_NOT_FOUND", "Assignment was not found.");
    }

    return updated;
  });
}

export async function removeAssignment(assignmentId) {
  return withTransaction(async (client) => {
    const deleted = await deleteAssignmentRow(client, assignmentId);
    if (!deleted) {
      throw createHttpError(404, "ASSIGNMENT_NOT_FOUND", "Assignment was not found.");
    }
    return { deleted: true };
  });
}

export async function validateAssignmentOnly(input) {
  return withTransaction(async (client) => validateManualAssignment(client, input));
}

function enforceExceptionalOverridePolicy(validation, input) {
  if (validation.valid) return;

  if (!input.allowExceptionalOverride) {
    throw createHttpError(
      422,
      validation.violations[0]?.code ?? "MANUAL_ASSIGNMENT_INVALID",
      validation.violations[0]?.message ?? "Manual assignment violates a hard rule.",
      { violations: validation.violations }
    );
  }

  if (!input.overrideNote?.trim()) {
    throw createHttpError(
      422,
      "OVERRIDE_NOTE_REQUIRED",
      "A note is required to save an exceptional manual override.",
      { violations: validation.violations }
    );
  }
}
