import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";
import { BrandLogo } from "../components/BrandLogo";

function loginErrorMessage(reason: unknown) {
  const raw = reason instanceof Error ? reason.message : "Connexion impossible.";
  if (raw === "Invalid email or password.") return "Adresse e-mail ou mot de passe invalide.";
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

  if (loading) return <main className="login-main min-h-screen"><p role="status" className="text-sm text-slate-600">Chargement…</p></main>;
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
    <main className="login-shell">
      <aside className="login-aside" aria-label="Cold Chain">
        <a href="/" className="app-brand"><BrandLogo light /></a>
        <div className="login-message">
          <h2>La chaîne du froid, sous contrôle.</h2>
          <p>Suivez vos équipements, repérez les écarts et coordonnez les interventions depuis un seul espace.</p>
        </div>
        <p className="login-footer">Plateforme de supervision · Accès réservé aux opérateurs</p>
      </aside>
      <div className="login-main">
        <form onSubmit={onSubmit} className="login-card" aria-describedby={error ? "login-error" : undefined}>
          <p className="page-eyebrow">Espace opérateur</p>
          <h1>Bienvenue</h1>
          <p>Connectez-vous pour consulter l’état des équipements et les incidents.</p>
          <label>
            Adresse e-mail
            <input type="email" required autoComplete="username" aria-invalid={error ? true : undefined} value={email} onChange={(event) => { setEmail(event.target.value); if (error) setError(null); }} />
          </label>
          <label>
            Mot de passe
            <input type="password" required autoComplete="current-password" aria-invalid={error ? true : undefined} value={password} onChange={(event) => { setPassword(event.target.value); if (error) setError(null); }} />
          </label>
          {error && <p id="login-error" role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={busy} className="login-submit disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Connexion…" : "Se connecter"}</button>
        </form>
      </div>
    </main>
  );
}
