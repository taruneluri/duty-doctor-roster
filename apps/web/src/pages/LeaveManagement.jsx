import { CalendarPlus, Pencil, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../api/client.js";
import { ActionButton } from "../components/ActionButton.jsx";
import { ErrorState, LoadingState } from "../components/PageState.jsx";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { useRoster } from "../hooks/useRoster.js";
import { useSelectedMonth } from "../hooks/useSelectedMonth.jsx";

export function LeaveManagement() {
  const rosterQuery = useRoster();
  const queryClient = useQueryClient();
  const { year, month, monthValue } = useSelectedMonth();
  const [editing, setEditing] = useState(null);
  const [doctorFilter, setDoctorFilter] = useState("all");
  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      doctorId: "",
      leaveDate: `${monthValue}-01`,
      reason: ""
    }
  });

  useEffect(() => {
    if (!editing) reset({ doctorId: "", leaveDate: `${monthValue}-01`, reason: "" });
  }, [editing, monthValue, reset]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["roster", year, month] });

  const saveMutation = useMutation({
    mutationFn: (values) =>
      editing ? api.updateLeave(editing.id, values) : api.createLeave(values),
    onSuccess: () => {
      toast.success(editing ? "Leave updated" : "Leave added");
      setEditing(null);
      reset({ doctorId: "", leaveDate: `${monthValue}-01`, reason: "" });
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.deleteLeave(id),
    onSuccess: () => {
      toast.success("Leave removed");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const onEdit = (leave) => {
    setEditing(leave);
    reset({
      doctorId: leave.doctorId,
      leaveDate: leave.leaveDate,
      reason: leave.reason ?? ""
    });
  };

  const onSubmit = (values) => {
    saveMutation.mutate({
      doctorId: values.doctorId,
      leaveDate: values.leaveDate,
      reason: values.reason || null
    });
  };

  const data = rosterQuery.data;
  const leaves = useMemo(
    () =>
      !data
        ? []
        : doctorFilter === "all"
          ? data.leaves
          : data.leaves.filter((leave) => leave.doctorId === doctorFilter),
    [data, doctorFilter]
  );

  if (rosterQuery.isLoading) return <LoadingState label="Loading leave records..." />;
  if (rosterQuery.isError) return <ErrorState error={rosterQuery.error} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
      <section className="rounded border border-line bg-white shadow-panel">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-lg font-semibold">{editing ? "Edit Leave" : "Add Leave"}</h2>
        </div>
        <form className="space-y-4 p-4" onSubmit={handleSubmit(onSubmit)}>
          <label className="block">
            <span className="text-sm font-semibold">Doctor</span>
            <select
              className="mt-1 h-11 w-full rounded border border-line bg-white px-3 outline-none focus:border-hospital-blue"
              {...register("doctorId", { required: true })}
            >
              <option value="">Select doctor</option>
              {data.doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Leave date</span>
            <input
              type="date"
              className="mt-1 h-11 w-full rounded border border-line px-3 outline-none focus:border-hospital-blue"
              {...register("leaveDate", { required: true })}
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Reason</span>
            <textarea
              rows={3}
              className="mt-1 w-full rounded border border-line px-3 py-2 outline-none focus:border-hospital-blue"
              {...register("reason")}
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <ActionButton icon={editing ? Save : CalendarPlus} disabled={saveMutation.isPending}>
              {editing ? "Save Leave" : "Add Leave"}
            </ActionButton>
            {editing ? (
              <ActionButton
                type="button"
                icon={X}
                variant="secondary"
                onClick={() => {
                  setEditing(null);
                  reset({ doctorId: "", leaveDate: `${monthValue}-01`, reason: "" });
                }}
              >
                Cancel
              </ActionButton>
            ) : null}
          </div>
        </form>
      </section>

      <section className="rounded border border-line bg-white shadow-panel">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-lg font-semibold">Approved Leave</h2>
          <select
            aria-label="Filter by doctor"
            value={doctorFilter}
            onChange={(event) => setDoctorFilter(event.target.value)}
            className="h-10 rounded border border-line bg-white px-3 text-sm outline-none"
          >
            <option value="all">All doctors</option>
            {data.doctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.name}
              </option>
            ))}
          </select>
        </div>

        <div className="divide-y divide-line">
          {leaves.length ? (
            leaves.map((leave) => (
              <div key={leave.id} className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{leave.doctorName}</p>
                    <StatusBadge tone="teal">{leave.status}</StatusBadge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {leave.leaveDate}
                    {leave.reason ? ` - ${leave.reason}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button aria-label="Edit leave" className="rounded p-2 text-hospital-blue hover:bg-blue-50" onClick={() => onEdit(leave)}>
                    <Pencil size={18} />
                  </button>
                  <button aria-label="Delete leave" className="rounded p-2 text-hospital-red hover:bg-red-50" onClick={() => deleteMutation.mutate(leave.id)}>
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="p-4 text-sm text-slate-600">No approved leave records for this filter.</p>
          )}
        </div>
      </section>
    </div>
  );
}
