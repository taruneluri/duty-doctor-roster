export function LoadingState({ label = "Loading..." }) {
  return <div className="rounded border border-line bg-white p-6 text-sm text-slate-600">{label}</div>;
}

export function ErrorState({ error }) {
  return (
    <div className="rounded border border-red-200 bg-red-50 p-5 text-sm text-hospital-red">
      {error?.message ?? "Something went wrong."}
    </div>
  );
}
