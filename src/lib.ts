import type { IncidentKind, IncidentStatus, Refrigerator, Role } from "./types";

export type FridgeStatus = "INACTIF" | "ALERTE" | "OK";

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const integerFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const preciseDateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function minutesSince(iso: string, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function formatAge(iso: string | null, now = Date.now()) {
  if (!iso) return "jamais";
  const minutes = minutesSince(iso, now);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}

export function formatDate(iso: string | null) {
  if (!iso) return "Date inconnue";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return date.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function formatPreciseDateTime(iso: string | null) {
  if (!iso) return "Date inconnue";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return preciseDateTimeFormat.format(date);
}

export function formatNumber(value: string | number | null | undefined, maximumFractionDigits = 2) {
  if (value == null || value === "") return "—";
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return "—";
  return (maximumFractionDigits === 0 ? integerFormat : numberFormat).format(numeric);
}

export function formatTemperature(value: string | number | null | undefined) {
  if (value == null || value === "") return "Aucune mesure";
  return `${formatNumber(value)} °C`;
}

export function formatHumidity(value: string | number | null | undefined) {
  if (value == null || value === "") return "Humidité indisponible";
  return `Humidité ${formatNumber(value)} %`;
}

export function formatTemperatureRange(min: string | number | null | undefined, max: string | number | null | undefined) {
  if (min == null || max == null || min === "" || max === "") return "Plage non définie";
  return `Plage autorisée ${formatNumber(min)}–${formatNumber(max)} °C`;
}

// Display-only: incidents and escalation stay authoritative in the backend.
export function refrigeratorStatus(fridge: Refrigerator): FridgeStatus {
  if (!fridge.is_active) return "INACTIF";
  if ((fridge.open_incident_count ?? 0) > 0) return "ALERTE";
  return "OK";
}

// Display-only freshness cue (no backend silence incident in scope).
export function isReadingStale(measuredAt: string | null | undefined, now = Date.now()) {
  if (!measuredAt) return true;
  return minutesSince(measuredAt, now) >= 40;
}

export function canSeeHistory(role: Role | null | undefined) {
  return role === "TECH" || role === "MANAGER" || role === "CEO";
}

export function roleLabel(role: Role) {
  return { ADMIN: "Administrateur", TECH: "Technicien", MANAGER: "Responsable", CEO: "Direction" }[role];
}

export function incidentStatusLabel(status: IncidentStatus) {
  return status === "OPEN" ? "En cours" : "Résolu";
}

export function incidentKindLabel(kind: IncidentKind) {
  if (kind === "TEMPERATURE_OUT_OF_RANGE") return "Température hors plage";
  return kind;
}

export function incidentCountLabel(count: number) {
  return `${count} incident${count > 1 ? "s" : ""}`;
}
