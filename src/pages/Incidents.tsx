import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { canSeeHistory, formatDate, incidentStatusLabel } from "../lib";
import type { IncidentKind, IncidentStatusFilter } from "../types";
import { useAsync } from "../useAsync";

function tabClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${active ? "border border-slate-900 bg-slate-900 text-white hover:bg-slate-800" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"}`;
}

function duration(start: string, end: string | null) {
  const minutes = Math.max(0, Math.floor(((end ? new Date(end).getTime() : Date.now()) - new Date(start).getTime()) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainder = minutes % 60;
  return `${days ? `${days} j ` : ""}${hours} h ${remainder.toString().padStart(2, "0")} min`;
}

function isSevere(start: string, end: string | null) {
  return ((end ? new Date(end).getTime() : Date.now()) - new Date(start).getTime()) >= 10 * 60 * 60 * 1000;
}

export function Incidents() {
  const { user } = useAuth();
  const history = canSeeHistory(user?.role);
  const [status, setStatus] = useState<IncidentStatusFilter>("OPEN");
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState<IncidentKind | "">("");
  const [refrigeratorId, setRefrigeratorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fromIso = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
  const toIso = to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined;
  const filters = { kind: kind || undefined, refrigeratorId: refrigeratorId || undefined, from: fromIso, to: toIso };
  const { data, error, loading, refreshing, reload } = useAsync(
    () => api.incidents(status, filters, page),
    [status, kind, refrigeratorId, from, to, page],
    { pollMs: 10000 },
  );
  useEffect(() => setPage(1), [status, kind, refrigeratorId, from, to]);
  const { data: refrigerators } = useAsync(() => api.refrigerators(), [], { pollMs: 60000 });
  const exportParams = new URLSearchParams({ status });
  if (kind) exportParams.set("kind", kind);
  if (refrigeratorId) exportParams.set("refrigerator", refrigeratorId);
  if (fromIso) exportParams.set("from", fromIso);
  if (toIso) exportParams.set("to", toIso);
  const exportHref = `/api/v1/exports/incidents.csv?${exportParams.toString()}`;

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">Centre d’intervention</p>
          <h1 className="page-title">Incidents</h1>
          <p className="page-description">Suivi des alertes et coordination des interventions.</p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Filtrer par état">
          {history && <button type="button" aria-pressed={status === "ALL"} className={tabClass(status === "ALL")} onClick={() => setStatus("ALL")}>Tous</button>}
          <button type="button" aria-pressed={status === "OPEN"} className={tabClass(status === "OPEN")} onClick={() => setStatus("OPEN")}>Ouverts</button>
          {history && <button type="button" aria-pressed={status === "RESOLVED"} className={tabClass(status === "RESOLVED")} onClick={() => setStatus("RESOLVED")}>Clôturés</button>}
          <button type="button" className="inline-flex min-h-11 w-28 items-center justify-center rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait" onClick={reload} disabled={refreshing} aria-busy={refreshing} aria-label={refreshing ? "Actualisation en cours" : "Actualiser"}>Actualiser</button>
        </div>
      </div>

      {history && <form className="incident-export mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={(event) => event.preventDefault()}>
        <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-900">Filtrer et exporter</p><p className="mt-0.5 text-xs text-slate-600">Le CSV reprend l’état et les filtres sélectionnés.</p></div>
        <label className="grid gap-1 text-xs font-medium text-slate-700">Type<select value={kind} onChange={(event) => setKind(event.target.value as IncidentKind | "")} className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm"><option value="">Tous</option><option value="TEMPERATURE_OUT_OF_RANGE">Température hors plage</option></select></label>
        <label className="grid gap-1 text-xs font-medium text-slate-700">Réfrigérateur<select value={refrigeratorId} onChange={(event) => setRefrigeratorId(event.target.value)} className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm"><option value="">Tous</option>{refrigerators?.results.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-slate-700">Du<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm" /></label>
        <label className="grid gap-1 text-xs font-medium text-slate-700">Au<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm" /></label>
        <a className="inline-flex min-h-11 items-center rounded-md bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" href={exportHref}>Télécharger CSV</a>
      </form>}

      {error && <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Actualisation impossible : {error}</p>}
      {loading ? <p role="status" className="text-sm text-slate-600">Chargement des incidents…</p> : error && !data ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"><p className="font-medium">Impossible de charger les incidents.</p><p className="mt-1 text-sm">{error}</p><button type="button" className="mt-3 min-h-11 rounded-md border border-red-200 bg-white px-3 text-sm" onClick={reload}>Réessayer</button></div> : !data || data.count === 0 ? <div className="rounded-xl border border-slate-200 bg-white p-6"><p className="font-medium text-slate-900">Aucun incident {status === "OPEN" ? "ouvert" : status === "RESOLVED" ? "clôturé" : ""}.</p><p className="mt-1 text-sm text-slate-600">Les incidents correspondant à vos filtres apparaîtront ici.</p></div> : <>
        <p className="mb-2 text-sm text-slate-600" role="status" aria-atomic="true">{data.count} incident{data.count === 1 ? "" : "s"}</p>
        <div className="space-y-3 md:hidden">{data.results.map((incident) => {
          const severe = isSevere(incident.started_at, incident.resolved_at);
          return <Link key={incident.id} to={`/incidents/${incident.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
            <div className="flex items-center justify-between gap-3"><span className="font-mono text-xs text-slate-500">#{incident.id.slice(0, 8)}</span><span className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold">{incidentStatusLabel(incident.status)}</span></div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs"><div><dt className="text-slate-500">Début</dt><dd className="mt-0.5 text-slate-800">{formatDate(incident.started_at)}</dd></div><div><dt className="text-slate-500">Fin</dt><dd className="mt-0.5 text-slate-800">{incident.resolved_at ? formatDate(incident.resolved_at) : "—"}</dd></div><div><dt className="text-slate-500">Durée</dt><dd className="mt-0.5 tabular-nums text-slate-800">{duration(incident.started_at, incident.resolved_at)}</dd></div><div><dt className="text-slate-500">Gravité</dt><dd className="mt-1 flex items-center gap-2 text-slate-800"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${severe ? "bg-red-600" : "bg-emerald-600"}`} />{severe ? "Grave" : "Non grave"}</dd></div></dl>
          </Link>;
        })}</div>
        <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-4 py-3 font-medium">ID</th><th className="px-4 py-3 font-medium">Date début</th><th className="px-4 py-3 font-medium">Date fin</th><th className="px-4 py-3 font-medium">Durée</th><th className="px-4 py-3 font-medium">État</th><th className="px-4 py-3 font-medium">Gravité</th></tr></thead><tbody>{data.results.map((incident) => {
          const severe = isSevere(incident.started_at, incident.resolved_at);
          return <tr key={incident.id} className="border-b border-slate-100 last:border-0"><td className="px-4 py-3"><Link className="font-mono text-xs font-medium text-slate-900 underline decoration-slate-300 underline-offset-2" to={`/incidents/${incident.id}`} title={incident.id}>{incident.id.slice(0, 8)}</Link></td><td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{formatDate(incident.started_at)}</td><td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{incident.resolved_at ? formatDate(incident.resolved_at) : "—"}</td><td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-700">{duration(incident.started_at, incident.resolved_at)}</td><td className="px-4 py-3"><span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${incident.status === "OPEN" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{incidentStatusLabel(incident.status)}</span></td><td className="px-4 py-3"><span className="inline-flex items-center gap-2 text-slate-800"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${severe ? "bg-red-600" : "bg-emerald-600"}`} />{severe ? "Grave" : "Non grave"}</span></td></tr>;
        })}</tbody></table></div>
      </>}
    </section>
  );
}
