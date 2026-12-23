import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { canSeeHistory, formatDate, incidentKindLabel, incidentStatusLabel } from "../lib";
import type { IncidentKind, IncidentStatus } from "../types";
import { useAsync } from "../useAsync";

function tabClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
    active
      ? "border border-slate-900 bg-slate-900 text-white hover:bg-slate-800 hover:border-slate-800"
      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hover:border-slate-400 hover:text-slate-950"
  }`;
}

export function Incidents() {
  const { user } = useAuth();
  const [status, setStatus] = useState<IncidentStatus>("OPEN");
  const [kind, setKind] = useState<IncidentKind | "">("");
  const [refrigeratorId, setRefrigeratorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, error, loading, refreshing, reload } = useAsync(() => api.incidents(status), [status], { pollMs: 10000 });
  const { data: refrigerators } = useAsync(() => api.refrigerators(), [], { pollMs: 60000 });
  const exportParams = new URLSearchParams();
  exportParams.set("status", status);
  if (kind) exportParams.set("kind", kind);
  if (refrigeratorId) exportParams.set("refrigerator", refrigeratorId);
  if (from) exportParams.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) exportParams.set("to", new Date(`${to}T23:59:59.999`).toISOString());
  const query = exportParams.toString();
  const exportHref = `/api/v1/exports/incidents.csv${query ? `?${query}` : ""}`;
  const exportRangeValid = Boolean(from) === Boolean(to);

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">Centre d’intervention</p>
          <h1 className="page-title">Incidents</h1>
          <p className="page-description">Suivi des alertes et coordination des interventions.</p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Filtres d'incidents">
          <button type="button" aria-pressed={status === "OPEN"} className={tabClass(status === "OPEN")} onClick={() => setStatus("OPEN")}>
            Ouverts
          </button>
          {canSeeHistory(user?.role) && (
            <button type="button" aria-pressed={status === "RESOLVED"} className={tabClass(status === "RESOLVED")} onClick={() => setStatus("RESOLVED")}>
              Résolus
            </button>
          )}
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 hover:border-slate-400 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 disabled:cursor-not-allowed"
            onClick={reload}
            disabled={refreshing}
            aria-busy={refreshing}
          >
            {refreshing ? "Actualisation…" : "Actualiser"}
          </button>
        </div>
      </div>

      {canSeeHistory(user?.role) && (
        <form className="incident-export mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={(event) => event.preventDefault()}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900">Exporter les incidents</p>
            <p className="mt-0.5 text-xs text-slate-600">Export simple avec les filtres sélectionnés.</p>
          </div>
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Type
            <select value={kind} onChange={(event) => setKind(event.target.value as IncidentKind | "")} className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700">
              <option value="">Tous</option>
              <option value="TEMPERATURE_OUT_OF_RANGE">Température hors plage</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Réfrigérateur
            <select value={refrigeratorId} onChange={(event) => setRefrigeratorId(event.target.value)} className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700">
              <option value="">Tous</option>
              {refrigerators?.results.map((refrigerator) => <option key={refrigerator.id} value={refrigerator.id}>{refrigerator.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Du
            <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Au
            <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700" />
          </label>
          {exportRangeValid ? (
            <a className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" href={exportHref}>
              Exporter CSV{!from && !to ? " (tout)" : ""}
            </a>
          ) : (
            <p role="status" className="pb-2 text-xs text-amber-800">Renseignez les deux dates, ou laissez-les vides pour tout exporter.</p>
          )}
        </form>
      )}

      {error && <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Actualisation impossible : {error}</p>}

      {loading ? (
        <p role="status" className="text-sm text-slate-600">Chargement des incidents…</p>
      ) : error && !data ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
          <p className="font-medium">Impossible de charger les incidents.</p>
          <p className="mt-1 text-sm">{error}</p>
          <button type="button" className="mt-3 inline-flex min-h-11 items-center rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-medium hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" onClick={reload}>
            Réessayer
          </button>
        </div>
      ) : !data || data.count === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="font-medium text-slate-900">Aucun incident {status === "OPEN" ? "ouvert" : "résolu"}.</p>
          <p className="mt-1 text-sm text-slate-600">
            {status === "OPEN" ? "Les nouveaux incidents apparaîtront ici dès qu’une mesure sort de la plage autorisée." : "L’historique des incidents résolus apparaîtra ici."}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {data.results.map((incident) => (
              <Link key={incident.id} to={`/incidents/${incident.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-950">{incident.refrigerator.name}</p>
                    <p className="mt-1 text-sm text-slate-600">{incidentKindLabel(incident.kind)}</p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${incident.status === "OPEN" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                    {incidentStatusLabel(incident.status)}
                  </span>
                </div>
                <p className="mt-3 text-xs text-slate-600">Début : <span className="font-medium text-slate-800">{formatDate(incident.started_at)}</span></p>
              </Link>
            ))}
          </div>

          <div className="incident-table-wrap hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Réfrigérateur</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Début</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((incident) => (
                  <tr key={incident.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <Link className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" to={`/incidents/${incident.id}`}>
                        {incident.refrigerator.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{incidentKindLabel(incident.kind)}</td>
                    <td className="px-4 py-3 text-slate-700 tabular-nums">{formatDate(incident.started_at)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                          incident.status === "OPEN"
                            ? "border-red-200 bg-red-50 text-red-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {incidentStatusLabel(incident.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
