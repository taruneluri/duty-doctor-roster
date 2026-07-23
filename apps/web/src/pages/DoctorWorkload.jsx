import { AlertTriangle, CalendarOff, Moon, UserCheck } from "lucide-react";
import { ErrorState, LoadingState } from "../components/PageState.jsx";
import { StatCard } from "../components/StatCard.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useRoster } from "../hooks/useRoster.js";
import { workloadRows } from "../utils/roster.js";

const weeklyOffNames = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function DoctorWorkload() {
  const rosterQuery = useRoster();

  if (rosterQuery.isLoading) return <LoadingState label="Loading doctor workload..." />;
  if (rosterQuery.isError) return <ErrorState error={rosterQuery.error} />;

  const data = rosterQuery.data;
  const rows = workloadRows(data);
  const totalNight = rows.reduce((sum, row) => sum + row.night, 0);
  const totalObgyn = rows.reduce((sum, row) => sum + row.obgyn, 0);
  const manual = rows.reduce((sum, row) => sum + row.manualOverrides, 0);
  const leaveDays = data.leaves.length;

  return (
    <div className="space-y-4">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Night shifts" value={totalNight} icon={Moon} tone="blue" />
        <StatCard label="OBGYN duties" value={totalObgyn} icon={UserCheck} tone="teal" />
        <StatCard label="Manual overrides" value={manual} icon={AlertTriangle} tone="amber" />
        <StatCard label="Approved leave days" value={leaveDays} icon={CalendarOff} tone="slate" />
      </section>

      <section className="rounded border border-line bg-white shadow-panel">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-lg font-semibold">Doctor Workload</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[980px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Weekly off</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Morning</th>
                <th className="px-4 py-3">Day</th>
                <th className="px-4 py-3">OBGYN</th>
                <th className="px-4 py-3">Afternoon</th>
                <th className="px-4 py-3">Night</th>
                <th className="px-4 py-3">Leave</th>
                <th className="px-4 py-3">Manual</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const doctor = data.doctors.find((item) => item.id === row.doctorId);
                const leaves = data.leaves.filter((leave) => leave.doctorId === row.doctorId);
                const warnings = data.validationResults.filter((result) => result.doctorId === row.doctorId);
                return (
                  <tr key={row.doctorId} className="border-t border-line">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{row.doctorName}</div>
                      <div className="mt-1 flex gap-1">
                        {warnings.length ? <StatusBadge tone="amber">{warnings.length} warning</StatusBadge> : <StatusBadge tone="teal">Valid</StatusBadge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">{weeklyOffNames[doctor?.weeklyOffDay] ?? "-"}</td>
                    <td className="px-4 py-3 font-semibold">{row.total}</td>
                    <td className="px-4 py-3">{row.morning}</td>
                    <td className="px-4 py-3">{row.day}</td>
                    <td className="px-4 py-3">{row.obgyn}</td>
                    <td className="px-4 py-3">{row.afternoon}</td>
                    <td className="px-4 py-3">{row.night}</td>
                    <td className="px-4 py-3">{leaves.map((leave) => leave.leaveDate.slice(8)).join(", ") || "-"}</td>
                    <td className="px-4 py-3">{row.manualOverrides}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
