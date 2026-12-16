import { useState } from "react";
import { formatDate } from "../lib";
import type { MeasurementBucket, MeasurementStats } from "../types";

type Metric = "temperature" | "humidity";

interface Props {
  buckets: MeasurementBucket[];
  metric: Metric;
  bucketSeconds: number;
  min?: number;
  max?: number;
}

const WIDTH = 640;
const HEIGHT = 280;
const PAD = { top: 24, right: 28, bottom: 44, left: 66 };
const TIP_WIDTH = 280;
const GROUP_TOOLTIP_HEIGHT = 104;
const SINGLE_TOOLTIP_HEIGHT = 68;

function bucketLabel(seconds: number) {
  if (seconds < 60 * 60) return `${seconds / 60} min`;
  if (seconds < 24 * 60 * 60) return `${seconds / (60 * 60)} h`;
  return `${seconds / (24 * 60 * 60)} j`;
}

function pointLabel(title: string, unit: string, stats: MeasurementStats) {
  if (stats.count === 1) return `${title}: ${stats.median} ${unit}, ${formatDate(stats.first_at)}`;
  return `${title}: médiane ${stats.median} ${unit}, moyenne ${stats.average}, min ${stats.min}, max ${stats.max}, ${stats.count} mesures, du ${formatDate(stats.first_at)} au ${formatDate(stats.last_at)}`;
}

export function TemperatureChart({ buckets, metric, bucketSeconds, min, max }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const isTemperature = metric === "temperature";
  const title = isTemperature ? "Température" : "Humidité";
  const unit = isTemperature ? "°C" : "%";
  const color = isTemperature ? "#0f766e" : "#0284c7";
  const points = buckets.flatMap((bucket) => {
    const stats = bucket[metric];
    return stats ? [{
      t: stats.count === 1
        ? new Date(stats.first_at).getTime()
        : (new Date(bucket.start).getTime() + new Date(bucket.end).getTime()) / 2,
      stats,
      median: Number(stats.median),
      min: Number(stats.min),
      max: Number(stats.max),
      outOfRange: isTemperature && ((min != null && Number(stats.min) < min) || (max != null && Number(stats.max) > max)),
    }] : [];
  });

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        Aucune mesure de {title.toLowerCase()} sur cette période.
      </div>
    );
  }

  const boundMin = Math.min(...points.map((point) => point.min), ...(isTemperature && min != null ? [min] : []));
  const boundMax = Math.max(...points.map((point) => point.max), ...(isTemperature && max != null ? [max] : []));
  const padding = Math.max((boundMax - boundMin) * 0.14, isTemperature ? 0.5 : 2);
  const low = boundMin - padding;
  const high = boundMax + padding;
  const first = new Date(buckets[0].start).getTime();
  const last = new Date(buckets[buckets.length - 1].end).getTime();
  const x = (time: number) => PAD.left + (last === first ? 0.5 : (time - first) / (last - first)) * (WIDTH - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + ((high - value) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point) => `${x(point.t)},${y(point.median)}`).join(" ");
  const hoveredPoint = hovered == null ? null : points[hovered];
  const grouped = hoveredPoint != null && hoveredPoint.stats.count > 1;
  const tooltipHeight = grouped ? GROUP_TOOLTIP_HEIGHT : SINGLE_TOOLTIP_HEIGHT;
  const tipX = hoveredPoint ? Math.max(8, Math.min(WIDTH - TIP_WIDTH - 8, x(hoveredPoint.t) - TIP_WIDTH / 2)) : 0;
  const tipY = hoveredPoint
    ? Math.max(PAD.top, Math.min(
        HEIGHT - PAD.bottom - tooltipHeight,
        y(hoveredPoint.max) > PAD.top + tooltipHeight + 8
          ? y(hoveredPoint.max) - tooltipHeight - 8
          : y(hoveredPoint.min) + 10,
      ))
    : 0;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-600">
            {points.reduce((total, point) => total + point.stats.count, 0)} mesures · {points.some((point) => point.stats.count > 1) ? `groupes de ${bucketLabel(bucketSeconds)}` : "points individuels"}
          </p>
        </div>
        {isTemperature && min != null && max != null ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800">Plage cible {min}–{max} °C</span>
        ) : (
          <span className="text-sm text-slate-600">Unité : {unit}</span>
        )}
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-64 w-full overflow-visible" role="img" aria-label={`Graphique de ${title.toLowerCase()}`}>
        {isTemperature && min != null && max != null && (
          <>
            <rect x={PAD.left} y={y(max)} width={WIDTH - PAD.left - PAD.right} height={Math.max(0, y(min) - y(max))} className="fill-emerald-50" />
            {[min, max].map((value) => (
              <line key={value} x1={PAD.left} x2={WIDTH - PAD.right} y1={y(value)} y2={y(value)} className="stroke-emerald-500" strokeDasharray="4 4" />
            ))}
          </>
        )}
        {[0, 1, 2, 3].map((tick) => {
          const value = high - ((high - low) * tick) / 3;
          return (
            <g key={tick}>
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(value)} y2={y(value)} className="stroke-slate-100" />
              <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-slate-600 text-[13px]">{value.toFixed(isTemperature ? 1 : 0)}</text>
            </g>
          );
        })}
        {points.map((point) => (
          <g key={`range-${point.t}`}>
            <line x1={x(point.t)} x2={x(point.t)} y1={y(point.max)} y2={y(point.min)} stroke={point.outOfRange ? "#dc2626" : color} strokeOpacity={0.55} strokeWidth={2} />
            <line x1={x(point.t) - 3} x2={x(point.t) + 3} y1={y(point.max)} y2={y(point.max)} stroke={point.outOfRange ? "#dc2626" : color} strokeOpacity={0.7} />
            <line x1={x(point.t) - 3} x2={x(point.t) + 3} y1={y(point.min)} y2={y(point.min)} stroke={point.outOfRange ? "#dc2626" : color} strokeOpacity={0.7} />
          </g>
        ))}
        <polyline points={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point, index) => (
          <g
            key={`point-${point.t}`}
            role="img"
            tabIndex={0}
            aria-label={pointLabel(title, unit, point.stats)}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(index)}
            onBlur={() => setHovered(null)}
            className="cursor-crosshair focus-visible:opacity-80"
          >
            <circle cx={x(point.t)} cy={y(point.median)} r={9} fill={hovered === index ? "#ccfbf1" : "transparent"} stroke={hovered === index ? color : "transparent"} strokeWidth={2} />
            <circle cx={x(point.t)} cy={y(point.median)} r={4} fill={point.outOfRange ? "#dc2626" : color} stroke="white" strokeWidth={2} />
            <title>{pointLabel(title, unit, point.stats)}</title>
          </g>
        ))}
        {hoveredPoint && (
          <g pointerEvents="none">
            <rect x={tipX} y={tipY} width={TIP_WIDTH} height={tooltipHeight} rx={10} className="fill-slate-900" />
            {hoveredPoint.stats.count === 1 ? (
              <>
                <text x={tipX + 14} y={tipY + 27} className="fill-white text-[15px] font-semibold">
                  {title} · {hoveredPoint.stats.median} {unit}{hoveredPoint.outOfRange ? " · hors plage" : ""}
                </text>
                <text x={tipX + 14} y={tipY + 51} className="fill-slate-200 text-[13px]">{formatDate(hoveredPoint.stats.first_at)}</text>
              </>
            ) : (
              <>
                <text x={tipX + 14} y={tipY + 23} className="fill-white text-[14px] font-semibold">
                  {title} · {hoveredPoint.stats.count} mesures{hoveredPoint.outOfRange ? " · hors plage" : ""}
                </text>
                <text x={tipX + 14} y={tipY + 46} className="fill-slate-100 text-[13px]">Moyenne {hoveredPoint.stats.average} · Médiane {hoveredPoint.stats.median} {unit}</text>
                <text x={tipX + 14} y={tipY + 68} className="fill-slate-100 text-[13px]">Min. {hoveredPoint.stats.min} · Max. {hoveredPoint.stats.max} {unit}</text>
                <text x={tipX + 14} y={tipY + 90} className="fill-slate-300 text-[12px]">{formatDate(hoveredPoint.stats.first_at)} – {formatDate(hoveredPoint.stats.last_at)}</text>
              </>
            )}
          </g>
        )}
        <text x={PAD.left} y={HEIGHT - 8} className="fill-slate-600 text-[12px]">{formatDate(buckets[0].start)}</text>
        <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-slate-600 text-[12px]">{formatDate(buckets[buckets.length - 1].end)}</text>
      </svg>
    </div>
  );
}
