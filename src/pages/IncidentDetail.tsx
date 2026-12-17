import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { formatAge, formatDate, roleLabel } from "../lib";
import type {
  Acknowledgement,
  Comment,
  IncidentKind,
  NotificationEvent,
  Reading,
  Role,
  TimelineEvent,
} from "../types";
import { useAsync } from "../useAsync";

const kindLabel: Record<IncidentKind, string> = {
  TEMPERATURE_OUT_OF_RANGE: "Température hors plage",
  SENSOR_SILENT: "Aucun relevé depuis 40 min",
};

const levels: { level: number; role: Role; activeAfterHours: number }[] = [
  { level: 1, role: "TECH", activeAfterHours: 0 },
  { level: 2, role: "MANAGER", activeAfterHours: 1 },
  { level: 3, role: "CEO", activeAfterHours: 2 },
];

function reading(value: Pick<Reading, "temperature" | "humidity"> | null | undefined) {
  return value ? `${value.temperature} °C${value.humidity == null ? "" : ` · ${value.humidity} %`}` : "Aucune mesure";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const acknowledgedByMe = notification.acknowledgements.some((item) => item.user.id === user?.id);
  const canAcknowledge = notification.acknowledgement_status === "PENDING" && !acknowledgedByMe;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">Votre prise en charge · N{notification.escalation_level}</p>
          <p className="text-xs text-slate-500">{notification.channel === "SIMULATION" ? "Simulation locale · aucun Telegram envoyé" : formatDate(notification.scheduled_for)}</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            checked={acknowledgedByMe}
            disabled={!canAcknowledge || busy}
            onChange={(event) => event.target.checked && run(() => api.acknowledge(notification.id))}
            className="size-4 accent-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed"
          />
          {acknowledgedByMe ? "Alerte acquittée" : "Acquitter"}
        </label>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!acknowledgedByMe || !body.trim()) return;
          run(async () => {
            await api.comment(notification.id, body.trim());
            setBody("");
          });
        }}
      >
        <label className="sr-only" htmlFor="incident-comment">Votre commentaire</label>
        <input
          id="incident-comment"
          name="comment"
          autoComplete="off"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          disabled={!acknowledgedByMe || busy}
          placeholder={acknowledgedByMe ? "Écrire à l’équipe…" : "Acquittez l’alerte pour écrire"}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100"
        />
        <button
          disabled={!acknowledgedByMe || busy || !body.trim()}
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Envoyer
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Activity({ event, userId, occurredAt }: { event: TimelineEvent; userId: number; occurredAt: string }) {
  if (event.type === "notification") {
    const notification = event.data as unknown as NotificationEvent;
    const name = notification.recipient.full_name || roleLabel(notification.recipient.role);
    const delivery = notification.delivery_status === "FAILED"
      ? `Échec d’envoi vers ${name}`
      : notification.delivery_status === "CANCELLED"
        ? `Alerte annulée pour ${name}`
        : notification.delivery_status === "SCHEDULED"
          ? `Alerte planifiée pour ${name}`
          : `Alerte adressée à ${name}`;
    return (
      <div className="flex items-center gap-3 py-1 text-sm text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-center">
          {notification.channel === "SIMULATION" ? "Simulation · " : ""}
          Niveau {notification.escalation_level} activé · {delivery}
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
        <div className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs ${isMine ? "bg-teal-100 text-teal-950" : "bg-slate-100 text-slate-700"}`}>
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/70 font-bold" aria-hidden="true">✓</span>
          <p><span className="font-semibold">{isMine ? "Vous avez" : `${item.user.full_name || roleLabel(item.user.role)} a`}</span> acquitté une alerte <time className="ml-1 opacity-70">{formatDate(occurredAt)}</time></p>
        </div>
      </div>
    );
  }
  if (event.type === "commented") {
    const item = event.data as unknown as Comment;
    const name = item.author.full_name || roleLabel(item.author.role);
    const isMine = item.author.id === userId;
    return (
      <div className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"}`}>
        {!isMine && (
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700" aria-hidden="true">
            {name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}
          </span>
        )}
        <div className={`max-w-[85%] min-w-0 rounded-2xl px-3 py-2 ${isMine ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-800"}`}>
          <p className={`text-xs font-semibold ${isMine ? "text-teal-100" : "text-slate-600"}`}>{isMine ? "Vous" : name} <time className="ml-1 font-normal opacity-75">· {formatDate(occurredAt)}</time></p>
          <p className="mt-1 break-words whitespace-pre-wrap text-sm leading-relaxed">{item.body}</p>
        </div>
      </div>
    );
  }
  if (event.type === "missed") {
    return <p className="text-sm text-amber-800">Une alerte est restée sans acquittement dans le délai prévu.</p>;
  }
  if (event.type === "resolved") {
    const resolution = event.data.resolution_measurement as Reading | null;
    return <p className="text-sm font-medium text-emerald-800">Incident résolu · mesure {reading(resolution)}</p>;
  }
  return null;
}

export function IncidentDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.timeline(id), [id]);
  const refrigeratorId = data?.incident.refrigerator.id ?? "";
  const refrigeratorResult = useAsync(
    () => refrigeratorId ? api.refrigerator(refrigeratorId) : Promise.resolve(null),
    [refrigeratorId],
  );
  const conversationRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (!document.hidden) reload();
    };
    const interval = window.setInterval(refreshWhenVisible, 5000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [reload]);
  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [data?.events.length]);

  if (loading && !data) return <p className="text-slate-600">Chargement de l’incident…</p>;
  if (error && !data) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data || !user) return null;

  const incident = data.incident;
  const notifications: NotificationEvent[] = [];
  const activity: TimelineEvent[] = [];
  const shownLevels = new Set<number>();
  for (const event of data.events) {
    if (event.type === "notification") {
      const notification = event.data as unknown as NotificationEvent;
      notifications.push(notification);
      if (!shownLevels.has(notification.escalation_level)) {
        shownLevels.add(notification.escalation_level);
        activity.push(event);
      }
    } else if (["acknowledged", "commented", "missed", "resolved"].includes(event.type)) {
      activity.push(event);
    }
  }

  const now = Date.now();
  const operatorStates = levels.map((item) => {
    const operatorNotifications = notifications.filter((notification) => notification.escalation_level === item.level);
    const latest = operatorNotifications.at(-1);
    const eligible = now >= new Date(incident.started_at).getTime() + item.activeAfterHours * 60 * 60 * 1000;
    const state = incident.status === "RESOLVED"
      ? "Incident résolu"
      : !eligible
        ? `Activé à +${item.activeAfterHours} h`
        : !latest
          ? "Éligible · alerte à venir"
          : latest.delivery_status === "FAILED"
            ? "Échec d’envoi"
            : latest.acknowledgement_status === "PENDING"
              ? "En attente d’acquittement"
              : latest.acknowledgement_status === "MISSED"
                ? "Acquittement manqué"
                : latest.acknowledgement_status === "ACKNOWLEDGED"
                  ? "Alerte acquittée"
                  : latest.acknowledgement_status === "NOT_SENT"
                    ? "Notification planifiée"
                    : latest.acknowledgement_status === "CANCELLED"
                      ? "Alerte annulée"
                      : latest.acknowledgement_status;
    return { ...item, latest, eligible, state };
  });

  const myNotification = notifications.findLast((notification) =>
    notification.recipient.id === user.id &&
    ["PENDING", "ACKNOWLEDGED"].includes(notification.acknowledgement_status),
  );
  const currentReading = refrigeratorResult.data?.latest_reading;
  const trigger = incident.trigger_measurement;
  const threshold = incident.threshold_policy;

  return (
    <section className="mx-auto max-w-6xl space-y-4 pb-6 lg:flex lg:h-[calc(100dvh-8rem)] lg:flex-col lg:space-y-0 lg:gap-4 lg:overflow-hidden">
      {error && <p role="alert" className="flex-none rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Actualisation impossible : {error}</p>}
      <header>
        <Link to="/incidents" className="text-sm font-medium text-slate-500 hover:text-slate-900 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">← Tous les incidents</Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{incident.refrigerator.name}</p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{kindLabel[incident.kind]}</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {incident.kind === "SENSOR_SILENT" ? "Tous les capteurs du réfrigérateur sont silencieux" : `Capteur ${incident.sensor.name}`}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${incident.status === "OPEN" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>
            {incident.status === "OPEN" ? "En cours" : "Résolu"}
          </span>
        </div>
      </header>

      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
      <div className="space-y-4 lg:min-h-0 lg:pr-1">
      <section aria-label="Résumé de l’incident" className="grid overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-3 lg:grid-cols-1">
        <div className="p-3 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Dernière température</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-950">{currentReading ? `${currentReading.temperature} °C` : "Aucune mesure"}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{currentReading ? `Mesurée ${formatDate(currentReading.measured_at)}` : refrigeratorResult.loading ? "Chargement…" : "Aucune mesure"}</p>
        </div>
        <div className="border-t border-slate-200 p-3 sm:border-l sm:border-t-0 sm:p-4 lg:border-l-0 lg:border-t">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Incident ouvert</p>
          <p className="mt-1 text-base font-bold text-slate-950">Ouvert {formatAge(incident.started_at)}</p>
          <p className="mt-0.5 text-xs text-slate-500">Début : {formatDate(incident.started_at)}</p>
        </div>
        <div className="border-t border-slate-200 p-3 sm:border-l sm:border-t-0 sm:p-4 lg:border-l-0 lg:border-t">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Mesure déclencheuse</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-950">
            {incident.kind === "SENSOR_SILENT" ? "Aucune mesure reçue" : reading(trigger)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {incident.kind === "SENSOR_SILENT" ? "Aucun capteur actif n’a transmis depuis 40 min" : threshold ? `Plage ${threshold.min_temperature}–${threshold.max_temperature} °C` : "À l’ouverture de l’incident"}
          </p>
          {incident.kind === "TEMPERATURE_OUT_OF_RANGE" && incident.minimum_temperature != null && incident.maximum_temperature != null && <p className="mt-1 text-xs font-medium text-slate-700">Extrêmes observés : {incident.minimum_temperature} °C min · {incident.maximum_temperature} °C max</p>}
        </div>
      </section>

      <section aria-labelledby="escalation-heading">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="escalation-heading" className="text-base font-bold text-slate-900">Suivi des opérateurs</h2>
          <p className="text-[11px] text-slate-500">Technicien immédiat · Responsable après 1 h · Direction après 2 h</p>
        </div>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {operatorStates.map((item) => (
            <div key={item.level} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2">
              <div className="flex min-w-36 items-center gap-2">
                <span className="text-xs font-semibold text-slate-800">{roleLabel(item.role)}</span>
              </div>
              <span className={`text-xs ${item.latest?.acknowledgement_status === "PENDING" ? "font-semibold text-amber-700" : "text-slate-600"}`}>
                {item.state}
              </span>
            </div>
          ))}
        </div>
      </section>

      </div>

      <section aria-labelledby="conversation-heading" className="flex h-[65dvh] min-h-[26rem] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:h-auto lg:min-h-0">
        <div className="flex-none border-b border-slate-200 px-4 py-2.5">
          <h2 id="conversation-heading" className="text-sm font-bold text-slate-900">Conversation de l’incident</h2>
          <p className="text-[11px] text-slate-500">Messages & acquittements de l’équipe</p>
        </div>
        {activity.length === 0 ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-5 text-sm text-slate-500">Aucune activité pour le moment.</div>
        ) : (
          <ol ref={conversationRef} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Messages de l’incident" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {activity.map((event, index) => (
              <li key={`${event.type}-${event.occurred_at}-${index}`}>
                <Activity event={event} userId={user.id} occurredAt={event.occurred_at} />
              </li>
            ))}
          </ol>
        )}
        <div className="flex-none border-t border-slate-200 bg-slate-50/80 p-3">
          {myNotification && incident.status === "OPEN" ? (
            <ActionPanel key={myNotification.id} notification={myNotification} onDone={reload} />
          ) : (
            <p className="text-sm text-slate-500">
              {incident.status === "RESOLVED" ? "Incident résolu · conversation en lecture seule" : "Aucune action ne vous est attribuée pour le moment."}
            </p>
          )}
        </div>
      </section>
      </div>
    </section>
  );
}
