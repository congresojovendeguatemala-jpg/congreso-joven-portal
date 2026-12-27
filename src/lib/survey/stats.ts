import "server-only";
import { and, count, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { AGE_BANDS, MIN_GROUP, QUESTIONS, zoneLabel } from "./questions";
import { ZONES } from "./mixco-catalog";

export type Filters = { zone?: number; neighborhood?: string; band?: string; from?: string; to?: string };
type Counts = Record<string, Record<string, number>>;
export type Segment = { key: string; label: string; n: number; hidden: boolean; counts: Counts; answered: Record<string, number> };
export type Stats = {
  total: number;
  /** Hay menos de MIN_GROUP personas: no se entrega ningún resultado. */
  hidden: boolean;
  counts: Counts;
  answered: Record<string, number>;
  zones: Segment[];
  bands: Segment[];
  neighborhoods: { zone: number; name: string; n: number }[];
  smallNeighborhoods: { places: number; n: number };
};

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function parseFilters(q: Record<string, string | string[] | undefined>): Filters {
  const g = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
  const f: Filters = {};
  if (/^\d{1,2}$/.test(g("zona")) && [0, ...ZONES].includes(Number(g("zona")))) f.zone = Number(g("zona"));
  if (f.zone !== undefined && g("colonia")) f.neighborhood = g("colonia").slice(0, 120);
  if ((AGE_BANDS as readonly string[]).includes(g("edad"))) f.band = g("edad");
  if (isDay(g("desde"))) f.from = g("desde");
  if (isDay(g("hasta"))) f.to = g("hasta");
  return f;
}
export function filterQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.zone !== undefined) p.set("zona", String(f.zone));
  if (f.neighborhood) p.set("colonia", f.neighborhood);
  if (f.band) p.set("edad", f.band);
  if (f.from) p.set("desde", f.from);
  if (f.to) p.set("hasta", f.to);
  return p.toString();
}
export function describeFilters(f: Filters): string {
  const p = [
    f.zone !== undefined ? zoneLabel(f.zone) : "",
    f.neighborhood ?? "",
    f.band ? `${f.band} años` : "",
    f.from ? `desde ${f.from}` : "",
    f.to ? `hasta ${f.to}` : "",
  ].filter(Boolean);
  return p.length ? p.join(" · ") : "Todas las respuestas";
}

const r = s.surveyResponses;
function where(f: Filters): SQL | undefined {
  return and(
    f.zone !== undefined ? eq(r.zone, f.zone) : undefined,
    f.neighborhood ? eq(r.neighborhood, f.neighborhood) : undefined,
    f.band ? eq(r.ageBand, f.band) : undefined,
    f.from ? gte(r.day, f.from) : undefined,
    f.to ? lte(r.day, f.to) : undefined,
  );
}

/** Conteos por pregunta y opción, por segmento (zona o edad). Nunca devuelve filas individuales. */
async function tally(w: SQL | undefined, seg: SQL) {
  const base = sql`select ${seg} as seg, e.key as q, e.value as v from ${r} cross join lateral jsonb_each(${r.answers}) e where ${w ?? sql`true`}`;
  const [a, b] = await Promise.all([
    db.execute(sql`select t.seg::text as seg, t.q, x.v, count(*)::int as n from (${base}) t cross join lateral jsonb_array_elements_text(case when jsonb_typeof(t.v) = 'array' then t.v else jsonb_build_array(t.v) end) x(v) group by 1, 2, 3`),
    db.execute(sql`select t.seg::text as seg, t.q, count(*)::int as n from (${base}) t group by 1, 2`),
  ]);
  const rows = (x: unknown) => (x as { rows: { seg: string; q: string; v: string; n: number }[] }).rows;
  const out: Record<string, { counts: Counts; answered: Record<string, number> }> = {};
  const at = (k: string) => (out[k] ??= { counts: {}, answered: {} });
  for (const x of rows(a)) (at(x.seg).counts[x.q] ??= {})[x.v] = x.n;
  for (const x of rows(b)) at(x.seg).answered[x.q] = x.n;
  return out;
}

/**
 * Oculta los segmentos pequeños. Si lo oculto suma menos del mínimo, oculta también el siguiente
 * más pequeño: así no se puede deducir restando los visibles del total.
 */
function protect(list: Segment[]): Segment[] {
  const asc = list.filter((x) => x.n > 0).sort((a, b) => a.n - b.n);
  let hiddenN = 0;
  for (const x of asc) {
    if (x.n < MIN_GROUP || (hiddenN > 0 && hiddenN < MIN_GROUP)) {
      x.hidden = true;
      x.counts = {};
      x.answered = {};
      hiddenN += x.n;
    }
  }
  return list;
}

export async function getStats(f: Filters): Promise<Stats> {
  const w = where(f);
  const [zoneN, bandN, places] = await Promise.all([
    db.select({ k: r.zone, n: count() }).from(r).where(w).groupBy(r.zone),
    db.select({ k: r.ageBand, n: count() }).from(r).where(w).groupBy(r.ageBand),
    db.select({ zone: r.zone, name: r.neighborhood, n: count() }).from(r).where(w).groupBy(r.zone, r.neighborhood).orderBy(desc(count())),
  ]);
  const total = zoneN.reduce((a, x) => a + x.n, 0);
  const big = places.filter((p) => p.n >= MIN_GROUP);
  const small = places.filter((p) => p.n < MIN_GROUP);
  const shell = { total, neighborhoods: big, smallNeighborhoods: { places: small.length, n: small.reduce((a, p) => a + p.n, 0) } };
  if (total < MIN_GROUP) return { ...shell, hidden: true, counts: {}, answered: {}, zones: [], bands: [] };

  const [all, byZone, byBand] = await Promise.all([tally(w, sql`'t'`), tally(w, sql`${r.zone}`), tally(w, sql`${r.ageBand}`)]);
  const seg = (key: string, label: string, n: number, t?: { counts: Counts; answered: Record<string, number> }): Segment => ({ key, label, n, hidden: false, counts: t?.counts ?? {}, answered: t?.answered ?? {} });
  const zn = new Map(zoneN.map((x) => [x.k, x.n]));
  const bn = new Map(bandN.map((x) => [x.k, x.n]));
  const zoneKeys = f.zone !== undefined ? [f.zone] : [...ZONES, ...(zn.has(0) ? [0] : [])];
  return {
    ...shell,
    hidden: false,
    counts: all.t?.counts ?? {},
    answered: all.t?.answered ?? {},
    zones: protect(zoneKeys.map((z) => seg(String(z), zoneLabel(z), zn.get(z) ?? 0, byZone[z]))),
    bands: protect(AGE_BANDS.map((b) => seg(b, b, bn.get(b) ?? 0, byBand[b]))),
  };
}

/** Encuestas iniciadas, por último paso alcanzado. No contiene respuestas. */
export async function getProgress() {
  const p = s.surveyProgress;
  const rows = await db.select({ step: p.lastStep, completed: p.completed, n: count() }).from(p).groupBy(p.lastStep, p.completed);
  const sum = (c: boolean) => rows.filter((x) => x.completed === c).reduce((a, x) => a + x.n, 0);
  return { completed: sum(true), incomplete: sum(false), byStep: rows.filter((x) => !x.completed).map(({ step, n }) => ({ step, n })) };
}

export type OpenText = { id: string; question: string; body: string; hidden: boolean };
export async function getTexts(f: Filters, opts: { question?: string; hidden?: boolean; limit?: number; offset?: number }): Promise<{ total: number; suppressed: boolean; rows: OpenText[] }> {
  const t = s.surveyTexts;
  // Mismo mínimo que el resto del panel. Los textos no conservan la colonia.
  const group = and(f.zone !== undefined ? eq(t.zone, f.zone) : undefined, f.band ? eq(t.ageBand, f.band) : undefined, f.from ? gte(t.day, f.from) : undefined, f.to ? lte(t.day, f.to) : undefined);
  const [{ n: people }] = await db.select({ n: count() }).from(r).where(where({ ...f, neighborhood: undefined }));
  if (people < MIN_GROUP) return { total: 0, suppressed: true, rows: [] };
  const w = and(group, eq(t.hidden, opts.hidden ?? false), opts.question ? eq(t.question, opts.question) : undefined);
  const [{ n }] = await db.select({ n: count() }).from(t).where(w);
  // Orden por identificador aleatorio: el orden de llegada no se conoce.
  const q = db.select({ id: t.id, question: t.question, body: t.body, hidden: t.hidden }).from(t).where(w).orderBy(t.id).offset(opts.offset ?? 0);
  return { total: n, suppressed: false, rows: opts.limit ? await q.limit(opts.limit) : await q };
}

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);
export const fmtPct = (n: number, d: number) => `${pct(n, d).toFixed(d ? 1 : 0)} %`;

/** Tabla larga para exportar: segmento, pregunta, respuesta, personas y porcentaje. */
export function longTable(st: Stats) {
  const rows: { group: string; segment: string; base: number; question: string; answer: string; n: number; pct: number }[] = [];
  const push = (group: string, segment: string, counts: Counts, answered: Record<string, number>) => {
    for (const q of QUESTIONS) {
      if (q.kind === "text") continue;
      const base = answered[q.id] ?? 0;
      if (!base) continue;
      for (const x of q.options!) rows.push({ group, segment, base, question: q.text, answer: x.label, n: counts[q.id]?.[x.id] ?? 0, pct: pct(counts[q.id]?.[x.id] ?? 0, base) });
    }
  };
  if (st.hidden) return rows;
  push("Total", "Total", st.counts, st.answered);
  for (const z of st.zones) if (!z.hidden && z.n) push("Zona", z.label, z.counts, z.answered);
  for (const b of st.bands) if (!b.hidden && b.n) push("Edad", b.label, b.counts, b.answered);
  return rows;
}

export const LIMITS_TEXT =
  "Encuesta abierta y voluntaria, sin diseño de muestreo. Los resultados describen a quienes respondieron: no representan estadísticamente a la población de Mixco y no tienen margen de error.";
export const LAW_TEXT =
  "La Ley Electoral (artículos 223 y 223 Ter) prohíbe publicar estudios de opinión durante los quince días previos a la elección.";
