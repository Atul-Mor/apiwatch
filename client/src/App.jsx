import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout.jsx";
import ApiDetails from "./pages/ApiDetails.jsx";
import ApiTester from "./pages/ApiTester.jsx";
import Dashboard from "./pages/Dashboard.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="checks/new" element={<ApiTester />} />
        <Route path="checks/:id/edit" element={<ApiTester />} />
        <Route path="checks/:id" element={<ApiDetails />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
