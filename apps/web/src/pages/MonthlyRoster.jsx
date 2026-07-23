import { AlertTriangle, Edit3, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { ActionButton } from "../components/ActionButton.jsx";
import { ErrorState, LoadingState } from "../components/PageState.jsx";
import { ShiftEditor } from "../components/ShiftEditor.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useRoster, useRosterMutations } from "../hooks/useRoster.js";
import { useSelectedMonth } from "../hooks/useSelectedMonth.jsx";
import { dayLabel, getMonthDates, longDateLabel, shiftOrder } from "../utils/calendar.js";
import { assignmentsFor, doctorReasons, statusFor } from "../utils/roster.js";

export function MonthlyRoster() {
  const rosterQuery = useRoster();
  const { generate } = useRosterMutations();
  const { year, month } = useSelectedMonth();
  const [editing, setEditing] = useState(null);

  const dates = useMemo(() => getMonthDates(year, month), [year, month]);

  if (rosterQuery.isLoading) return <LoadingState label="Loading monthly roster..." />;
  if (rosterQuery.isError) return <ErrorState error={rosterQuery.error} />;

  const data = rosterQuery.data;
  const shifts = shiftOrder.map((code) => data.shifts.find((shift) => shift.code === code)).filter(Boolean);

  return (
    <div className="space-y-4">
      <section className="flex flex-col gap-3 rounded border border-line bg-white p-4 shadow-panel md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Monthly Roster</h2>
          <p className="text-sm text-slate-600">{dates.length} calendar dates</p>
        </div>
        <ActionButton icon={Sparkles} onClick={() => generate.mutate({ preserveManualOverrides: true, replaceGeneratedAssignments: true })}>
          Generate Roster
        </ActionButton>
      </section>

      <div className="roster-table overflow-x-auto rounded border border-line bg-white shadow-panel">
        <table className="min-w-[1180px] w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="w-32 px-3 py-3">Date</th>
              <th className="w-20 px-3 py-3">Day</th>
              {shifts.map((shift) => (
                <th key={shift.code} className="px-3 py-3">
                  {shift.name}
                </th>
              ))}
              <th className="w-56 px-3 py-3">Availability</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((date) => (
              <tr key={date} className="border-t border-line align-top">
                <td className="px-3 py-3 font-semibold">{longDateLabel(date)}</td>
                <td className="px-3 py-3 text-slate-600">{dayLabel(date)}</td>
                {shifts.map((shift) => (
                  <td key={shift.code} className="min-w-40 px-2 py-2">
                    <ShiftCell data={data} date={date} shift={shift} onEdit={() => setEditing({ date, shift })} />
                  </td>
                ))}
                <td className="px-3 py-3">
                  <AvailabilityList data={data} date={date} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="roster-mobile space-y-3">
        {dates.map((date) => (
          <section key={date} className="rounded border border-line bg-white p-4 shadow-panel">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">{longDateLabel(date)}</h3>
                <p className="text-sm text-slate-600">{dayLabel(date)}</p>
              </div>
              <AvailabilityList data={data} date={date} compact />
            </div>
            <div className="space-y-2">
              {shifts.map((shift) => (
                <ShiftCell key={shift.code} data={data} date={date} shift={shift} onEdit={() => setEditing({ date, shift })} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {editing ? (
        <ShiftEditor data={data} date={editing.date} shift={editing.shift} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function ShiftCell({ data, date, shift, onEdit }) {
  const assignments = assignmentsFor(data.assignments ?? [], date, shift.code);
  const status = statusFor(data.dayShifts ?? [], date, shift.code);
  const warnings = (data.validationResults ?? []).filter(
    (result) => result.rosterDate === date && (result.shiftCode === shift.code || result.metadata?.shiftCode === shift.code)
  );
  const inactive = status && !status.isActive;
  const manual = assignments.some((assignment) => assignment.isManualOverride) || status?.isManualOverride;
  const violation = assignments.some((assignment) => assignment.hasValidationViolation);

  return (
    <button
      className={[
        "min-h-24 w-full rounded border p-3 text-left transition hover:border-hospital-blue hover:bg-blue-50",
        inactive ? "border-slate-200 bg-slate-50 text-slate-500" : "border-line bg-white",
        violation ? "border-red-300 bg-red-50" : "",
        warnings.length && !violation ? "border-amber-300" : ""
      ].join(" ")}
      onClick={onEdit}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="font-semibold">{shift.name}</span>
        <Edit3 size={16} className="shrink-0 text-slate-500" />
      </div>
      <div className="flex flex-wrap gap-1">
        {inactive ? <StatusBadge>Inactive</StatusBadge> : null}
        {manual ? <StatusBadge tone="blue">Manual</StatusBadge> : null}
        {violation ? <StatusBadge tone="red">Violation</StatusBadge> : null}
        {warnings.length ? <StatusBadge tone="amber">Warning</StatusBadge> : null}
      </div>
      <div className="mt-2 space-y-1">
        {assignments.length ? (
          assignments.map((assignment) => (
            <span
              key={assignment.id}
              className="inline-flex max-w-full rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800"
            >
              {assignment.doctorName}
            </span>
          ))
        ) : inactive ? (
          <span className="text-xs text-slate-500">{status?.inactiveReason ?? "Inactive shift"}</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-hospital-amber">
            <AlertTriangle size={14} />
            Unfilled
          </span>
        )}
      </div>
    </button>
  );
}

function AvailabilityList({ data, date, compact = false }) {
  const items = data.doctors
    .map((doctor) => {
      const reasons = data.shifts.flatMap((shift) =>
        doctorReasons({
          doctor,
          shift,
          date,
          leaves: data.leaves ?? [],
          assignments: data.assignments ?? [],
          eligibility: data.eligibility ?? []
        })
      );
      const unique = [...new Set(reasons.filter((reason) => ["Weekly off", "Approved leave", "Already assigned"].includes(reason)))];
      return unique.length ? { doctor, reasons: unique } : null;
    })
    .filter(Boolean);

  if (compact) {
    return items.length ? <StatusBadge tone="amber">{items.length} blocked</StatusBadge> : <StatusBadge tone="teal">Clear</StatusBadge>;
  }

  if (!items.length) return <span className="text-sm text-teal-700">All clear</span>;

  return (
    <div className="space-y-1">
      {items.slice(0, 4).map((item) => (
        <p key={item.doctor.id} className="text-xs text-slate-600">
          <span className="font-semibold">{item.doctor.name.replace("Dr. ", "")}</span>: {item.reasons.join(", ")}
        </p>
      ))}
      {items.length > 4 ? <p className="text-xs text-slate-500">+{items.length - 4} more</p> : null}
    </div>
  );
}
