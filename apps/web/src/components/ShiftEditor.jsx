import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CircleSlash, RotateCcw, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { api } from "../api/client.js";
import { useSelectedMonth } from "../hooks/useSelectedMonth.jsx";
import { assignmentsFor, doctorReasons, statusFor } from "../utils/roster.js";
import { ActionButton } from "./ActionButton.jsx";
import { StatusBadge } from "./StatusBadge.jsx";

export function ShiftEditor({ data, date, shift, onClose }) {
  const queryClient = useQueryClient();
  const { year, month } = useSelectedMonth();
  const [exceptionMode, setExceptionMode] = useState(false);
  const roster = data?.roster;
  const assignments = useMemo(
    () => assignmentsFor(data.assignments ?? [], date, shift.code),
    [data.assignments, date, shift.code]
  );
  const dayShiftStatus = statusFor(data.dayShifts ?? [], date, shift.code);
  const validation = (data.validationResults ?? []).filter(
    (result) => result.rosterDate === date && (result.shiftCode === shift.code || result.metadata?.shiftCode === shift.code)
  );

  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: {
      doctorId: "",
      overrideNote: ""
    }
  });

  useEffect(() => {
    reset({ doctorId: assignments[0]?.doctorId ?? "", overrideNote: assignments[0]?.overrideNote ?? "" });
    setExceptionMode(false);
  }, [assignments, reset]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["roster", year, month] });

  const saveMutation = useMutation({
    mutationFn: (body) => api.saveAssignment(roster.id, body),
    onSuccess: () => {
      toast.success("Assignment saved");
      invalidate();
    },
    onError: (error) => {
      toast.error(error.message);
      if (error.details?.violations?.length) setExceptionMode(true);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (assignmentId) => api.deleteAssignment(assignmentId),
    onSuccess: () => {
      toast.success("Assignment cleared");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const activationMutation = useMutation({
    mutationFn: (payload) => api.updateDayShift(dayShiftStatus.id, payload),
    onSuccess: () => {
      toast.success("Shift status saved");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const resetMutation = useMutation({
    mutationFn: () => api.resetDate(roster.id, date),
    onSuccess: () => {
      toast.success("Date reset");
      invalidate();
      onClose();
    },
    onError: (error) => toast.error(error.message)
  });

  const selectedDoctorId = watch("doctorId");
  const selectedDoctor = data.doctors?.find((doctor) => doctor.id === selectedDoctorId);
  const selectedReasons =
    selectedDoctor && shift
      ? doctorReasons({
          doctor: selectedDoctor,
          shift,
          date,
          leaves: data.leaves ?? [],
          assignments: data.assignments ?? [],
          eligibility: data.eligibility ?? []
        })
      : [];

  const availableDoctors = (data.doctors ?? []).map((doctor) => ({
    doctor,
    reasons: doctorReasons({
      doctor,
      shift,
      date,
      leaves: data.leaves ?? [],
      assignments: data.assignments ?? [],
      eligibility: data.eligibility ?? []
    })
  }));

  const onSubmit = (values) => {
    if (!values.doctorId) {
      toast.error("Choose a doctor first");
      return;
    }

    saveMutation.mutate({
      rosterDate: date,
      shiftTypeId: shift.id,
      doctorId: values.doctorId,
      overrideNote: values.overrideNote || null,
      allowExceptionalOverride: exceptionMode
    });
  };

  if (!roster) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/35">
      <aside className="ml-auto flex h-full w-full max-w-2xl flex-col border-l border-line bg-white shadow-panel">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-hospital-teal">{date}</p>
            <h2 className="text-xl font-semibold">{shift.name}</h2>
            <p className="text-sm text-slate-600">
              {shift.startTime} - {shift.endTime}
            </p>
          </div>
          <button aria-label="Close editor" className="rounded p-2 hover:bg-slate-100" onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {dayShiftStatus?.isActive ? <StatusBadge tone="teal">Active</StatusBadge> : <StatusBadge>Inactive</StatusBadge>}
            {dayShiftStatus?.isManualOverride ? <StatusBadge tone="blue">Manual status</StatusBadge> : null}
            {validation.length ? <StatusBadge tone="amber">{validation.length} warning</StatusBadge> : null}
          </div>

          {dayShiftStatus?.inactiveReason ? (
            <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              {dayShiftStatus.inactiveReason}
            </div>
          ) : null}

          <section className="mt-5">
            <h3 className="text-sm font-semibold uppercase tracking-normal text-slate-500">Current Assignment</h3>
            <div className="mt-2 space-y-2">
              {assignments.length === 0 ? (
                <div className="rounded border border-dashed border-line p-3 text-sm text-slate-600">Unfilled</div>
              ) : (
                assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="flex items-center justify-between gap-3 rounded border border-line p-3"
                  >
                    <div>
                      <p className="font-semibold">{assignment.doctorName}</p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        <StatusBadge tone={assignment.source === "manual" ? "blue" : "slate"}>
                          {assignment.source}
                        </StatusBadge>
                        {assignment.hasValidationViolation ? <StatusBadge tone="red">Violation</StatusBadge> : null}
                      </div>
                    </div>
                    <button
                      aria-label={`Remove ${assignment.doctorName}`}
                      className="rounded p-2 text-hospital-red hover:bg-red-50"
                      onClick={() => deleteMutation.mutate(assignment.id)}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <label className="block">
              <span className="text-sm font-semibold">Doctor</span>
              <select
                className="mt-1 h-11 w-full rounded border border-line bg-white px-3 outline-none focus:border-hospital-blue"
                {...register("doctorId")}
              >
                <option value="">Select doctor</option>
                {availableDoctors.map(({ doctor, reasons }) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                    {reasons.length ? ` - ${reasons.join(", ")}` : ""}
                  </option>
                ))}
              </select>
            </label>

            {selectedReasons.length ? (
              <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="mb-1 flex items-center gap-2 font-semibold">
                  <AlertTriangle size={17} />
                  Validation
                </div>
                <ul className="space-y-1">
                  {selectedReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : selectedDoctor ? (
              <div className="flex items-center gap-2 rounded border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
                <CheckCircle2 size={17} />
                Available for this shift
              </div>
            ) : null}

            <label className="block">
              <span className="text-sm font-semibold">Override note</span>
              <textarea
                rows={3}
                className="mt-1 w-full rounded border border-line px-3 py-2 outline-none focus:border-hospital-blue"
                {...register("overrideNote")}
              />
            </label>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={exceptionMode}
                onChange={(event) => setExceptionMode(event.target.checked)}
                className="h-4 w-4 rounded border-line"
              />
              Save as exceptional override
            </label>

            <div className="flex flex-wrap gap-2">
              <ActionButton icon={Save} disabled={saveMutation.isPending}>
                Save Assignment
              </ActionButton>
              {dayShiftStatus?.id ? (
                <ActionButton
                  type="button"
                  icon={CircleSlash}
                  variant={dayShiftStatus.isActive ? "warning" : "secondary"}
                  onClick={() =>
                    activationMutation.mutate({
                      isActive: !dayShiftStatus.isActive,
                      inactiveReason: dayShiftStatus.isActive ? "Manual inactive shift" : null
                    })
                  }
                >
                  {dayShiftStatus.isActive ? "Mark Inactive" : "Reactivate"}
                </ActionButton>
              ) : null}
              <ActionButton type="button" icon={RotateCcw} variant="secondary" onClick={() => resetMutation.mutate()}>
                Reset Date
              </ActionButton>
            </div>
          </form>

          {validation.length ? (
            <section className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-normal text-slate-500">Warnings</h3>
              <div className="mt-2 space-y-2">
                {validation.map((item) => (
                  <div key={item.id ?? `${item.ruleCode}-${item.message}`} className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="font-semibold">{item.ruleCode}</p>
                    <p>{item.message}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
