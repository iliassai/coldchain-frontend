import type { FridgeStatus } from "../lib";

const styles: Record<FridgeStatus, string> = {
  OK: "border-emerald-200 bg-emerald-50 text-emerald-800",
  ALERTE: "border-red-200 bg-red-100 text-red-800",
  INACTIF: "border-slate-200 bg-slate-100 text-slate-700",
};

const labels: Record<FridgeStatus, string> = {
  OK: "OK",
  ALERTE: "Alerte",
  INACTIF: "Inactif",
};

export function StatusBadge({ status }: { status: FridgeStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      <span aria-hidden="true" className="mr-1.5 size-1.5 rounded-full bg-current opacity-80" />
      {labels[status]}
    </span>
  );
}
