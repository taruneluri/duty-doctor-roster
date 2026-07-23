import clsx from "clsx";

export function StatusBadge({ children, tone = "slate" }) {
  const tones = {
    slate: "border-slate-200 bg-slate-50 text-slate-700",
    teal: "border-teal-200 bg-teal-50 text-teal-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    red: "border-red-200 bg-red-50 text-red-800",
    blue: "border-blue-200 bg-blue-50 text-blue-800"
  };

  return (
    <span className={clsx("inline-flex items-center rounded border px-2 py-1 text-xs font-semibold", tones[tone])}>
      {children}
    </span>
  );
}
