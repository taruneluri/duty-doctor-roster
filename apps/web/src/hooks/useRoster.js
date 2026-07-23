import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../api/client.js";
import { useSelectedMonth } from "./useSelectedMonth.jsx";

export function useRoster() {
  const { year, month, monthValue } = useSelectedMonth();

  return useQuery({
    queryKey: ["roster", year, month],
    queryFn: () => api.getRoster(year, month),
    meta: { monthValue }
  });
}

export function useRosterMutations() {
  const queryClient = useQueryClient();
  const { year, month } = useSelectedMonth();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["roster", year, month] });

  const generate = useMutation({
    mutationFn: (body) => api.generateRoster(year, month, body),
    onSuccess: () => {
      toast.success("Roster generated");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const validate = useMutation({
    mutationFn: () => api.validateRoster(year, month),
    onSuccess: () => {
      toast.success("Roster validated");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  const reset = useMutation({
    mutationFn: () => api.resetRoster(year, month),
    onSuccess: () => {
      toast.success("Roster reset");
      invalidate();
    },
    onError: (error) => toast.error(error.message)
  });

  return { generate, validate, reset, invalidate };
}
