export function StatCard({ label, value, tone = "blue", icon: Icon }) {
  const tones = {
    blue: "bg-blue-50 text-hospital-blue",
    teal: "bg-hospital-mint text-hospital-teal",
    amber: "bg-amber-50 text-hospital-amber",
    red: "bg-red-50 text-hospital-red",
    slate: "bg-slate-100 text-slate-700"
  };

  return (
    <div className="rounded border border-line bg-white p-4 shadow-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-600">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-normal">{value ?? 0}</p>
        </div>
        {Icon ? (
          <span className={`grid h-10 w-10 place-items-center rounded ${tones[tone]}`}>
            <Icon size={21} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
