"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";

export type Bar = { id: string; label: string; n: number; href?: string; active?: boolean };
const p = (n: number, d: number) => (d ? (n / d) * 100 : 0);
const f = (n: number, d: number) => `${p(n, d).toFixed(1)} %`;

function Card({ title, base, note, table, children }: { title: string; base: number; note?: string; table: Bar[]; children: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className="flex flex-col border border-stone-200 bg-white p-5">
      <figcaption className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium leading-snug text-ink">{title}</p>
          <p className="mt-1 text-xs text-graphite">{base} {base === 1 ? "persona respondió" : "personas respondieron"}{note ? ` · ${note}` : ""}</p>
        </div>
        <button type="button" onClick={() => setAsTable(!asTable)} className="shrink-0 text-xs text-blue-600 underline underline-offset-2">{asTable ? "Ver gráfica" : "Ver tabla"}</button>
      </figcaption>
      <div className="mt-4 flex-1">
        {base === 0 ? (
          <p className="py-6 text-sm text-graphite">Nadie ha contestado esta pregunta.</p>
        ) : asTable ? (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-graphite"><th className="pb-1 font-medium">Respuesta</th><th className="pb-1 text-right font-medium">Personas</th><th className="pb-1 text-right font-medium">%</th></tr></thead>
            <tbody>{table.map((b) => <tr key={b.id} className="border-t border-stone-200"><td className="py-1.5 pr-3">{b.label}</td><td className="text-right tabular-nums">{b.n}</td><td className="text-right tabular-nums">{f(b.n, base)}</td></tr>)}</tbody>
          </table>
        ) : (
          children
        )}
      </div>
    </figure>
  );
}

/** Barras horizontales: un solo color, la longitud es el dato. */
export function BarList({ title, base, items, sorted, note, unit = "de quienes respondieron" }: { title: string; base: number; items: Bar[]; sorted?: boolean; note?: string; unit?: string }) {
  const list = sorted ? [...items].sort((a, b) => b.n - a.n) : items;
  const max = Math.max(1, ...items.map((x) => x.n));
  return (
    <Card title={title} base={base} note={note} table={list}>
      <ul className="space-y-1">
        {list.map((b) => {
          const row = (
            <>
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className={b.active ? "font-semibold" : ""}>{b.label}</span>
                <span className="shrink-0 tabular-nums text-graphite">{f(b.n, base)}</span>
              </span>
              <span className="mt-1 block h-2.5 rounded-r bg-stone-100">
                <span className={`block h-full rounded-r transition-colors ${b.active ? "bg-navy-900" : "bg-blue-600 group-hover:bg-navy-800"}`} style={{ width: `${(b.n / max) * 100}%` }} />
              </span>
              <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-10 hidden bg-ink px-2.5 py-1.5 text-xs text-white group-hover:block group-focus-visible:block">
                {b.n} {b.n === 1 ? "persona" : "personas"}, {f(b.n, base)} {unit}{b.href ? ". Clic para filtrar" : ""}
              </span>
            </>
          );
          return (
            <li key={b.id}>
              {b.href ? <Link href={b.href} scroll={false} className="group relative block py-1.5">{row}</Link> : <span className="group relative block py-1.5">{row}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Escalas de opinión: azul y naranja en los extremos, gris al centro, trama clara para «no sabe». */
const TONES = [
  { bg: "#1f4fb8", fg: "#fff" },
  { bg: "#6f9ae8", fg: "#060f24" },
  { bg: "#d3d7de", fg: "#060f24" },
  { bg: "#e08f5c", fg: "#060f24" },
  { bg: "#b5481b", fg: "#fff" },
];
const NONE = { bg: "repeating-linear-gradient(135deg,#eceef2 0 5px,#dfe3ea 5px 7px)", fg: "#3d4556" };

export function ScaleBar({ title, base, items }: { title: string; base: number; items: (Bar & { tone: number | null })[] }) {
  const [on, setOn] = useState<string | null>(null);
  const sel = items.find((x) => x.id === on);
  return (
    <Card title={title} base={base} table={items}>
      <div className="flex h-11 gap-0.5" onMouseLeave={() => setOn(null)}>
        {items.filter((x) => x.n > 0).map((x) => {
          const t = x.tone === null ? NONE : TONES[x.tone];
          const w = p(x.n, base);
          return (
            <button key={x.id} type="button" onMouseEnter={() => setOn(x.id)} onFocus={() => setOn(x.id)} onClick={() => setOn(x.id)} aria-label={`${x.label}: ${x.n} personas, ${f(x.n, base)}`} className={`grid min-w-1 place-items-center overflow-hidden text-xs font-semibold transition-opacity ${on && on !== x.id ? "opacity-45" : ""}`} style={{ width: `${w}%`, background: t.bg, color: t.fg }}>
              {w >= 9 ? `${Math.round(w)} %` : ""}
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-5 text-xs text-graphite" aria-live="polite">{sel ? `${sel.label}: ${sel.n} ${sel.n === 1 ? "persona" : "personas"}, ${f(sel.n, base)}` : ""}</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-graphite">
        {items.map((x) => (
          <li key={x.id} className="flex items-center gap-1.5"><span aria-hidden className="size-3" style={{ background: x.tone === null ? NONE.bg : TONES[x.tone].bg }} />{x.label}</li>
        ))}
      </ul>
    </Card>
  );
}

/** Comparación entre zonas o edades de una misma pregunta. */
export function CrossTable({ options, segments, segmentLabel }: { options: { id: string; text: string; items: { id: string; label: string }[] }[]; segments: { key: string; label: string; n: number; hidden: boolean; values: Record<string, Record<string, number>>; answered: Record<string, number> }[]; segmentLabel: string }) {
  const [qid, setQid] = useState(options[0].id);
  const q = options.find((x) => x.id === qid)!;
  const cols = segments.filter((x) => x.n > 0);
  return (
    <div className="border border-stone-200 bg-white p-5">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">Pregunta para comparar por {segmentLabel}</span>
        <select value={qid} onChange={(e) => setQid(e.target.value)} className="w-full max-w-2xl border border-stone-200 bg-white px-3 py-2">
          {options.map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
        </select>
      </label>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-0.5 text-sm">
          <thead>
            <tr className="text-xs text-graphite">
              <th className="min-w-48 pb-2 text-left font-medium">Respuesta</th>
              {cols.map((c) => <th key={c.key} className="pb-2 text-center font-medium">{c.label}<span className="block font-normal">{c.n} pers.</span></th>)}
            </tr>
          </thead>
          <tbody>
            {q.items.map((it) => (
              <tr key={it.id}>
                <th scope="row" className="pr-3 text-left font-normal">{it.label}</th>
                {cols.map((c) => {
                  if (c.hidden) return <td key={c.key} className="bg-stone-100 text-center text-graphite" title="Grupo pequeño: no se muestra">·</td>;
                  const v = p(c.values[q.id]?.[it.id] ?? 0, c.answered[q.id] ?? 0);
                  return <td key={c.key} title={`${c.label}: ${c.values[q.id]?.[it.id] ?? 0} de ${c.answered[q.id] ?? 0}`} className="h-9 min-w-14 text-center tabular-nums" style={{ background: `color-mix(in oklab, #1f4fb8 ${Math.round(v * 0.9)}%, #f3f5fa)`, color: v > 55 ? "#fff" : "#060f24" }}>{Math.round(v)} %</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cols.some((c) => c.hidden) && <p className="mt-3 text-xs text-graphite">Las columnas con punto corresponden a grupos pequeños y no se muestran para proteger a quienes respondieron.</p>}
    </div>
  );
}
