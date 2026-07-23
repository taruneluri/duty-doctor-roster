import { Activity, CalendarDays, ClipboardList, Stethoscope, UsersRound } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useSelectedMonth } from "../hooks/useSelectedMonth.jsx";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: Activity },
  { to: "/roster", label: "Monthly Roster", icon: CalendarDays },
  { to: "/workload", label: "Doctor Workload", icon: UsersRound },
  { to: "/leaves", label: "Leave Management", icon: ClipboardList }
];

export function AppShell({ children }) {
  const { monthValue, setMonthValue } = useSelectedMonth();

  return (
    <div className="min-h-screen bg-[#f5f8fb] text-ink">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded bg-hospital-mint text-hospital-teal">
              <Stethoscope size={24} />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-normal">Duty Doctor Roster</h1>
              <p className="text-sm text-slate-600">Emergency department scheduling</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <nav className="flex flex-wrap gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      "inline-flex h-10 items-center gap-2 rounded border px-3 text-sm font-medium transition",
                      isActive
                        ? "border-hospital-teal bg-hospital-mint text-hospital-teal"
                        : "border-line bg-white text-slate-700 hover:border-slate-400"
                    ].join(" ")
                  }
                >
                  <item.icon size={17} />
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <label className="flex h-10 items-center gap-2 rounded border border-line bg-white px-3 text-sm font-medium">
              <CalendarDays size={17} className="text-hospital-blue" />
              <input
                aria-label="Selected roster month"
                type="month"
                value={monthValue}
                onChange={(event) => setMonthValue(event.target.value)}
                className="bg-transparent outline-none"
              />
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-5">{children}</main>
    </div>
  );
}
