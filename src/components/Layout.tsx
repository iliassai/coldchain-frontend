import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth-context";
import { roleLabel } from "../lib";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 md:w-auto ${
    isActive
      ? "bg-slate-900 text-white hover:bg-slate-800"
      : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
  }`;

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-sm"
      >
        Aller au contenu
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="text-lg font-bold tracking-tight text-slate-950">Cold Chain Monitoring</span>
            </div>

            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 md:hidden"
              aria-expanded={menuOpen}
              aria-controls="main-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="sr-only">{menuOpen ? "Fermer le menu" : "Ouvrir le menu"}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                {menuOpen ? (
                  <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                ) : (
                  <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>

            <div className="hidden items-center gap-3 md:flex">
              {user && (
                <span className="text-sm text-slate-600">
                  <span className="font-medium text-slate-800">{user.full_name || user.email}</span>
                  <span className="text-slate-400"> · </span>
                  <span>{user.role ? roleLabel(user.role) : "Compte utilisateur"}</span>
                </span>
              )}
            </div>
          </div>

          <div
            id="main-menu"
            className={`${menuOpen ? "mt-3 grid gap-3 border-t border-slate-200 pt-3" : "hidden"} md:mt-3 md:flex md:items-center md:justify-between md:gap-4 md:border-t md:border-slate-200 md:pt-3`}
          >
            <nav aria-label="Navigation principale" className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center">
              <NavLink to="/" end className={navClass}>
                Réfrigérateurs
              </NavLink>
              {user?.role && <NavLink to="/incidents" className={navClass}>Incidents</NavLink>}
              {user?.role === "ADMIN" && (
                <a className={navClass({ isActive: false })} href="/admin/">Administration</a>
              )}
            </nav>

            {user && (
              <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 md:flex-row md:items-center md:border-t-0 md:pt-0">
                <div className="text-sm text-slate-600 md:hidden">
                  <p className="font-medium text-slate-800">{user.full_name || user.email}</p>
                  <p>{user.role ? roleLabel(user.role) : "Compte utilisateur"}</p>
                </div>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  onClick={async () => {
                    await logout();
                    navigate("/login");
                  }}
                >
                  Déconnexion
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main id="contenu" className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
