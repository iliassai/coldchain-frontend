import { Link } from "react-router-dom";
import { api } from "../api";
import { StatusBadge } from "../components/StatusBadge";
import {
  formatAge,
  formatHumidity,
  formatTemperature,
  formatTemperatureRange,
  incidentCountLabel,
  isReadingStale,
  refrigeratorStatus,
} from "../lib";
import type { Refrigerator } from "../types";
import { useAsync } from "../useAsync";

function sortRefrigerators(items: Refrigerator[]) {
  const rank = (fridge: Refrigerator) => {
    const status = refrigeratorStatus(fridge);
    const stale = isReadingStale(fridge.latest_reading?.measured_at ?? null);
    if (status === "ALERTE") return 0;
    if (status !== "INACTIF" && stale) return 1;
    if (status === "OK") return 2;
    return 3;
  };
  return [...items].sort((a, b) => {
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, "fr");
  });
}

export function Overview() {
  const { data, error, loading, refreshing, reload } = useAsync(() => api.refrigerators(), [], { pollMs: 5000 });

  if (loading) {
    return (
      <section aria-busy="true">
        <div className="page-heading"><div><p className="page-eyebrow">Surveillance</p><h1 className="page-title">Vue d’ensemble</h1><p className="page-description">Chargement des équipements…</p></div></div>
        <div className="fridge-grid">
          {[0, 1, 2].map((index) => (
            <div key={index} className="fridge-skeleton" />
          ))}
        </div>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section>
        <div className="page-heading"><div><p className="page-eyebrow">Surveillance</p><h1 className="page-title">Vue d’ensemble</h1></div></div>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
          <p className="font-medium">Impossible de charger les réfrigérateurs.</p>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            className="mt-3 inline-flex min-h-11 items-center rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            onClick={reload}
          >
            Réessayer
          </button>
        </div>
      </section>
    );
  }

  if (!data || data.count === 0) {
    return (
      <section>
        <div className="page-heading">
          <div>
            <p className="page-eyebrow">Surveillance</p><h1 className="page-title">Vue d’ensemble</h1>
            <p className="page-description">Aucun équipement n’est disponible pour le moment.</p>
          </div>
          <button type="button" className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" onClick={reload}>
            Actualiser
          </button>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-700">
          <p className="font-medium text-slate-900">Aucun réfrigérateur configuré.</p>
          <p className="mt-2 text-sm text-slate-600">La configuration des équipements se fait dans l’administration Django.</p>
          <a className="mt-4 inline-flex min-h-11 items-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" href="/admin/">
            Ouvrir l’administration
          </a>
        </div>
      </section>
    );
  }

  const items = sortRefrigerators(data.results);
  const alertCount = items.filter((fridge) => refrigeratorStatus(fridge) === "ALERTE").length;
  const activeCount = items.filter((fridge) => fridge.is_active).length;
  const staleCount = items.filter((fridge) => fridge.is_active && isReadingStale(fridge.latest_reading?.measured_at ?? null)).length;

  return (
    <section>
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Actualisation impossible : {error}
        </p>
      )}
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">Surveillance</p>
          <h1 className="page-title">Vue d’ensemble</h1>
          <p className="page-description">
            {alertCount > 0
              ? `${alertCount} réfrigérateur${alertCount > 1 ? "s" : ""} en alerte à traiter en priorité.`
              : "État des équipements et dernières mesures."}
          </p>
        </div>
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
      <div className="overview-stats" aria-label="Résumé des équipements">
        <article className="overview-stat"><span className="overview-stat-label">Équipements actifs</span><strong>{activeCount}</strong><span className="overview-stat-note">sur {items.length} au total</span></article>
        <article className={`overview-stat ${alertCount ? "overview-stat-danger" : ""}`}><span className="overview-stat-label">Alertes ouvertes</span><strong>{alertCount}</strong><span className="overview-stat-note">{alertCount ? "À traiter" : "Aucune action requise"}</span></article>
        <article className={`overview-stat ${staleCount ? "overview-stat-warning" : ""}`}><span className="overview-stat-label">Mesures à vérifier</span><strong>{staleCount}</strong><span className="overview-stat-note">Absentes ou âgées de 40 min+</span></article>
      </div>
      <div className="section-heading"><div><h2>Équipements</h2><p>La température et l’état les plus récents pour chaque réfrigérateur.</p></div><span className="live-note"><span aria-hidden="true" />Actualisé automatiquement</span></div>
      <div className="fridge-grid">
        {items.map((fridge) => {
          const status = refrigeratorStatus(fridge);
          const stale = status !== "INACTIF" && isReadingStale(fridge.latest_reading?.measured_at ?? null);
          const alert = status === "ALERTE";
          return (
            <Link
              key={fridge.id}
              to={`/refrigerators/${fridge.id}`}
              className={`fridge-card ${alert ? "fridge-card-alert" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold text-slate-950">{fridge.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">{fridge.location || "Sans emplacement"}</p>
                </div>
                <StatusBadge status={status} />
              </div>
              <p className={`fridge-temperature ${alert ? "fridge-temperature-alert" : ""}`}>
                {fridge.latest_reading ? formatTemperature(fridge.latest_reading.temperature) : "Aucune mesure"}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {formatHumidity(fridge.latest_reading?.humidity ?? null)}
                <span className="text-slate-400"> · </span>
                <span className={stale ? "font-medium text-amber-800" : "text-slate-600"}>
                  {stale ? `Mesure ancienne · ${formatAge(fridge.latest_reading?.measured_at ?? null)}` : formatAge(fridge.latest_reading?.measured_at ?? null)}
                </span>
              </p>
              <div className="fridge-card-footer">
                <span>
                  {formatTemperatureRange(
                    fridge.threshold_policy?.min_temperature,
                    fridge.threshold_policy?.max_temperature,
                  )}
                </span>
                <span className={alert ? "font-semibold text-red-800" : ""}>{incidentCountLabel(fridge.open_incident_count)}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
