import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { StatusBadge } from "../components/StatusBadge";
import { TemperatureChart } from "../components/TemperatureChart";
import {
  canSeeHistory,
  formatAge,
  formatDate,
  formatHumidity,
  formatNumber,
  formatTemperature,
  formatTemperatureRange,
  incidentCountLabel,
  refrigeratorStatus,
} from "../lib";
import { useAsync } from "../useAsync";

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultRange() {
  const now = new Date();
  const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return { from: toLocalInput(from), to: toLocalInput(now) };
}

export function RefrigeratorDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();

  const initialRange = useMemo(() => defaultRange(), []);
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [range, setRange] = useState(initialRange);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [liveRange, setLiveRange] = useState(true);

  const fridge = useAsync(() => api.refrigerator(id), [id], { pollMs: 5000 });
  const history = useAsync(
    () => {
      if (liveRange) {
        const now = new Date();
        const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        return api.measurementSummary(id, start.toISOString(), now.toISOString());
      }
      const fromDate = new Date(range.from);
      const toDate = new Date(range.to);
      return api.measurementSummary(id, fromDate.toISOString(), toDate.toISOString());
    },
    [id, range.from, range.to, liveRange],
    { pollMs: 3000 },
  );
  const incidents = useAsync(() => (user?.role ? api.incidents("OPEN", { refrigeratorId: id }) : Promise.resolve(null)), [id, user?.role]);

  if (fridge.loading) return <p className="text-sm text-slate-600">Chargement du réfrigérateur…</p>;
  if (fridge.error && !fridge.data) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{fridge.error}</p>;
  if (!fridge.data) return null;

  const item = fridge.data;
  const threshold = item.threshold_policy;
  const buckets = history.data?.results ?? [];
  const bucketSeconds = history.data?.bucket_seconds ?? 1200;
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const rangeValid = Boolean(from) && Boolean(to) && !Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime()) && fromDate <= toDate;
  const rangeDirty = from !== range.from || to !== range.to;

  function applyRange() {
    if (!from || !to) {
      setRangeError("Sélectionnez une date de début et une date de fin.");
      return;
    }
    const nextFrom = new Date(from);
    const nextTo = new Date(to);
    if (Number.isNaN(nextFrom.getTime()) || Number.isNaN(nextTo.getTime())) {
      setRangeError("La période sélectionnée est invalide.");
      return;
    }
    if (nextFrom > nextTo) {
      setRangeError("La date de début doit précéder la date de fin.");
      return;
    }
    setRangeError(null);
    setRange({ from, to });
    setLiveRange(false);
  }

  return (
    <section className="space-y-6">
      {fridge.error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Actualisation impossible : {fridge.error}</p>}
      <div>
        <Link to="/" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          ← Tous les réfrigérateurs
        </Link>
        <div className="page-heading mt-2">
          <div>
            <p className="page-eyebrow">Fiche équipement</p>
            <h1 className="page-title">{item.name}</h1>
            <p className="page-description">{item.location || "Emplacement non renseigné"}</p>
          </div>
          <div className="flex items-center gap-2">
            {fridge.refreshing && <span className="text-xs text-slate-500" aria-live="polite">Actualisation…</span>}
            <StatusBadge status={refrigeratorStatus(item)} />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-medium text-slate-600">Dernière mesure</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-950">
            {item.latest_reading ? formatTemperature(item.latest_reading.temperature) : "Aucune mesure"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {formatHumidity(item.latest_reading?.humidity ?? null)}
            <span className="text-slate-400"> · </span>
            {formatAge(item.latest_reading?.measured_at ?? null)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-medium text-slate-600">Plage autorisée</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
            {threshold ? `${formatNumber(threshold.min_temperature)}–${formatNumber(threshold.max_temperature)} °C` : "Non définie"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {threshold ? `Active depuis le ${formatDate(threshold.effective_from)}` : "Aucune plage configurée"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-medium text-slate-600">Incidents ouverts</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-950">{item.open_incident_count}</p>
          <p className="mt-1 text-sm text-slate-600">
            {item.open_incident_count > 0 ? "Une action opérateur peut être nécessaire." : "Aucun incident ouvert en ce moment."}
          </p>
        </div>
      </div>

      {item.open_incident_count > 0 ? (
        <section aria-labelledby="open-incidents-title" className="rounded-xl border border-red-200 bg-white">
          <div className="border-b border-red-100 px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-red-100 text-sm font-bold text-red-800" aria-hidden="true">!</span>
                <div>
                  <h2 id="open-incidents-title" className="text-base font-semibold text-slate-950">
                    {incidentCountLabel(item.open_incident_count)} ouvert{item.open_incident_count > 1 ? "s" : ""}
                  </h2>
                  <p className="text-sm text-slate-600">Intervention ou acquittement requis selon votre rôle.</p>
                </div>
              </div>
            </div>
          </div>

          {incidents.loading ? (
            <p role="status" className="px-4 py-4 text-sm text-slate-600 sm:px-5">Chargement des incidents…</p>
          ) : incidents.error ? (
            <div className="px-4 py-4 text-sm text-slate-800 sm:px-5">
              <p role="alert">{incidents.error}</p>
              <button type="button" className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" onClick={incidents.reload}>Réessayer</button>
            </div>
          ) : incidents.data?.results.length ? (
            <ul className="divide-y divide-slate-200">
              {incidents.data.results.map((incident) => {
                const measurement = incident.trigger_measurement;
                const min = incident.threshold_policy?.min_temperature;
                const max = incident.threshold_policy?.max_temperature;
                return (
                  <li key={incident.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-950">Température hors plage</h3>
                          <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">En cours</span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          Ouvert {formatAge(incident.started_at)} <span className="text-slate-400">·</span> {formatDate(incident.started_at)}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">{formatTemperatureRange(min, max)}</p>

                        <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Température</dt>
                            <dd className={`mt-1 text-sm font-semibold tabular-nums ${measurement && min != null && max != null && (Number(measurement.temperature) < Number(min) || Number(measurement.temperature) > Number(max)) ? "text-red-800" : "text-slate-950"}`}>
                              {measurement ? formatTemperature(measurement.temperature) : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Humidité</dt>
                            <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-950">
                              {measurement?.humidity != null ? `${formatNumber(measurement.humidity)} %` : "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Mesurée le</dt>
                            <dd className="mt-1 text-sm text-slate-700">
                              {measurement ? formatDate(measurement.measured_at) : "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="flex shrink-0 items-start lg:pl-4">
                        <Link
                          to={`/incidents/${incident.id}`}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:w-auto"
                        >
                          Voir l’incident
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-4 text-sm text-slate-700 sm:px-5">Aucun incident ouvert.</p>
          )}
        </section>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
          <p className="font-medium text-slate-900">Aucun incident ouvert</p>
          <p className="mt-1 text-sm text-slate-600">La dernière situation connue de ce réfrigérateur ne présente pas d’incident ouvert.</p>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Historique des mesures</h2>
            <p className="mt-1 text-sm text-slate-600">
              {liveRange ? "Dernières 24 heures · actualisation automatique" : "Température et humidité sur la période sélectionnée."}
            </p>
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              applyRange();
            }}
          >
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
              Du
              <input
                name="from"
                autoComplete="off"
                type="datetime-local"
                value={from}
                max={to || undefined}
                required
                onChange={(event) => {
                  setFrom(event.target.value);
                  if (rangeError) setRangeError(null);
                }}
                className="min-h-11 rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
              Au
              <input
                name="to"
                autoComplete="off"
                type="datetime-local"
                value={to}
                min={from || undefined}
                required
                onChange={(event) => {
                  setTo(event.target.value);
                  if (rangeError) setRangeError(null);
                }}
                className="min-h-11 rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
              />
            </label>
            <button type="submit" className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              Afficher
            </button>
            {!liveRange && (
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                onClick={() => {
                  const next = defaultRange();
                  setFrom(next.from);
                  setTo(next.to);
                  setRange(next);
                  setRangeError(null);
                  setLiveRange(true);
                }}
              >
                Suivre le direct
              </button>
            )}
          </form>
          <div className="flex flex-wrap items-center gap-2">
            {canSeeHistory(user?.role) && rangeValid && (
              <a
                className={`inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${rangeDirty ? "pointer-events-none opacity-50" : "bg-white text-slate-800 hover:bg-slate-50"}`}
                href={`/api/v1/exports/measurements.csv?refrigerator=${encodeURIComponent(id)}&from=${encodeURIComponent(new Date(range.from).toISOString())}&to=${encodeURIComponent(new Date(range.to).toISOString())}`}
                aria-disabled={rangeDirty}
                tabIndex={rangeDirty ? -1 : undefined}
                title={rangeDirty ? "Cliquez sur Afficher pour appliquer la période avant d’exporter." : "Exporter les mesures de la période affichée"}
              >
                Exporter CSV
              </a>
            )}
            {rangeDirty && <span className="text-xs text-slate-600">Cliquez sur « Afficher » pour appliquer la période.</span>}
          </div>
        </div>

        {rangeError && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{rangeError}</p>}

        {history.loading ? (
          <p role="status" className="mt-4 text-sm text-slate-600">Chargement des mesures…</p>
        ) : history.error && !history.data ? (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{history.error}</p>
        ) : history.data?.count === 0 ? (
          <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">Aucune mesure sur cette période.</p>
        ) : (
          <div className="mt-4 grid gap-5">
            {history.error && <p role="alert" className="text-sm text-amber-900">Actualisation du graphe impossible : {history.error}</p>}
            <TemperatureChart
              buckets={buckets}
              metric="temperature"
              bucketSeconds={bucketSeconds}
              min={threshold ? Number(threshold.min_temperature) : undefined}
              max={threshold ? Number(threshold.max_temperature) : undefined}
            />
            <TemperatureChart buckets={buckets} metric="humidity" bucketSeconds={bucketSeconds} />
          </div>
        )}
      </div>
    </section>
  );
}
