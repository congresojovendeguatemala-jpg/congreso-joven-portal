import writeExcel from "write-excel-file/node";
import { getSessionUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { plainText, toCsv } from "@/lib/csv";
import { today } from "@/lib/survey/config";
import { buildPdf } from "@/lib/survey/pdf";
import { TEXT_QUESTIONS } from "@/lib/survey/questions";
import { describeFilters, getStats, getTexts, LAW_TEXT, LIMITS_TEXT, longTable, parseFilters, type Stats } from "@/lib/survey/stats";

const TYPES = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;

const t = (v: unknown, bold = false) => ({ value: plainText(v), type: String, wrap: true, ...(bold ? { fontWeight: "bold" as const } : {}) });
const n = (v: number, format?: string) => ({ value: v, type: Number, ...(format ? { format } : {}) });

async function xlsx(st: Stats, filters: string, texts: Awaited<ReturnType<typeof getTexts>>) {
  const long = longTable(st);
  const res = (group: string) => [
    ["Grupo", "Pregunta", "Respuesta", "Personas", "Porcentaje", "Personas que respondieron"].map((h) => t(h, true)),
    ...long.filter((r) => r.group === group).map((r) => [t(r.segment), t(r.question), t(r.answer), n(r.n), n(r.pct / 100, "0.0%"), n(r.base)]),
  ];
  const cols = [14, 60, 44, 11, 12, 16].map((width) => ({ width }));
  const label = new Map(TEXT_QUESTIONS.map((q) => [q.id, q.text]));
  const file = await writeExcel([
    {
      sheet: "Resumen",
      columns: [{ width: 38 }, { width: 70 }],
      data: [
        [t("Encuesta Ciudadana de Mixco", true), t("Congreso Joven Guatemala")],
        [t("Filtros", true), t(filters)],
        [t("Fecha del reporte", true), t(today())],
        [t("Encuestas completadas", true), n(st.total)],
        [t("Alcance y límites", true), t(LIMITS_TEXT)],
        [t("Publicación", true), t(LAW_TEXT)],
        ...(st.hidden ? [[t("Resultados ocultos", true), t("Hay muy pocas respuestas con estos filtros para mostrarlas sin identificar a alguien.")]] : []),
        ...st.zones.map((z) => [t(z.label), n(z.n)]),
        ...st.bands.map((b) => [t(`${b.label} años`), n(b.n)]),
      ],
    },
    { sheet: "Resultados", columns: cols, data: res("Total") },
    { sheet: "Por zona", columns: cols, data: res("Zona") },
    { sheet: "Por edad", columns: cols, data: res("Edad") },
    { sheet: "Respuestas abiertas", columns: [{ width: 60 }, { width: 90 }], data: [[t("Pregunta", true), t("Respuesta", true)], ...texts.rows.map((r) => [t(label.get(r.question) ?? r.question), t(r.body)])] },
  ]);
  return file.toBuffer();
}

/** Solo resultados agregados y textos sueltos: no existe una exportación de encuestas individuales. */
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !can(user.role, "survey.results")) return new Response("No autorizado", { status: 401 });
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const format = q.formato as keyof typeof TYPES;
  if (!Object.hasOwn(TYPES, format)) return new Response("Formato no válido", { status: 400 });
  const f = parseFilters(q);
  const filters = describeFilters(f);
  const st = await getStats(f);
  await audit(user.id, "survey.export", "survey", "mixco", { formato: format, filtros: filters, respuestas: st.total });

  let body: BodyInit;
  if (format === "pdf") body = Buffer.from(await buildPdf(st, filters));
  else if (format === "xlsx") {
    // Los textos no guardan la colonia: con ese filtro no se incluyen.
    const texts = f.neighborhood ? { total: 0, suppressed: true, rows: [] } : await getTexts(f, {});
    body = new Uint8Array(await xlsx(st, filters, texts));
  } else
    body = toCsv([
      ["Tipo de grupo", "Grupo", "Pregunta", "Respuesta", "Personas", "Porcentaje", "Personas que respondieron"],
      ...longTable(st).map((r) => [r.group, r.segment, r.question, r.answer, r.n, Number(r.pct.toFixed(1)), r.base]),
      [],
      ["Filtros", filters],
      ["Encuestas completadas", st.total],
      ["Alcance y límites", LIMITS_TEXT],
      ["Publicación", LAW_TEXT],
    ]);
  return new Response(body, {
    headers: { "Content-Type": TYPES[format], "Content-Disposition": `attachment; filename="encuesta-mixco-${today()}.${format}"`, "Cache-Control": "no-store" },
  });
}
