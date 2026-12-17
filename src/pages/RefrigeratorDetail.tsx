import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { StatusBadge } from "../components/StatusBadge";
import { TemperatureChart } from "../components/TemperatureChart";
import { canSeeHistory, canSeeMeasurementHistory, formatAge, formatDate, refrigeratorStatus } from "../lib";
import { useAsync } from "../useAsync";

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const initialTo = new Date();
const initialFrom = new Date(initialTo.getTime() - 24 * 60 * 60 * 1000);

export function RefrigeratorDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const allowed = canSeeMeasurementHistory(user?.role);

  const [from, setFrom] = useState(toLocalInput(initialFrom));
  const [to, setTo] = useState(toLocalInput(initialTo));
  const [range, setRange] = useState({ from: from, to: to });
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [thresholdError, setThresholdError] = useState("");
  const [savingThreshold, setSavingThreshold] = useState(false);

  const fridge = useAsync(() => api.refrigerator(id), [id]);
  const history = useAsync(
    () =>
      allowed
        ? api.measurementSummary(id, new Date(range.from).toISOString(), new Date(range.to).toISOString())
        : Promise.resolve(null),
    [id, range.from, range.to, allowed],
  );
  const incidents = useAsync(() => user?.role ? api.incidents("OPEN", id) : Promise.resolve(null), [id, user?.role]);
  const mayManage = user?.role === "CEO" || user?.role === "ADMIN";

  if (fridge.loading) return <p className="text-slate-600">Chargement…</p>;
  if (fridge.error) return <p className="rounded-lg bg-red-50 p-4 text-red-700">{fridge.error}</p>;
  if (!fridge.data) return null;

  const item = fridge.data;
  const threshold = item.threshold_policy;
  const buckets = history.data?.results ?? [];
  const bucketSeconds = history.data?.bucket_seconds ?? 1200;
  const formatNumber = (value: string | number) =>
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(Number(value));

  return (
    <section className="space-y-6">
      <div>
        <Link to="/" className="text-sm text-slate-500 underline">
          ← Tous les réfrigérateurs
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{item.name}</h1>
            <p className="text-slate-500">{item.location || "Sans emplacement"}</p>
          </div>
          <StatusBadge status={refrigeratorStatus(item)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Dernière mesure</p>
          <p className="mt-1 text-3xl font-bold">
            {item.latest_reading ? `${item.latest_reading.temperature} °C` : "Aucune mesure"}
          </p>
          <p className="text-sm text-slate-500">
            {item.latest_reading?.humidity != null ? `Humidité ${item.latest_reading.humidity} %` : "Humidité indisponible"} ·{" "}
            {formatAge(item.latest_reading?.measured_at ?? null)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Plage autorisée</p>
          <p className="mt-1 text-3xl font-bold">
            {threshold ? `${threshold.min_temperature}–${threshold.max_temperature} °C` : "Aucune plage définie"}
          </p>
          <p className="text-sm text-slate-500">
            {threshold ? `Depuis le ${formatDate(threshold.effective_from)}` : "Aucune politique"}
          </p>
          {mayManage && <button className="mt-2 min-h-10 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50" onClick={() => setEditingThreshold(!editingThreshold)}>Modifier la plage</button>}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Incidents ouverts</p>
          <p className="mt-1 text-3xl font-bold">{item.open_incident_count}</p>
          <p className="text-sm text-slate-500">{item.sensor_count ?? item.sensors.length} capteur(s)</p>
        </div>
      </div>

      {editingThreshold && mayManage && (
        <form className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setSavingThreshold(true);
          setThresholdError("");
          try {
            await api.setThreshold(id, Number(form.get("minimum")), Number(form.get("maximum")));
            setEditingThreshold(false);
            fridge.reload();
          } catch (error) {
            setThresholdError(error instanceof Error ? error.message : "Impossible d’enregistrer la plage.");
          } finally {
            setSavingThreshold(false);
          }
        }}>
          <label className="grid gap-1 text-sm font-medium">Température minimale (°C)<input required name="minimum" type="number" step="0.1" defaultValue={threshold?.min_temperature ?? "2"} className="min-h-10 rounded-md border border-slate-300 px-3" /></label>
          <label className="grid gap-1 text-sm font-medium">Température maximale (°C)<input required name="maximum" type="number" step="0.1" defaultValue={threshold?.max_temperature ?? "8"} className="min-h-10 rounded-md border border-slate-300 px-3" /></label>
          <button disabled={savingThreshold} className="min-h-10 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-60">{savingThreshold ? "Enregistrement…" : "Enregistrer"}</button>
          {thresholdError && <p role="alert" className="basis-full text-sm text-red-700">{thresholdError}</p>}
        </form>
      )}

      <section aria-labelledby="open-incidents-title" className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="open-incidents-title" className="text-lg font-semibold text-slate-950">
            {item.open_incident_count === 1 ? "Incident ouvert" : "Incidents ouverts"} <span className="text-slate-600">({item.open_incident_count})</span>
          </h2>
        </div>
        {incidents.loading ? (
          <p role="status" className="mt-3 text-sm text-slate-700">Chargement des incidents…</p>
        ) : incidents.error ? (
          <div className="mt-3 text-sm text-slate-800">
            <p role="alert">{incidents.error}</p>
            <button className="mt-2 min-h-11 rounded-lg border border-slate-400 bg-white px-4 font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" onClick={incidents.reload}>Réessayer</button>
          </div>
        ) : incidents.data?.results.length ? (
          <ul className="mt-3 space-y-3">
            {incidents.data.results.map((incident) => {
              const temperatureIncident = incident.kind === "TEMPERATURE_OUT_OF_RANGE";
              const measurement = incident.trigger_measurement;
              const min = incident.threshold_policy?.min_temperature;
              const max = incident.threshold_policy?.max_temperature;
              const outOfRange = temperatureIncident && measurement && min != null && max != null;
              return (
                <li key={incident.id}>
                  <article className="grid gap-4 rounded-lg border border-red-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)] sm:items-center sm:gap-6">
                    <div className="min-w-0">
                      <div className="flex items-start gap-3">
                        <span aria-hidden="true" className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-red-100 text-lg text-red-900">!</span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold leading-snug text-slate-950">
                              {temperatureIncident ? "Température hors plage" : "Aucun relevé depuis 40 min"}
                            </h3>
                            <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-900">Ouvert</span>
                          </div>
                          <p className="mt-1 text-sm text-slate-700">
                            {item.name}{item.location ? ` · ${item.location}` : ""}{temperatureIncident ? ` · Capteur ${incident.sensor.name}` : " · Tous les capteurs silencieux"}
                          </p>
                          <p className="mt-1 text-sm text-slate-700">
                            Ouvert {formatAge(incident.started_at)} · depuis le {formatDate(incident.started_at)}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={`/incidents/${incident.id}`}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      >
                        Voir l’incident
                      </Link>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4">
                      {measurement ? (
                        <>
                          <p className="text-sm font-semibold text-slate-800">Mesure déclencheuse</p>
                          <p className={`mt-2 text-base font-bold ${outOfRange ? "text-red-800" : "text-slate-950"}`}>
                            Température {formatNumber(measurement.temperature)} °C
                          </p>
                          {measurement.humidity != null && <p className="mt-1 text-sm text-slate-800">Humidité {formatNumber(measurement.humidity)} %</p>}
                          {outOfRange && <p className="mt-1 text-sm font-medium text-slate-700">Plage attendue : {formatNumber(min)}–{formatNumber(max)} °C</p>}
                          <p className="mt-2 text-sm text-slate-600">Mesurée le {formatDate(measurement.measured_at)}</p>
                        </>
                      ) : (
                        <p className="text-sm text-slate-700">Aucune mesure associée à cet incident.</p>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">Aucun incident ouvert.</p>
        )}
      </section>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Capteurs</h2>
        {item.sensors.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Aucun capteur.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {item.sensors.map((sensor) => (
              <li key={sensor.id} className="flex justify-between py-2 text-sm">
                <span>
                  {sensor.name} {sensor.is_active ? "" : "(inactif)"}
                </span>
                <span className="text-slate-500">
                  Dernière activité {formatAge(sensor.last_seen_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">Historique des mesures</h2>
            <p className="mt-0.5 text-sm text-slate-500">Température et humidité sur la période choisie</p>
          </div>
          {allowed && (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setRange({ from, to });
              }}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Du
                <input
                  name="from"
                  autoComplete="off"
                  type="datetime-local"
                  value={from}
                  max={to}
                  onChange={(event) => setFrom(event.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Au
                <input
                  name="to"
                  autoComplete="off"
                  type="datetime-local"
                  value={to}
                  min={from}
                  onChange={(event) => setTo(event.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700"
                />
              </label>
              <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                Afficher
              </button>
            </form>
          )}
          {canSeeHistory(user?.role) && <a className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50" href={`/api/v1/exports/measurements.csv?refrigerator=${encodeURIComponent(id)}&from=${encodeURIComponent(new Date(range.from).toISOString())}&to=${encodeURIComponent(new Date(range.to).toISOString())}`}>Exporter CSV</a>}
        </div>

        {history.loading ? (
          <p className="mt-4 text-sm text-slate-500">Chargement des mesures…</p>
        ) : history.error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{history.error}</p>
        ) : history.data?.count === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">Aucune mesure sur cette période.</p>
        ) : (
          <div className="mt-4 grid gap-5 2xl:grid-cols-2">
              <TemperatureChart
                buckets={buckets}
                metric="temperature"
                bucketSeconds={bucketSeconds}
                min={Number(threshold?.min_temperature ?? 2)}
                max={Number(threshold?.max_temperature ?? 8)}
              />
              <TemperatureChart buckets={buckets} metric="humidity" bucketSeconds={bucketSeconds} />
          </div>
        )}
      </div>
    </section>
  );
}
