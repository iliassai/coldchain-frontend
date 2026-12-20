import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth-context";
import { Layout } from "./components/Layout";
import { IncidentDetail } from "./pages/IncidentDetail";
import { Incidents } from "./pages/Incidents";
import { Login } from "./pages/Login";
import { Overview } from "./pages/Overview";
import { RefrigeratorDetail } from "./pages/RefrigeratorDetail";

function Protected() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <p role="status" className="text-sm text-slate-600">Chargement de la session…</p>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected />}>
        <Route index element={<Overview />} />
        <Route path="refrigerators/:id" element={<RefrigeratorDetail />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="incidents/:id" element={<IncidentDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
