import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth-context";
import { formatAge, formatDate, formatHumidity, formatNumber, formatTemperature, incidentKindLabel, roleLabel } from "../lib";
import type {
  Acknowledgement,
  Comment,
  IncidentStatus,
  NotificationEvent,
  Reading,
  Role,
  TimelineEvent,
} from "../types";
import { useAsync } from "../useAsync";

const levels: { level: number; role: Role; activeAfterHours: number }[] = [
  { level: 1, role: "TECH", activeAfterHours: 0 },
  { level: 2, role: "MANAGER", activeAfterHours: 1 },
  { level: 3, role: "CEO", activeAfterHours: 2 },
];

function measurementText(value: Pick<Reading, "temperature" | "humidity"> | null | undefined) {
  if (!value) return "Aucune mesure";
  return `${formatTemperature(value.temperature)}${value.humidity == null ? "" : ` · ${formatHumidity(value.humidity)}`}`;
}

function deliveryLabel(notification: NotificationEvent) {
  if (notification.delivery_status === "FAILED") return "Échec d’envoi";
  if (notification.delivery_status === "CANCELLED") return "Alerte annulée";
  if (notification.delivery_status === "SCHEDULED") return "Alerte planifiée";
  return "Alerte envoyée";
}

function notificationState(notification: NotificationEvent | undefined, eligible: boolean, incidentResolved: boolean) {
  if (!notification) {
    if (incidentResolved) return "Incident résolu avant l’escalade";
    return eligible ? "Éligible · alerte à venir" : "Pas encore active";
  }
  if (notification.delivery_status === "FAILED") return "Échec d’envoi";
  if (notification.acknowledgement_status === "ACKNOWLEDGED") return "Alerte acquittée";
  if (notification.acknowledgement_status === "MISSED") return "Acquittement manqué";
  if (incidentResolved && ["PENDING", "CANCELLED", "NOT_SENT"].includes(notification.acknowledgement_status)) {
    return "Non acquittée · incident résolu";
  }
  if (notification.delivery_status === "CANCELLED") return "Alerte annulée";
  if (notification.acknowledgement_status === "PENDING") return "En attente d’acquittement";
  if (notification.acknowledgement_status === "NOT_SENT") return "Notification planifiée";
  return "État inconnu";
}

function ActionPanel({
  notification,
  onDone,
}: {
  notification: NotificationEvent;
  onDone: () => void;
}) {
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState<"ack" | "comment" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const acknowledgedByMe = notification.acknowledgements.some((item) => item.user.id === user?.id);
  const canAcknowledge =
    notification.acknowledgement_status === "PENDING" &&
    !acknowledgedByMe &&
    notification.delivery_status !== "CANCELLED" &&
    notification.delivery_status !== "FAILED";

  async function run(kind: "ack" | "comment", action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    setSuccess(null);
    try {
      await action();
      setSuccess(kind === "ack" ? "Alerte acquittée. Vous pouvez maintenant écrire à l’équipe." : "Message envoyé à l’équipe.");
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="incident-composer">
      <div className="incident-composer-context">
        <div className="incident-composer-status">
          <span className={`incident-composer-check ${acknowledgedByMe ? "is-complete" : ""}`} aria-hidden="true">{acknowledgedByMe ? "✓" : "1"}</span>
          <div>
            <p className="incident-composer-title">{acknowledgedByMe ? "Vous avez pris en charge l’alerte" : "Confirmez votre prise en charge"}</p>
            <p className="incident-composer-hint">{roleLabel(notification.recipient.role)} · Niveau {notification.escalation_level} · l’escalade continue jusqu’à la résolution.</p>
          </div>
        </div>
        <button
          type="button"
          disabled={!canAcknowledge || busy !== null}
          onClick={() => run("ack", () => api.acknowledge(notification.id))}
          className={`ack-button ${acknowledgedByMe ? "ack-button-complete" : ""}`}
        >
          {busy === "ack" ? "Confirmation…" : acknowledgedByMe ? "Prise en charge confirmée" : "Acquitter l’alerte"}
        </button>
      </div>
      <form
        className="incident-message-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!acknowledgedByMe || !body.trim() || busy) return;
          run("comment", async () => {
            await api.comment(notification.id, body.trim());
            setBody("");
          });
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">Votre commentaire</span>
          <textarea
            id="incident-comment"
            name="comment"
            autoComplete="off"
            rows={1}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            disabled={!acknowledgedByMe || busy !== null}
            placeholder={acknowledgedByMe ? "Écrire un message à l’équipe…" : "Acquittez l’alerte pour activer les messages"}
            className="incident-message-input"
          />
        </label>
        <button
          type="submit"
          disabled={!acknowledgedByMe || busy !== null || !body.trim()}
          className="incident-send-button"
          aria-label="Envoyer le message"
        >
          {busy === "comment" ? "Envoi…" : <><span>Envoyer</span><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m17 3-5.2 14-2.9-6.1L3 8l14-5Z"/><path d="m8.9 10.9 4-4"/></svg></>}
        </button>
      </form>
      {error && <p role="alert" className="composer-feedback composer-error">{error}</p>}
      {success && <p role="status" className="composer-feedback composer-success">{success}</p>}
    </div>
  );
}

function EventRow({ event, userId }: { event: TimelineEvent; userId: number }) {
  if (event.type === "notification") {
    const notification = event.data as unknown as NotificationEvent;
    const name = notification.recipient.full_name || roleLabel(notification.recipient.role);
    const status = deliveryLabel(notification);
    return (
      <div className="flex items-center gap-3 py-1 text-sm text-slate-600">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-center">
          Niveau {notification.escalation_level} · {status} pour {name}
          <span className="text-slate-400"> · </span>
          <time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time>
        </span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    );
  }
  if (event.type === "acknowledged") {
    const item = event.data as unknown as Acknowledgement;
    const isMine = item.user.id === userId;
    return (
      <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
        <div className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${isMine ? "bg-teal-100 text-teal-950" : "bg-slate-100 text-slate-800"}`}>
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white/70 font-bold" aria-hidden="true">✓</span>
          <p>
            <span className="font-semibold">{isMine ? "Vous avez acquitté cette alerte" : `${item.user.full_name || roleLabel(item.user.role)} a acquitté une alerte`}</span>
            <span className="ml-1 text-slate-600"><time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time></span>
          </p>
        </div>
      </div>
    );
  }
  if (event.type === "commented") {
    const item = event.data as unknown as Comment;
    const name = item.author.full_name || roleLabel(item.author.role);
    const isMine = item.author.id === userId;
    const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("");
    return (
      <div className={isMine ? "flex items-end justify-end gap-2" : "flex items-end justify-start gap-2"}>
        {!isMine && (
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700" aria-hidden="true">
            {initials}
          </span>
        )}
        <div className={isMine ? "max-w-[85%] min-w-0 rounded-2xl bg-teal-700 px-3 py-2 text-white" : "max-w-[85%] min-w-0 rounded-2xl bg-slate-100 px-3 py-2 text-slate-800"}>
          <p className={isMine ? "text-xs font-semibold text-teal-50" : "text-xs font-semibold text-slate-700"}>
            {isMine ? "Vous" : name}
            <span className={isMine ? "ml-1 font-normal text-teal-100" : "ml-1 font-normal text-slate-500"}>
              <time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time>
            </span>
          </p>
          <p className="mt-1 break-words whitespace-pre-wrap text-sm leading-relaxed">{item.body}</p>
        </div>
      </div>
    );
  }
  if (event.type === "missed") {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Acquittement manqué <span className="text-amber-800">· <time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time></span>
      </p>
    );
  }
  if (event.type === "resolved") {
    const resolution = event.data.resolution_measurement as Reading | null;
    return (
      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
        Incident résolu · mesure {measurementText(resolution)}
        <span className="ml-1 font-normal text-emerald-800"><time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time></span>
      </p>
    );
  }
  if (event.type === "opened") {
    return (
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        Incident ouvert <span className="text-slate-500">· <time dateTime={event.occurred_at}>{formatDate(event.occurred_at)}</time></span>
      </p>
    );
  }
  return null;
}

export function IncidentDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.timeline(id), [id], { pollMs: 5000 });
  const refrigeratorId = data?.incident.refrigerator.id ?? "";
  const refrigeratorResult = useAsync(
    () => (refrigeratorId ? api.refrigerator(refrigeratorId) : Promise.resolve(null)),
    [refrigeratorId],
    { pollMs: 5000 },
  );
  const conversationRef = useRef<HTMLOListElement>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (!document.hidden) setNow(Date.now());
    };
    const interval = window.setInterval(refreshWhenVisible, 5000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);
  useEffect(() => {
    const conversation = conversationRef.current;
    if (!conversation) return;
    const distanceFromBottom = conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight;
    if (distanceFromBottom < 120) conversation.scrollTop = conversation.scrollHeight;
  }, [data?.events.length]);

  if (loading && !data) return <p className="text-sm text-slate-600">Chargement de l’incident…</p>;
  if (error && !data) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>;
  if (!data || !user) return null;

  const incident = data.incident;
  const notifications: NotificationEvent[] = [];
  const activity: TimelineEvent[] = [];
  for (const event of data.events) {
    if (event.type === "notification") {
      notifications.push(event.data as unknown as NotificationEvent);
      activity.push(event);
    } else if (["opened", "acknowledged", "commented", "missed", "resolved"].includes(event.type)) {
      activity.push(event);
    }
  }

  const operatorStates = levels.map((item) => {
    const levelNotifications = notifications.filter((notification) => notification.escalation_level === item.level);
    const latest = levelNotifications.at(-1);
    const eligible = now >= new Date(incident.started_at).getTime() + item.activeAfterHours * 60 * 60 * 1000;
    const missedCount = levelNotifications.filter((notification) => notification.acknowledgement_status === "MISSED").length;
    const base = notificationState(latest, eligible, incident.status === "RESOLVED");
    const state = missedCount > 0 && latest?.acknowledgement_status === "PENDING"
      ? `${base} · ${missedCount} rappel${missedCount > 1 ? "s" : ""} manqué${missedCount > 1 ? "s" : ""}`
      : base;
    return { ...item, latest, eligible, state };
  });

  const myNotification = notifications.findLast(
    (notification) =>
      notification.recipient.id === user.id &&
      ["PENDING", "ACKNOWLEDGED"].includes(notification.acknowledgement_status) &&
      notification.delivery_status !== "CANCELLED" &&
      notification.delivery_status !== "FAILED",
  );
  const currentReading = refrigeratorResult.data?.latest_reading;
  const trigger = incident.trigger_measurement;
  const threshold = incident.threshold_policy;
  const status: IncidentStatus = incident.status;

  return (
    <section className="mx-auto max-w-6xl space-y-4 pb-6 lg:flex lg:min-h-[calc(100dvh-8rem)] lg:flex-col lg:gap-4 lg:space-y-0">
      {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Actualisation impossible : {error}</p>}
      <header className="incident-detail-heading">
        <Link to="/incidents" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          ← Tous les incidents
        </Link>
        <div className="page-heading mt-2">
          <div>
            <p className="page-eyebrow">Détail de l’incident</p>
            <h1 className="page-title">{incidentKindLabel(incident.kind)}</h1>
            <p className="page-description">{incident.refrigerator.name} · Ouvert {formatAge(incident.started_at)}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="print-report-button" onClick={() => window.print()}>Imprimer le rapport</button>
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${status === "OPEN" ? "border-red-200 bg-red-100 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
              {status === "OPEN" ? "En cours" : "Résolu"}
            </span>
          </div>
        </div>
      </header>

      <div className="incident-print-heading">
        <p>Cold Chain · Rapport d’incident</p>
        <h2>{incidentKindLabel(incident.kind)} — {incident.refrigerator.name}</h2>
        <span>Référence {incident.id} · Généré le {new Date().toLocaleString("fr-FR")}</span>
      </div>

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <div className="space-y-4 lg:min-h-0">
          <section aria-label="Résumé de l’incident" className="incident-summary grid overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-3 lg:grid-cols-1">
            <div className="p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">Dernière température</p>
              <p className="mt-2 text-xl font-bold tabular-nums text-slate-950">{currentReading ? formatTemperature(currentReading.temperature) : "Aucune mesure"}</p>
              <p className="mt-1 text-xs text-slate-600">{currentReading ? `Mesurée ${formatDate(currentReading.measured_at)}` : refrigeratorResult.loading ? "Chargement…" : refrigeratorResult.error ? "Indisponible" : "Aucune mesure disponible"}</p>
            </div>
            <div className="border-t border-slate-200 p-4 sm:border-l sm:border-t-0 lg:border-l-0 lg:border-t">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">{status === "OPEN" ? "Incident ouvert" : "Incident résolu"}</p>
              <p className="mt-2 text-base font-bold text-slate-950">
                {status === "OPEN" ? `Ouvert ${formatAge(incident.started_at)}` : `Résolu ${formatAge(incident.resolved_at)}`}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {status === "OPEN" ? `Début : ${formatDate(incident.started_at)}` : `Le ${formatDate(incident.resolved_at)}`}
              </p>
            </div>
            <div className="border-t border-slate-200 p-4 sm:border-l sm:border-t-0 lg:border-l-0 lg:border-t">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">Mesure déclencheuse</p>
              <p className="mt-2 text-xl font-bold tabular-nums text-slate-950">{measurementText(trigger)}</p>
              <p className="mt-1 text-xs text-slate-600">
                {threshold ? `Plage autorisée ${formatNumber(threshold.min_temperature)}–${formatNumber(threshold.max_temperature)} °C` : "Seuil non disponible"}
              </p>
              {incident.minimum_temperature != null && incident.maximum_temperature != null && (
                <div className="incident-extremes">
                  <p className="incident-extremes-label">Extrêmes observés</p>
                  <div className="incident-extremes-values">
                    <div><span>Minimum</span><strong>{formatNumber(incident.minimum_temperature)} °C</strong></div>
                    <div><span>Maximum</span><strong>{formatNumber(incident.maximum_temperature)} °C</strong></div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="escalation-heading" className="incident-followup rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 id="escalation-heading" className="text-base font-semibold text-slate-950">Suivi des opérateurs</h2>
              <p className="mt-1 text-xs text-slate-600">Technicien immédiat · Responsable après 1 h · Direction après 2 h</p>
            </div>
            <div className="divide-y divide-slate-200">
              {operatorStates.map((item) => (
                <div key={item.level} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3">
                  <p className="text-sm font-medium text-slate-900">{roleLabel(item.role)}</p>
                  <p className={`text-xs ${incident.status === "OPEN" && item.latest?.acknowledgement_status === "PENDING" ? "font-semibold text-amber-800" : item.latest?.acknowledgement_status === "MISSED" || item.latest?.delivery_status === "FAILED" ? "font-semibold text-red-800" : "text-slate-600"}`}>
                    {item.state}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section aria-labelledby="conversation-heading" className="conversation-panel">
          <div className="conversation-header">
            <div>
              <h2 id="conversation-heading" className="text-sm font-semibold text-slate-950">Activité de l’incident</h2>
              <p className="mt-1 text-xs text-slate-600">Échanges et suivi des notifications</p>
            </div>
            <span className="conversation-live"><span aria-hidden="true" />Actualisation en direct</span>
          </div>
          {activity.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center p-5 text-sm text-slate-600">Aucune activité pour le moment.</div>
          ) : (
            <ol ref={conversationRef} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Activité de l’incident" className="conversation-feed">
              {activity.map((event, index) => (
                <li key={`${event.type}-${event.occurred_at}-${index}`}>
                  <EventRow event={event} userId={user.id} />
                </li>
              ))}
            </ol>
          )}
          <div className="conversation-footer">
            {myNotification && status === "OPEN" ? (
              <ActionPanel key={myNotification.id} notification={myNotification} onDone={reload} />
            ) : (
              <p className="conversation-readonly">
                {status === "RESOLVED" ? "Cet incident est résolu. Le fil de discussion reste consultable." : "Aucune notification ne vous est attribuée pour le moment."}
              </p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
