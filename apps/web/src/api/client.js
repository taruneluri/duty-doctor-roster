const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.PROD ? "/api" : "http://localhost:5000/api");

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {})
    },
    ...options
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    const error = new Error(payload?.error?.message ?? "Request failed.");
    error.code = payload?.error?.code ?? "REQUEST_FAILED";
    error.details = payload?.error?.details ?? {};
    throw error;
  }

  return payload?.data;
}

export const api = {
  getRoster: (year, month) => apiRequest(`/rosters/${year}/${month}`),
  generateRoster: (year, month, body) =>
    apiRequest(`/rosters/${year}/${month}/generate`, {
      method: "POST",
      body: JSON.stringify(body)
    }),
  validateRoster: (year, month) =>
    apiRequest(`/rosters/${year}/${month}/validate`, {
      method: "POST",
      body: JSON.stringify({})
    }),
  resetRoster: (year, month) =>
    apiRequest(`/rosters/${year}/${month}/reset`, {
      method: "POST",
      body: JSON.stringify({})
    }),
  resetDate: (rosterId, date) =>
    apiRequest(`/rosters/${rosterId}/days/${date}/reset`, {
      method: "POST",
      body: JSON.stringify({})
    }),
  listDoctors: () => apiRequest("/doctors"),
  listShifts: () => apiRequest("/shifts"),
  listLeaves: (month) => apiRequest(`/leaves?month=${month}`),
  createLeave: (body) =>
    apiRequest("/leaves", {
      method: "POST",
      body: JSON.stringify(body)
    }),
  updateLeave: (id, body) =>
    apiRequest(`/leaves/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  deleteLeave: (id) =>
    apiRequest(`/leaves/${id}`, {
      method: "DELETE"
    }),
  saveAssignment: (rosterId, body) =>
    apiRequest(`/rosters/${rosterId}/assignments`, {
      method: "POST",
      body: JSON.stringify(body)
    }),
  patchAssignment: (assignmentId, body) =>
    apiRequest(`/assignments/${assignmentId}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    }),
  deleteAssignment: (assignmentId) =>
    apiRequest(`/assignments/${assignmentId}`, {
      method: "DELETE"
    }),
  updateDayShift: (id, body) =>
    apiRequest(`/roster-day-shifts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    })
};
