import { withTransaction } from "../db/transaction.js";
import { createHttpError } from "../middleware/http.js";
import {
  deleteGeneratedData,
  ensureRoster,
  getRosterByYearMonth,
  getRosterPayload,
  insertGenerationRun,
  loadGenerationInput,
  persistGenerationOutput,
  persistValidationResults,
  resetRosterDate,
  resetRosterMonth
} from "../repositories/rosterRepository.js";
import { monthStart } from "../scheduler/dateUtils.js";
import { generateMonthlyRoster } from "../scheduler/generator.js";
import { createGenerationState } from "../scheduler/state.js";
import { buildSummary, validateRoster } from "../scheduler/validators.js";

export async function generateRosterForMonth(year, month, options = {}) {
  return withTransaction(async (client) => {
    const roster = await ensureRoster(client, year, month);

    if (options.replaceGeneratedAssignments ?? true) {
      await deleteGeneratedData(client, roster.id, options.clearManualOverrides === true);
    }

    const input = await loadGenerationInput(client, roster, year, month, { includeGenerated: false });
    const output = generateMonthlyRoster(input);
    const updatedRoster = await persistGenerationOutput(client, roster, output, "generator");
    await insertGenerationRun(client, updatedRoster, output);

    return getRosterPayload(client, year, month);
  });
}

export async function validateRosterForMonth(year, month) {
  return withTransaction(async (client) => {
    const roster = await getRosterByYearMonth(client, year, month);
    if (!roster) {
      throw createHttpError(404, "ROSTER_NOT_FOUND", "Generate the roster before validating it.");
    }

    const input = await loadGenerationInput(client, roster, year, month, { includeGenerated: true });
    const state = createGenerationState(input);
    validateRoster(state);
    const summary = buildSummary(state);

    await persistValidationResults(client, roster.id, state.validationResults);
    await client.query(
      `update monthly_rosters
       set validation_status = $2,
           generation_summary = jsonb_strip_nulls(coalesce(generation_summary, '{}'::jsonb) || $3::jsonb)
       where id = $1`,
      [
        roster.id,
        summary.errors > 0 ? "errors" : summary.warnings > 0 ? "warnings" : "valid",
        JSON.stringify({ warnings: summary.warnings, errors: summary.errors, unfilledActiveShifts: summary.unfilledActiveShifts })
      ]
    );

    return getRosterPayload(client, year, month);
  });
}

export async function deleteGeneratedRoster(year, month) {
  return withTransaction(async (client) => {
    const roster = await getRosterByYearMonth(client, year, month);
    if (!roster) return { deleted: false };

    await deleteGeneratedData(client, roster.id, false);
    await client.query(
      `update monthly_rosters
       set status = 'draft',
           validation_status = 'not_run',
           generation_summary = '{}'::jsonb
       where id = $1`,
      [roster.id]
    );
    return { deleted: true };
  });
}

export async function resetRoster(year, month) {
  return withTransaction(async (client) => {
    const roster = await getRosterByYearMonth(client, year, month);
    if (!roster) return { reset: false };
    await resetRosterMonth(client, roster.id);
    return { reset: true };
  });
}

export async function resetSingleDate(rosterId, date) {
  return withTransaction(async (client) => {
    const rosterResult = await client.query(`select * from monthly_rosters where id = $1`, [rosterId]);
    const roster = rosterResult.rows[0];
    if (!roster) {
      throw createHttpError(404, "ROSTER_NOT_FOUND", "Roster was not found.");
    }

    await resetRosterDate(client, rosterId, date);
    const rosterMonth = monthStartFromDate(roster.roster_month);
    const year = Number(rosterMonth.slice(0, 4));
    const month = Number(rosterMonth.slice(5, 7));
    const input = await loadGenerationInput(client, { id: rosterId, rosterMonth }, year, month, {
      includeGenerated: false
    });
    const output = generateMonthlyRoster(input);
    await deleteGeneratedData(client, rosterId, false);
    await persistGenerationOutput(client, { id: rosterId, rosterMonth }, output, "generator");
    return getRosterPayload(client, year, month);
  });
}

export function parseYearMonthFromRosterMonth(rosterMonth) {
  const monthValue = monthStartFromDate(rosterMonth);
  return {
    year: Number(monthValue.slice(0, 4)),
    month: Number(monthValue.slice(5, 7))
  };
}

function monthStartFromDate(value) {
  if (typeof value === "string") return value.slice(0, 10);
  return monthStart(value.getUTCFullYear(), value.getUTCMonth() + 1);
}
