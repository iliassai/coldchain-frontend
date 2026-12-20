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

function notificationState(notification: NotificationEvent | undefined, eligible: boolean) {
  if (!notification) return eligible ? "Éligible · alerte à venir" : "Pas encore active";
  if (notification.delivery_status === "FAILED") return "Échec d’envoi";
  if (notification.delivery_status === "CANCELLED") return "Alerte annulée";
  if (notification.acknowledgement_status === "ACKNOWLEDGED") return "Alerte acquittée";
  if (notification.acknowledgement_status === "MISSED") return "Acquittement manqué";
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
  const acknowledgedByMe = notification.acknowledgements.some((item) => item.user.id === user?.id);
  const canAcknowledge =
    notification.acknowledgement_status === "PENDING" &&
    !acknowledgedByMe &&
    notification.delivery_status !== "CANCELLED" &&
    notification.delivery_status !== "FAILED";

  async function run(kind: "ack" | "comment", action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Action impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Votre prise en charge · {roleLabel(notification.recipient.role)} (niveau {notification.escalation_level})</p>
          <p className="mt-1 text-xs text-slate-600">
            {acknowledgedByMe
              ? "Vous avez acquitté cette alerte."
              : "Acquittez l’alerte pour confirmer la prise en charge."}
          </p>
        </div>
        <button
          type="button"
          disabled={!canAcknowledge || busy !== null}
          onClick={() => run("ack", () => api.acknowledge(notification.id))}
          className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 ${
            acknowledgedByMe
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {busy === "ack" ? "Acquittement…" : acknowledgedByMe ? "Alerte acquittée" : "Acquitter l’alerte"}
        </button>
      </div>
      <p className="text-xs text-slate-600">
        L’acquittement confirme votre prise en charge. Les rappels et l’escalade continuent jusqu’à la résolution de l’incident.
      </p>
      <form
        className="flex flex-col gap-2 sm:flex-row"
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
          <input
            id="incident-comment"
            name="comment"
            autoComplete="off"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            disabled={!acknowledgedByMe || busy !== null}
            placeholder={acknowledgedByMe ? "Écrire un message à l’équipe…" : "Acquittez l’alerte pour écrire un message"}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100 disabled:text-slate-500"
          />
        </label>
        <button
          type="submit"
          disabled={!acknowledgedByMe || busy !== null || !body.trim()}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "comment" ? "Envoi…" : "Envoyer"}
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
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
    const base = notificationState(latest, eligible);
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
      <header>
        <Link to="/incidents" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
          ← Tous les incidents
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{incidentKindLabel(incident.kind)}</h1>
            <p className="mt-1 text-sm text-slate-600">{incident.refrigerator.name}</p>
          </div>
          <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${status === "OPEN" ? "border-red-200 bg-red-100 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {status === "OPEN" ? "En cours" : "Résolu"}
          </span>
        </div>
      </header>

      {myNotification && status === "OPEN" && (
        <section aria-label="Action requise" className="rounded-xl border border-slate-300 bg-white p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">Action requise</p>
          <ActionPanel key={myNotification.id} notification={myNotification} onDone={reload} />
        </section>
      )}

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <div className="space-y-4 lg:min-h-0">
          <section aria-label="Résumé de l’incident" className="grid overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-3 lg:grid-cols-1">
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
                <p className="mt-2 text-xs font-medium text-slate-700">
                  Extrêmes observés : min. {formatNumber(incident.minimum_temperature)} °C · max. {formatNumber(incident.maximum_temperature)} °C
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="escalation-heading" className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 id="escalation-heading" className="text-base font-semibold text-slate-950">Suivi des opérateurs</h2>
              <p className="mt-1 text-xs text-slate-600">Technicien immédiat · Responsable après 1 h · Direction après 2 h</p>
            </div>
            <div className="divide-y divide-slate-200">
              {operatorStates.map((item) => (
                <div key={item.level} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3">
                  <p className="text-sm font-medium text-slate-900">{roleLabel(item.role)}</p>
                  <p className={`text-xs ${item.latest?.acknowledgement_status === "PENDING" ? "font-semibold text-amber-800" : item.latest?.acknowledgement_status === "MISSED" || item.latest?.delivery_status === "FAILED" ? "font-semibold text-red-800" : "text-slate-600"}`}>
                    {item.state}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section aria-labelledby="conversation-heading" className="flex min-h-[28rem] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 id="conversation-heading" className="text-sm font-semibold text-slate-950">Journal de l’incident</h2>
            <p className="mt-1 text-xs text-slate-600">Notifications, acquittements et commentaires de l’équipe.</p>
          </div>
          {activity.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center p-5 text-sm text-slate-600">Aucune activité pour le moment.</div>
          ) : (
            <ol ref={conversationRef} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Activité de l’incident" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
              {activity.map((event, index) => (
                <li key={`${event.type}-${event.occurred_at}-${index}`}>
                  <EventRow event={event} userId={user.id} />
                </li>
              ))}
            </ol>
          )}
          <div className="border-t border-slate-200 bg-slate-50/80 p-4">
            {myNotification && status === "OPEN" ? (
              <p className="text-sm text-slate-600">Utilisez le panneau « Action requise » en haut de la page pour acquitter ou commenter.</p>
            ) : (
              <p className="text-sm text-slate-600">
                {status === "RESOLVED" ? "Incident résolu · journal en lecture seule." : "Aucune action ne vous est attribuée pour le moment."}
              </p>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
