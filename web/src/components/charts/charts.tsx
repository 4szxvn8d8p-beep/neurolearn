"use client";

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Card } from "@/components/ui/card";
import type { ProgressData } from "@/types/api";

/** Categorical slots in fixed order (validated: lightness, chroma, CVD, contrast on white). */
export const FORMAT_COLOR: Record<string, string> = { text: "#2452ac", diagram: "#00806a", audio: "#6a4fc0", video: "#b0325f", practice: "#c26a1b" };
const AXIS = { fontSize: 13, fill: "#5a6b7b" };
const GRID = "#e9edf2";

function ChartCard({ title, desc, children, table, empty }: { title: string; desc: string; children: ReactNode; table: ReactNode; empty: boolean }) {
  const { t } = useI18n();
  const [showTable, setShowTable] = useState(false);
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-[0.875rem] text-muted">{desc}</p>
        </div>
        {!empty ? (
          <button type="button" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable} className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[0.8125rem] font-semibold text-brand hover:bg-brand-soft">
            <Table2 className="size-4" aria-hidden />
            {t("charts.tableToggle")}
          </button>
        ) : null}
      </div>
      <div className="mt-4">
        {empty ? (
          <p className="rounded-[var(--radius-md)] bg-surface-2 px-4 py-8 text-center text-[0.9375rem] text-muted">{t("charts.empty")}</p>
        ) : showTable ? (
          <div className="overflow-x-auto">{table}</div>
        ) : (
          <div className="h-56" aria-hidden>
            {children}
          </div>
        )}
      </div>
    </Card>
  );
}

function Table({ head, rows }: { head: string[]; rows: Array<Array<string | number>> }) {
  return (
    <table className="w-full text-left text-[0.875rem]">
      <thead>
        <tr className="border-b border-line text-muted">
          {head.map((h) => (
            <th key={h} scope="col" className="py-1.5 pr-3 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular">
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line/60">
            {r.map((c, j) => (
              <td key={j} className="py-1.5 pr-3">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tip({ active, payload, label, fmt }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string; payload: Record<string, unknown> }>; label?: string; fmt: (v: number, name: string, p: Record<string, unknown>) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[var(--radius-md)] bg-surface px-3 py-2 text-[0.8125rem] shadow-[var(--shadow-pop)] ring-1 ring-line">
      {label ? <p className="mb-1 font-semibold text-ink">{label}</p> : null}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-ink-soft">
          <span className="size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden />
          {fmt(p.value, p.name, p.payload)}
        </p>
      ))}
    </div>
  );
}

const pct = (r: number | null) => (r == null ? "–" : `${Math.round(r * 100)} %`);

export function ProgressCharts({ data }: { data: ProgressData }) {
  const { t, tk, date, num } = useI18n();
  const tl = data.timeline.map((x, i) => ({
    ...x,
    label: `${i + 1}`,
    when: date(x.finishedAt, { day: "numeric", month: "short" }),
    ratePct: Math.round(x.rate * 100),
    minutes: Math.round((x.activeMs / 60000) * 10) / 10,
  }));
  const fmtName = (f: string) => tk(`format.${f}`);
  const formatLegend = (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-soft">
      {Object.entries(FORMAT_COLOR).map(([f, c]) => (
        <li key={f} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: c }} aria-hidden />
          {fmtName(f)}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ChartCard
        title={t("charts.successTitle")}
        desc={t("charts.successDesc")}
        empty={!tl.length}
        table={<Table head={["#", t("charts.sessions"), "Format", t("charts.rate")]} rows={tl.map((x) => [x.label, `${x.when} · ${x.topicTitle} (${x.kind === "review" ? t("charts.kindReview") : t("charts.kindNow")})`, fmtName(x.format), `${x.correct}/${x.total}`])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={tl} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="when" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} unit=" %" />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(_v, _n, p) => `${p.topicTitle} · ${fmtName(String(p.format))} · ${p.correct}/${p.total}`} />} />
            <Bar dataKey="ratePct" name={t("charts.rate")} radius={[4, 4, 0, 0]} maxBarSize={28}>
              {tl.map((x) => (
                <Cell key={x.sessionId} fill={FORMAT_COLOR[x.format]} fillOpacity={x.kind === "review" ? 0.6 : 1} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        {formatLegend}
      </ChartCard>

      <ChartCard
        title={t("charts.timeTitle")}
        desc={t("charts.timeDesc")}
        empty={!tl.length}
        table={<Table head={["#", t("charts.sessions"), t("charts.minutes")]} rows={tl.map((x) => [x.label, `${x.when} · ${x.topicTitle}`, num(x.minutes)])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={tl} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="when" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(v, _n, p) => `${p.topicTitle}: ${num(v)} ${t("charts.minutes")}`} />} />
            <Bar dataKey="minutes" name={t("charts.minutes")} fill="#2452ac" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title={t("charts.formatTitle")}
        desc={t("charts.formatDesc")}
        empty={!data.byFormat.some((f) => f.sessions)}
        table={<Table head={["Format", t("charts.sessions"), t("charts.rate")]} rows={data.byFormat.map((f) => [fmtName(f.format), f.sessions, `${pct(f.rate)} (${f.correct}/${f.total})`])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={data.byFormat.map((f) => ({ ...f, name: fmtName(f.format), ratePct: f.rate == null ? 0 : Math.round(f.rate * 100) }))} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis type="number" domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} unit=" %" />
            <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={84} />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(_v, _n, p) => `${pct(p.rate as number | null)} · n = ${p.sessions} ${t("charts.sessions")}`} />} />
            <Bar dataKey="ratePct" name={t("charts.rate")} radius={[0, 4, 4, 0]} maxBarSize={22}>
              {data.byFormat.map((f) => (
                <Cell key={f.format} fill={FORMAT_COLOR[f.format]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title={t("charts.topicTitle")}
        desc={t("charts.topicDesc")}
        empty={!data.comparisons.length}
        table={<Table head={["", t("profile.direct"), t("profile.later")]} rows={data.comparisons.map((c) => [c.topicTitle, `${pct(c.directMean)} (n=${c.directCount})`, `${pct(c.laterMean)} (n=${c.laterCount})`])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={data.comparisons.map((c) => ({ name: c.topicTitle.length > 22 ? `${c.topicTitle.slice(0, 21)}…` : c.topicTitle, direct: c.directMean == null ? null : Math.round(c.directMean * 100), later: c.laterMean == null ? null : Math.round(c.laterMean * 100), dn: c.directCount, ln: c.laterCount }))} margin={{ top: 4, right: 4, bottom: 0, left: -16 }} barGap={2}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} unit=" %" />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(v, n, p) => `${n}: ${v} % (n=${n === t("profile.direct") ? p.dn : p.ln})`} />} />
            <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 13, color: "#2b4458" }} />
            <Bar dataKey="direct" name={t("profile.direct")} fill="#2452ac" radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Bar dataKey="later" name={t("profile.later")} fill="#00806a" radius={[4, 4, 0, 0]} maxBarSize={26} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title={t("charts.helpTitle")}
        desc={t("charts.helpDesc")}
        empty={!data.totals.attempts}
        table={<Table head={["", "n"]} rows={data.help.map((h) => [tk(`charts.${h.kind}`), h.count])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={data.help.map((h) => ({ ...h, name: tk(`charts.${h.kind}`) }))} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis type="number" allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={84} />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(v, _n, p) => `${p.name}: ${v}`} />} />
            <Bar dataKey="count" name="n" fill="#c26a1b" radius={[0, 4, 4, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title={t("charts.calibrationTitle")}
        desc={t("charts.calibrationDesc")}
        empty={!data.calibration.some((c) => c.n)}
        table={<Table head={["1–5", "n", t("charts.rate")]} rows={data.calibration.map((c) => [c.confidence, c.n, pct(c.rate)])} />}
      >
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={data.calibration.map((c) => ({ ...c, name: String(c.confidence), ratePct: c.rate == null ? null : Math.round(c.rate * 100) }))} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis domain={[0, 100]} tick={AXIS} tickLine={false} axisLine={false} unit=" %" />
            <Tooltip cursor={{ fill: "rgb(19 46 67 / 0.04)" }} content={<Tip fmt={(_v, _n, p) => `${pct(p.rate as number | null)} · n = ${p.n}`} />} />
            <Bar dataKey="ratePct" name={t("charts.rate")} fill="#2452ac" radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
