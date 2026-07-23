import { AlertTriangle, X } from "lucide-react";
import { ActionButton } from "./ActionButton.jsx";

export function ConfirmDialog({ open, title, children, confirmLabel, busy, danger, onCancel, onConfirm }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4">
      <div className="w-full max-w-lg rounded border border-line bg-white shadow-panel">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded bg-amber-50 text-hospital-amber">
              <AlertTriangle size={19} />
            </span>
            <h2 className="text-lg font-semibold">{title}</h2>
          </div>
          <button aria-label="Close dialog" className="rounded p-2 hover:bg-slate-100" onClick={onCancel}>
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4 text-sm text-slate-700">{children}</div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <ActionButton variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
            {busy ? "Working..." : confirmLabel}
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
