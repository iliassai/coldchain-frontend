import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";
import { roleLabel } from "../lib";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `app-nav-link ${isActive ? "app-nav-link-active" : ""}`;

function BrandMark() {
  return (
    <span className="app-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3.5v17M17 3.5v17M3.5 7h17M3.5 17h17M4.8 4.8l14.4 14.4m0-14.4L4.8 19.2" />
      </svg>
    </span>
  );
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  return (
    <nav aria-label="Navigation principale" className="app-nav">
      <NavLink to="/" end className={linkClass} onClick={onNavigate}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>
        <span>Réfrigérateurs</span>
      </NavLink>
      {user?.role && <NavLink to="/incidents" className={linkClass} onClick={onNavigate}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2.9 19a1.3 1.3 0 0 0 1.1 2h16a1.3 1.3 0 0 0 1.1-2L12 3Z"/><path d="M12 9v4m0 3h.01"/></svg>
        <span>Incidents</span>
      </NavLink>}
      {user?.role === "ADMIN" && <a className="app-nav-link" href="/admin/" onClick={onNavigate}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/></svg>
        <span>Administration</span>
      </a>}
    </nav>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const menuOpen = openPath === location.pathname;

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <aside className="app-sidebar">
        <a href="/" className="app-brand">
          <BrandMark />
          <span className="app-brand-copy"><strong>Cold Chain</strong><small>Surveillance thermique</small></span>
        </a>
        <p className="app-nav-label">ESPACE DE TRAVAIL</p>
        <Navigation />
        <div className="app-sidebar-footer">
          <div className="app-user-avatar" aria-hidden="true">{(user?.full_name || user?.email || "U").trim().slice(0, 1).toUpperCase()}</div>
          <div className="app-user-copy"><strong>{user?.full_name || user?.email}</strong><span>{user?.role ? roleLabel(user.role) : "Compte utilisateur"}</span></div>
          <button type="button" className="app-icon-button" aria-label="Déconnexion" title="Déconnexion" onClick={signOut}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
          </button>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="app-mobile-header">
          <a href="/" className="app-brand"><BrandMark /><span className="app-brand-copy"><strong>Cold Chain</strong><small>Surveillance thermique</small></span></a>
          <button type="button" className="app-mobile-menu-button" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setOpenPath(menuOpen ? null : location.pathname)}>
            <span className="sr-only">{menuOpen ? "Fermer le menu" : "Ouvrir le menu"}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">{menuOpen ? <path d="m6 6 12 12M18 6 6 18"/> : <path d="M4 7h16M4 12h16M4 17h16"/>}</svg>
          </button>
        </header>
        {menuOpen && <div id="mobile-navigation" className="app-mobile-navigation">
          <Navigation onNavigate={() => setOpenPath(null)} />
          <div className="app-mobile-user">
            <div className="app-user-avatar" aria-hidden="true">{(user?.full_name || user?.email || "U").trim().slice(0, 1).toUpperCase()}</div>
            <div className="app-user-copy"><strong>{user?.full_name || user?.email}</strong><span>{user?.role ? roleLabel(user.role) : "Compte utilisateur"}</span></div>
            <button type="button" className="app-mobile-logout" onClick={signOut}>Déconnexion</button>
          </div>
        </div>}
        <main id="contenu" className="app-content"><Outlet /></main>
      </div>
    </div>
  );
}
