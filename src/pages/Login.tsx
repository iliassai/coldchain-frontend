import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";

function loginErrorMessage(reason: unknown) {
  const raw = reason instanceof Error ? reason.message : "Connexion impossible.";
  if (raw === "Invalid email or password.") return "Courriel ou mot de passe invalide.";
  if (raw === "Request failed") return "Connexion impossible. Vérifiez votre connexion.";
  return raw || "Connexion impossible.";
}

export function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <p className="text-sm text-slate-600" role="status">Chargement…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate("/");
    } catch (reason) {
      setError(loginErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6"
        aria-describedby={error ? "login-error" : undefined}
      >
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Cold Chain Monitoring</h1>
        <p className="mt-2 text-sm text-slate-600">Connexion</p>

        <label className="mt-6 block text-sm font-medium text-slate-800">
          Courriel
          <input
            type="email"
            required
            autoComplete="username"
            aria-invalid={error ? true : undefined}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
            }}
            className="mt-1.5 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
          />
        </label>

        <label className="mt-4 block text-sm font-medium text-slate-800">
          Mot de passe
          <input
            type="password"
            required
            autoComplete="current-password"
            aria-invalid={error ? true : undefined}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError(null);
            }}
            className="mt-1.5 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
          />
        </label>

        {error && (
          <p id="login-error" role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}
