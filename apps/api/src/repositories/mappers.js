import { toDateOnly } from "../scheduler/dateUtils.js";

export function mapDoctor(row) {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    weeklyOffDay: row.weekly_off_day,
    maxShiftsPerWeek: row.max_shifts_per_week,
    postNightRecoveryRequired: row.post_night_recovery_required,
    consecutiveNightsAllowed: row.consecutive_nights_allowed,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapShift(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    startTime: row.start_time,
    endTime: row.end_time,
    crossesMidnight: row.crosses_midnight,
    femaleOnly: row.female_only,
    minimumDoctors: row.minimum_doctors,
    displayOrder: row.display_order,
    retentionPriority: row.retention_priority,
    allowsMultipleDoctors: row.allows_multiple_doctors,
    isActive: row.is_active
  };
}

export function mapEligibility(row) {
  return {
    doctorId: row.doctor_id,
    shiftTypeId: row.shift_type_id,
    shiftCode: row.shift_code,
    isAllowed: row.is_allowed,
    monthlyLimit: row.monthly_limit,
    weeklyLimit: row.weekly_limit
  };
}

export function mapLeave(row) {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    leaveDate: toDateOnly(row.leave_date),
    reason: row.reason,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapRoster(row) {
  if (!row) return null;
  return {
    id: row.id,
    rosterMonth: toDateOnly(row.roster_month),
    status: row.status,
    generationVersion: row.generation_version,
    generatedAt: row.generated_at,
    generatedBy: row.generated_by,
    validationStatus: row.validation_status,
    generationSummary: row.generation_summary ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapAssignment(row) {
  return {
    id: row.id,
    rosterId: row.roster_id,
    rosterDate: toDateOnly(row.roster_date),
    shiftTypeId: row.shift_type_id,
    shiftCode: row.shift_code,
    shiftName: row.shift_name,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    source: row.source,
    isManualOverride: row.is_manual_override,
    overrideNote: row.override_note,
    hasValidationViolation: row.has_validation_violation,
    violationCodes: row.violation_codes ?? [],
    allowsMultipleDoctorsSnapshot: row.allows_multiple_doctors_snapshot,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapDayShift(row) {
  return {
    id: row.id,
    rosterId: row.roster_id,
    rosterDate: toDateOnly(row.roster_date),
    shiftTypeId: row.shift_type_id,
    shiftCode: row.shift_code,
    shiftName: row.shift_name,
    isActive: row.is_active,
    source: row.source,
    isManualOverride: row.is_manual_override,
    inactiveReason: row.inactive_reason,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapValidation(row) {
  return {
    id: row.id,
    rosterId: row.roster_id,
    rosterDate: toDateOnly(row.roster_date),
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    shiftTypeId: row.shift_type_id,
    shiftCode: row.shift_code,
    shiftName: row.shift_name,
    severity: row.severity,
    ruleCode: row.rule_code,
    message: row.message,
    metadata: row.metadata ?? {},
    createdAt: row.created_at
  };
}
