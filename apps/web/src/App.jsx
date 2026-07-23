import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { DoctorWorkload } from "./pages/DoctorWorkload.jsx";
import { LeaveManagement } from "./pages/LeaveManagement.jsx";
import { MonthlyRoster } from "./pages/MonthlyRoster.jsx";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/roster" element={<MonthlyRoster />} />
        <Route path="/workload" element={<DoctorWorkload />} />
        <Route path="/leaves" element={<LeaveManagement />} />
      </Routes>
    </AppShell>
  );
}
