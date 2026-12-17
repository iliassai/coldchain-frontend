import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { canSeeHistory, formatDate } from "../lib";
import type { IncidentKind, IncidentStatus } from "../types";
import { useAsync } from "../useAsync";

const kindLabel: Record<IncidentKind, string> = {
  TEMPERATURE_OUT_OF_RANGE: "Température hors plage",
  SENSOR_SILENT: "Réfrigérateur sans relevé",
};

export function Incidents() {
  const { user } = useAuth();
  const [status, setStatus] = useState<IncidentStatus>("OPEN");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, error, loading, reload } = useAsync(() => api.incidents(status), [status]);
  const exportParams = new URLSearchParams();
  if (from) exportParams.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) exportParams.set("to", new Date(`${to}T23:59:59.999`).toISOString());
  const query = exportParams.toString();
  const exportHref = `/api/v1/exports/incidents.csv${query ? `?${query}` : ""}`;
  const exportRangeValid = Boolean(from) === Boolean(to);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Incidents</h1>
        <div className="flex gap-2">
          <button
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              status === "OPEN" ? "bg-slate-900 text-white" : "border border-slate-300 bg-white"
            }`}
            onClick={() => setStatus("OPEN")}
          >
            Ouverts
          </button>
          {canSeeHistory(user?.role) && (
            <button
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                status === "RESOLVED" ? "bg-slate-900 text-white" : "border border-slate-300 bg-white"
              }`}
              onClick={() => setStatus("RESOLVED")}
            >
              Résolus
            </button>
          )}
          <button className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm" onClick={reload}>
            Actualiser
          </button>
        </div>
      </div>

      {canSeeHistory(user?.role) && <form className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={(event) => event.preventDefault()}>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Du<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm text-slate-900" /></label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Au<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="min-h-10 rounded-md border border-slate-300 px-3 text-sm text-slate-900" /></label>
        {exportRangeValid ? <a className="min-h-10 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white" href={exportHref}>Exporter CSV{!from && !to ? " · tout" : ""}</a> : <span className="pb-2 text-xs text-slate-600">Renseignez les deux dates, ou laissez-les vides pour tout exporter.</span>}
      </form>}

      {loading ? (
        <p className="text-slate-600">Chargement des incidents…</p>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          <p>{error}</p>
          <button className="mt-2 underline" onClick={reload}>
            Réessayer
          </button>
        </div>
      ) : !data || data.count === 0 ? (
        <p className="rounded-lg bg-white p-6 text-slate-600">Aucun incident {status === "OPEN" ? "ouvert" : "résolu"}.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Réfrigérateur</th>
                <th className="px-4 py-3 font-medium">Capteur</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Début</th>
                <th className="px-4 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((incident) => (
                <tr key={incident.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <Link className="font-medium underline" to={`/incidents/${incident.id}`}>
                      {incident.refrigerator.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{incident.kind === "SENSOR_SILENT" ? "Tous les capteurs" : incident.sensor.name}</td>
                  <td className="px-4 py-3">{kindLabel[incident.kind]}</td>
                  <td className="px-4 py-3">{formatDate(incident.started_at)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        incident.status === "OPEN"
                          ? "bg-red-100 text-red-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {incident.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
