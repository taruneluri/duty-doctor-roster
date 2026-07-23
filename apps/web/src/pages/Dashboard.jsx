import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleSlash,
  ClipboardCheck,
  RotateCcw,
  Sparkles,
  UserCheck
} from "lucide-react";
import { useState } from "react";
import { ActionButton } from "../components/ActionButton.jsx";
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import { ErrorState, LoadingState } from "../components/PageState.jsx";
import { StatCard } from "../components/StatCard.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useRoster, useRosterMutations } from "../hooks/useRoster.js";
import { useSelectedMonth } from "../hooks/useSelectedMonth.jsx";
import { formatMonth } from "../utils/calendar.js";
import { workloadRows } from "../utils/roster.js";

export function Dashboard() {
  const rosterQuery = useRoster();
  const { generate, validate, reset } = useRosterMutations();
  const { year, month } = useSelectedMonth();
  const [confirmGenerate, setConfirmGenerate] = useState(false);
  const [clearManual, setClearManual] = useState(false);

  if (rosterQuery.isLoading) return <LoadingState label="Loading roster dashboard..." />;
  if (rosterQuery.isError) return <ErrorState error={rosterQuery.error} />;

  const data = rosterQuery.data;
  const summary = data.summary ?? {};
  const rows = workloadRows(data);
  const manualCount = summary.manualOverrides ?? data.assignments.filter((assignment) => assignment.isManualOverride).length;
  const generatedCount = data.assignments.filter((assignment) => assignment.source === "generated").length;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 rounded border border-line bg-white p-5 shadow-panel lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-normal">{formatMonth(year, month)}</h2>
            <StatusBadge tone={data.roster?.status === "generated" ? "teal" : "slate"}>
              {data.roster?.status ?? "not generated"}
            </StatusBadge>
            {data.roster?.validationStatus ? <StatusBadge tone="blue">{data.roster.validationStatus}</StatusBadge> : null}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {data.roster ? `Generation version ${data.roster.generationVersion}` : "Ready for first generation"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionButton icon={Sparkles} onClick={() => setConfirmGenerate(true)} disabled={generate.isPending}>
            Generate Roster
          </ActionButton>
          <ActionButton icon={ClipboardCheck} variant="secondary" onClick={() => validate.mutate()} disabled={!data.roster}>
            Validate
          </ActionButton>
          <ActionButton icon={RotateCcw} variant="danger" onClick={() => reset.mutate()} disabled={!data.roster}>
            Reset Month
          </ActionButton>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total assignments" value={summary.assignmentCount ?? data.assignments.length} icon={CalendarClock} />
        <StatCard label="Active shifts" value={summary.activeShifts ?? data.dayShifts.filter((s) => s.isActive).length} icon={CheckCircle2} tone="teal" />
        <StatCard label="Inactive shifts" value={summary.inactiveShifts ?? data.dayShifts.filter((s) => !s.isActive).length} icon={CircleSlash} tone="slate" />
        <StatCard label="Manual overrides" value={manualCount} icon={UserCheck} tone="blue" />
        <StatCard label="Warnings" value={summary.warnings ?? data.validationResults.filter((r) => r.severity === "warning").length} icon={AlertTriangle} tone="amber" />
        <StatCard label="Errors" value={summary.errors ?? data.validationResults.filter((r) => r.severity === "error").length} icon={AlertTriangle} tone="red" />
        <StatCard label="Unfilled active shifts" value={summary.unfilledActiveShifts ?? 0} icon={CircleSlash} tone="amber" />
        <StatCard label="Generated assignments" value={generatedCount} icon={Sparkles} tone="teal" />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded border border-line bg-white shadow-panel">
          <div className="border-b border-line px-4 py-3">
            <h3 className="font-semibold">Doctor Workload</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Night</th>
                  <th className="px-4 py-3">OBGYN</th>
                  <th className="px-4 py-3">Manual</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.doctorId} className="border-t border-line">
                    <td className="px-4 py-3 font-medium">{row.doctorName}</td>
                    <td className="px-4 py-3">{row.total}</td>
                    <td className="px-4 py-3">{row.night}</td>
                    <td className="px-4 py-3">{row.obgyn}</td>
                    <td className="px-4 py-3">{row.manualOverrides}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded border border-line bg-white shadow-panel">
          <div className="border-b border-line px-4 py-3">
            <h3 className="font-semibold">Recent Validation</h3>
          </div>
          <div className="max-h-[360px] space-y-2 overflow-auto p-4">
            {data.validationResults.length ? (
              data.validationResults.slice(0, 12).map((result) => (
                <div key={result.id} className="rounded border border-line p-3 text-sm">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <StatusBadge tone={result.severity === "error" ? "red" : "amber"}>{result.severity}</StatusBadge>
                    <span className="text-xs text-slate-500">{result.rosterDate}</span>
                  </div>
                  <p className="font-semibold">{result.ruleCode}</p>
                  <p className="text-slate-600">{result.message}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600">No validation messages.</p>
            )}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmGenerate}
        title="Generate roster"
        confirmLabel="Generate"
        busy={generate.isPending}
        danger={clearManual}
        onCancel={() => setConfirmGenerate(false)}
        onConfirm={() => {
          generate.mutate({
            preserveManualOverrides: !clearManual,
            replaceGeneratedAssignments: true,
            clearManualOverrides: clearManual
          });
          setConfirmGenerate(false);
        }}
      >
        <p>
          Month: <strong>{formatMonth(year, month)}</strong>
        </p>
        <p>Existing generated assignments: {generatedCount}</p>
        <p>Manual overrides: {manualCount}</p>
        <p>Approved leave records: {data.leaves.length}</p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={clearManual}
            onChange={(event) => setClearManual(event.target.checked)}
            className="h-4 w-4 rounded border-line"
          />
          Clear manual overrides before generation
        </label>
      </ConfirmDialog>
    </div>
  );
}
