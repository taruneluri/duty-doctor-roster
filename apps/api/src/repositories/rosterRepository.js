import { query } from "../db/pool.js";
import { monthStart, nextMonthStart, previousDate, toDateOnly } from "../scheduler/dateUtils.js";
import {
  mapAssignment,
  mapDayShift,
  mapDoctor,
  mapEligibility,
  mapLeave,
  mapRoster,
  mapShift,
  mapValidation
} from "./mappers.js";

export async function getRosterByYearMonth(client = { query }, year, month) {
  const result = await client.query(`select * from monthly_rosters where roster_month = $1`, [
    monthStart(year, month)
  ]);
  return mapRoster(result.rows[0]);
}

export async function getRosterById(client = { query }, rosterId) {
  const result = await client.query(`select * from monthly_rosters where id = $1`, [rosterId]);
  return mapRoster(result.rows[0]);
}

export async function ensureRoster(client, year, month) {
  const result = await client.query(
    `insert into monthly_rosters (roster_month, status)
     values ($1, 'draft')
     on conflict (roster_month) do update set roster_month = excluded.roster_month
     returning *`,
    [monthStart(year, month)]
  );
  return mapRoster(result.rows[0]);
}

export async function loadGenerationInput(client, roster, year, month, options = {}) {
  const includeGenerated = options.includeGenerated ?? false;
  const doctors = await selectDoctors(client);
  const shifts = await selectShifts(client);
  const eligibility = await selectEligibility(client);
  const leaves = await selectLeaves(client, year, month);
  const assignments = await selectAssignments(client, roster.id, includeGenerated);
  const dayShifts = await selectDayShifts(client, roster.id, includeGenerated);
  const previousAssignments = await selectPreviousFinalDayAssignments(client, year, month);

  return {
    year,
    month,
    doctors,
    shifts,
    eligibility,
    leaves,
    manualAssignments: assignments,
    manualDayShifts: dayShifts,
    previousAssignments
  };
}

export async function getRosterPayload(client = { query }, year, month) {
  const roster = await getRosterByYearMonth(client, year, month);
  const [doctors, shifts, eligibility, leaves] = await Promise.all([
    selectDoctors(client),
    selectShifts(client),
    selectEligibility(client),
    selectLeaves(client, year, month)
  ]);

  if (!roster) {
    return {
      roster: null,
      doctors,
      shifts,
      eligibility,
      leaves,
      assignments: [],
      dayShifts: [],
      validationResults: [],
      summary: null
    };
  }

  const [assignments, dayShifts, validationResults] = await Promise.all([
    selectAssignments(client, roster.id, true),
    selectDayShifts(client, roster.id, true),
    selectValidationResults(client, roster.id)
  ]);

  return {
    roster,
    doctors,
    shifts,
    eligibility,
    leaves,
    assignments,
    dayShifts,
    validationResults,
    summary: roster.generationSummary ?? null
  };
}

export async function deleteGeneratedData(client, rosterId, clearManualOverrides = false) {
  if (clearManualOverrides) {
    await client.query(`delete from roster_validation_results where roster_id = $1`, [rosterId]);
    await client.query(`delete from roster_assignments where roster_id = $1`, [rosterId]);
    await client.query(`delete from roster_day_shifts where roster_id = $1`, [rosterId]);
    return;
  }

  await client.query(`delete from roster_validation_results where roster_id = $1`, [rosterId]);
  await client.query(
    `delete from roster_assignments
     where roster_id = $1
       and source = 'generated'
       and is_manual_override = false`,
    [rosterId]
  );
  await client.query(
    `delete from roster_day_shifts
     where roster_id = $1
       and source = 'generated'
       and is_manual_override = false`,
    [rosterId]
  );
}

export async function persistGenerationOutput(client, roster, output, updatedBy = "generator") {
  for (const status of output.dayShifts) {
    await client.query(
      `insert into roster_day_shifts (
         roster_id, roster_date, shift_type_id, is_active, source,
         is_manual_override, inactive_reason, updated_by
       )
       values ($1, $2, $3, $4, $5, false, $6, $7)
       on conflict (roster_id, roster_date, shift_type_id)
       do update set
         is_active = excluded.is_active,
         source = excluded.source,
         inactive_reason = excluded.inactive_reason,
         updated_by = excluded.updated_by
       where roster_day_shifts.is_manual_override = false`,
      [
        roster.id,
        status.rosterDate,
        status.shiftTypeId,
        status.isActive,
        status.source,
        status.inactiveReason,
        updatedBy
      ]
    );
  }

  for (const assignment of output.assignments.filter((row) => row.source === "generated")) {
    await client.query(
      `insert into roster_assignments (
         roster_id, roster_date, shift_type_id, doctor_id,
         allows_multiple_doctors_snapshot, source, is_manual_override,
         override_note, has_validation_violation, violation_codes,
         created_by, updated_by
       )
       values ($1, $2, $3, $4, $5, 'generated', false, null, false, '[]'::jsonb, $6, $6)
       on conflict do nothing`,
      [
        roster.id,
        assignment.rosterDate,
        assignment.shiftTypeId,
        assignment.doctorId,
        assignment.allowsMultipleDoctorsSnapshot,
        updatedBy
      ]
    );
  }

  await persistValidationResults(client, roster.id, output.validationResults);

  const validationStatus = output.summary.errors > 0 ? "errors" : output.summary.warnings > 0 ? "warnings" : "valid";

  const result = await client.query(
    `update monthly_rosters
     set status = 'generated',
         generation_version = generation_version + 1,
         generated_at = now(),
         generated_by = $2,
         validation_status = $3,
         generation_summary = $4::jsonb
     where id = $1
     returning *`,
    [roster.id, updatedBy, validationStatus, JSON.stringify(output.summary)]
  );

  return mapRoster(result.rows[0]);
}

export async function persistValidationResults(client, rosterId, results) {
  await client.query(`delete from roster_validation_results where roster_id = $1`, [rosterId]);

  for (const result of results) {
    await client.query(
      `insert into roster_validation_results (
         roster_id, roster_date, doctor_id, shift_type_id,
         severity, rule_code, message, metadata
       )
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [
        rosterId,
        result.rosterDate ?? null,
        result.doctorId ?? null,
        result.shiftTypeId ?? null,
        result.severity,
        result.ruleCode,
        result.message,
        JSON.stringify(result.metadata ?? {})
      ]
    );
  }
}

export async function insertGenerationRun(client, roster, output, status = "completed") {
  await client.query(
    `insert into roster_generation_runs (
       roster_id, roster_month, completed_at, status, preserved_manual_count,
       generated_assignment_count, warnings_count, errors_count, summary
     )
     values ($1, $2, now(), $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      roster.id,
      roster.rosterMonth,
      status,
      output.summary.preservedManualCount,
      output.summary.generatedAssignmentCount,
      output.summary.warnings,
      output.summary.errors,
      JSON.stringify(output.summary)
    ]
  );
}

export async function createManualAssignmentRow(client, input) {
  const shift = await client.query(`select allows_multiple_doctors from shift_types where id = $1`, [
    input.shiftTypeId
  ]);
  const allowsMultiple = shift.rows[0]?.allows_multiple_doctors ?? false;

  if (!allowsMultiple) {
    await client.query(
      `delete from roster_assignments
       where roster_id = $1 and roster_date = $2 and shift_type_id = $3`,
      [input.rosterId, input.rosterDate, input.shiftTypeId]
    );
  }

  const result = await client.query(
    `insert into roster_assignments (
       roster_id, roster_date, shift_type_id, doctor_id,
       allows_multiple_doctors_snapshot, source, is_manual_override,
       override_note, has_validation_violation, violation_codes,
       created_by, updated_by
     )
     values ($1, $2, $3, $4, $5, 'manual', true, $6, $7, $8::jsonb, $9, $9)
     returning *`,
    [
      input.rosterId,
      input.rosterDate,
      input.shiftTypeId,
      input.doctorId,
      allowsMultiple,
      input.overrideNote ?? null,
      input.hasValidationViolation,
      JSON.stringify(input.violationCodes ?? []),
      input.updatedBy ?? "admin"
    ]
  );

  return selectAssignmentById(client, result.rows[0].id);
}

export async function updateAssignmentRow(client, assignmentId, input) {
  const result = await client.query(
    `update roster_assignments
     set doctor_id = coalesce($2, doctor_id),
         override_note = $3,
         has_validation_violation = coalesce($4, has_validation_violation),
         violation_codes = coalesce($5::jsonb, violation_codes),
         source = 'manual',
         is_manual_override = true,
         updated_by = $6
     where id = $1
     returning *`,
    [
      assignmentId,
      input.doctorId ?? null,
      input.overrideNote ?? null,
      input.hasValidationViolation ?? null,
      input.violationCodes ? JSON.stringify(input.violationCodes) : null,
      input.updatedBy ?? "admin"
    ]
  );
  return result.rows[0] ? selectAssignmentById(client, result.rows[0].id) : null;
}

export async function deleteAssignmentRow(client, assignmentId) {
  const result = await client.query(`delete from roster_assignments where id = $1 returning id`, [assignmentId]);
  return result.rowCount > 0;
}

export async function selectAssignmentById(client = { query }, assignmentId) {
  const result = await client.query(assignmentSelectSql("where a.id = $1"), [assignmentId]);
  return result.rows[0] ? mapAssignment(result.rows[0]) : null;
}

export async function updateDayShiftRow(client, id, input) {
  const result = await client.query(
    `update roster_day_shifts
     set is_active = coalesce($2, is_active),
         source = 'manual',
         is_manual_override = true,
         inactive_reason = $3,
         updated_by = $4
     where id = $1
     returning *`,
    [id, input.isActive ?? null, input.inactiveReason ?? null, input.updatedBy ?? "admin"]
  );
  return result.rows[0] ? selectDayShiftById(client, result.rows[0].id) : null;
}

export async function selectDayShiftById(client = { query }, id) {
  const result = await client.query(dayShiftSelectSql("where ds.id = $1"), [id]);
  return result.rows[0] ? mapDayShift(result.rows[0]) : null;
}

export async function resetRosterDate(client, rosterId, date) {
  await client.query(
    `delete from roster_assignments
     where roster_id = $1 and roster_date = $2 and is_manual_override = true`,
    [rosterId, date]
  );
  await client.query(
    `delete from roster_day_shifts
     where roster_id = $1 and roster_date = $2 and is_manual_override = true`,
    [rosterId, date]
  );
}

export async function resetRosterMonth(client, rosterId) {
  await client.query(`delete from roster_assignments where roster_id = $1`, [rosterId]);
  await client.query(`delete from roster_day_shifts where roster_id = $1`, [rosterId]);
  await client.query(`delete from roster_validation_results where roster_id = $1`, [rosterId]);
  await client.query(
    `update monthly_rosters
     set status = 'draft',
         validation_status = 'not_run',
         generation_summary = '{}'::jsonb
     where id = $1`,
    [rosterId]
  );
}

async function selectDoctors(client) {
  const result = await client.query(`select * from doctors where is_active = true order by name`);
  return result.rows.map(mapDoctor);
}

async function selectShifts(client) {
  const result = await client.query(`select * from shift_types where is_active = true order by display_order`);
  return result.rows.map(mapShift);
}

async function selectEligibility(client) {
  const result = await client.query(
    `select e.*, s.code as shift_code
     from doctor_shift_eligibility e
     join shift_types s on s.id = e.shift_type_id`
  );
  return result.rows.map(mapEligibility);
}

async function selectLeaves(client, year, month) {
  const result = await client.query(
    `select l.*, d.name as doctor_name
     from doctor_leaves l
     join doctors d on d.id = l.doctor_id
     where l.status = 'approved'
       and l.leave_date >= $1
       and l.leave_date < $2
     order by l.leave_date, d.name`,
    [monthStart(year, month), nextMonthStart(year, month)]
  );
  return result.rows.map(mapLeave);
}

async function selectAssignments(client, rosterId, includeGenerated) {
  const where = includeGenerated
    ? "where a.roster_id = $1"
    : "where a.roster_id = $1 and a.is_manual_override = true";
  const result = await client.query(assignmentSelectSql(where), [rosterId]);
  return result.rows.map(mapAssignment);
}

async function selectDayShifts(client, rosterId, includeGenerated) {
  const where = includeGenerated
    ? "where ds.roster_id = $1"
    : "where ds.roster_id = $1 and ds.is_manual_override = true";
  const result = await client.query(dayShiftSelectSql(where), [rosterId]);
  return result.rows.map(mapDayShift);
}

async function selectValidationResults(client, rosterId) {
  const result = await client.query(
    `select v.*, d.name as doctor_name, s.code as shift_code, s.name as shift_name
     from roster_validation_results v
     left join doctors d on d.id = v.doctor_id
     left join shift_types s on s.id = v.shift_type_id
     where v.roster_id = $1
     order by v.severity, v.roster_date nulls last, v.created_at`,
    [rosterId]
  );
  return result.rows.map(mapValidation);
}

async function selectPreviousFinalDayAssignments(client, year, month) {
  const firstDay = monthStart(year, month);
  const finalPreviousDay = previousDate(firstDay);
  const previousMonth = finalPreviousDay.slice(0, 7) + "-01";
  const result = await client.query(
    assignmentSelectSql(
      `where r.roster_month = $1
       and a.roster_date = $2`
    ),
    [previousMonth, finalPreviousDay]
  );
  return result.rows.map(mapAssignment);
}

function assignmentSelectSql(whereClause) {
  return `select a.*,
           s.code as shift_code,
           s.name as shift_name,
           d.name as doctor_name
          from roster_assignments a
          join shift_types s on s.id = a.shift_type_id
          join doctors d on d.id = a.doctor_id
          join monthly_rosters r on r.id = a.roster_id
          ${whereClause}
          order by a.roster_date, s.display_order, d.name`;
}

function dayShiftSelectSql(whereClause) {
  return `select ds.*,
           s.code as shift_code,
           s.name as shift_name
          from roster_day_shifts ds
          join shift_types s on s.id = ds.shift_type_id
          ${whereClause}
          order by ds.roster_date, s.display_order`;
}
