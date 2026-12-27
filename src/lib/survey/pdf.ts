import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { MIN_GROUP, question } from "./questions";
import { fmtPct, LAW_TEXT, LIMITS_TEXT, type Stats } from "./stats";

const INK = rgb(0.024, 0.059, 0.141);
const GRAY = rgb(0.24, 0.27, 0.34);
const BLUE = rgb(0.165, 0.337, 0.788);
const TRACK = rgb(0.925, 0.933, 0.949);
const W = 595.28;
const H = 841.89;
const M = 48;

const SECTIONS: [string, string[]][] = [
  ["Principales problemas", ["problemas", "urgente"]],
  ["Evaluación de la administración municipal", ["ge_gestion", "ge_atencion", "ge_transparencia"]],
  ["Uso de recursos municipales", ["re_promocion", "re_publicar", "re_prioridad"]],
  ["Figuras públicas consultadas", ["fi_conoce", "fi_opinion"]],
  ["Perfil del próximo alcalde o alcaldesa", ["fu_caracteristicas", "fu_perfil", "fu_proyecto"]],
  ["Proyectos prioritarios", ["pr_top3", "pr_prioridad"]],
  ["Servicios y vida diaria", ["agua_frecuencia", "agua_horas", "agua_gasto", "agua_cambio", "tr_tiempo", "tr_medio", "tr_suficiente", "ca_estado", "ca_asfalto", "se_seguro", "se_iluminacion", "se_medidas", "es_cerca", "es_estado", "es_instalaciones"]],
  ["Interés en participar", ["pa_consultas", "pa_presencial", "pa_red", "pa_invitaciones", "pa_actividades"]],
];

export async function buildPdf(st: Stats, filters: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Encuesta Ciudadana de Mixco: reporte de resultados");
  doc.setAuthor("Congreso Joven Guatemala");
  doc.setLanguage("es-GT");
  const [reg, bold, serif] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRoman].map((f) => doc.embedFont(f)));
  let page!: PDFPage;
  let y = 0;
  const add = () => {
    page = doc.addPage([W, H]);
    y = H - M;
  };
  const need = (h: number) => {
    if (y - h < M + 18) add();
  };
  // Las fuentes estándar no cubren todo Unicode: lo que falte se sustituye en vez de fallar.
  const ok = new Set(reg.getCharacterSet());
  const safe = (t: string) => [...t.normalize("NFC")].map((c) => (ok.has(c.codePointAt(0)!) ? c : "?")).join("");
  const wrap = (raw: string, font: PDFFont, size: number, width: number) => {
    const out: string[] = [];
    let line = "";
    for (const w of safe(raw).split(/\s+/)) {
      const next = line ? `${line} ${w}` : w;
      if (line && font.widthOfTextAtSize(next, size) > width) {
        out.push(line);
        line = w;
      } else line = next;
    }
    return [...out, line];
  };
  const text = (t: string, font: PDFFont, size: number, color = INK, gap = 1.35) => {
    for (const l of wrap(t, font, size, W - 2 * M)) {
      need(size * gap);
      y -= size * gap;
      page.drawText(l, { x: M, y, size, font, color });
    }
  };

  const LABEL = 225;
  const BAR = 170;
  const heading = (t: string) => {
    y -= 10;
    text(t, serif, 18);
    y -= 8;
  };
  const chart = (title: string, base: number, items: { label: string; n: number }[], sort: boolean, section?: string) => {
    const list = sort ? [...items].sort((a, b) => b.n - a.n) : items;
    const lines = list.map((x) => wrap(x.label, reg, 9, LABEL - 10));
    const head = wrap(title, bold, 10.5, W - 2 * M);
    const height = head.length * 14 + 16 + lines.reduce((a, l) => a + Math.max(16, l.length * 11 + 5), 0) + 14;
    // El título de sección viaja con su primera gráfica: nunca queda solo al pie de la página.
    need(Math.min(height + (section ? 45 : 0), H - 2 * M - 30));
    if (section) heading(section);
    text(title, bold, 10.5);
    text(`${base} ${base === 1 ? "persona respondió" : "personas respondieron"}`, reg, 8, GRAY);
    y -= 5;
    const max = Math.max(1, ...items.map((x) => x.n));
    list.forEach((x, i) => {
      const h = Math.max(16, lines[i].length * 11 + 5);
      need(h);
      lines[i].forEach((l, k) => page.drawText(l, { x: M, y: y - 10 - k * 11, size: 9, font: reg, color: INK }));
      page.drawRectangle({ x: M + LABEL, y: y - 12, width: BAR, height: 8, color: TRACK });
      if (x.n) page.drawRectangle({ x: M + LABEL, y: y - 12, width: (x.n / max) * BAR, height: 8, color: BLUE });
      page.drawText(`${fmtPct(x.n, base)}  (${x.n})`, { x: M + LABEL + BAR + 10, y: y - 11.5, size: 9, font: reg, color: GRAY });
      y -= h;
    });
    y -= 14;
  };

  add();
  page.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: INK });
  page.drawText("Congreso Joven Guatemala", { x: M, y: H - 52, size: 11, font: reg, color: rgb(0.62, 0.72, 1) });
  page.drawText("Encuesta Ciudadana de Mixco", { x: M, y: H - 88, size: 27, font: serif, color: rgb(1, 1, 1) });
  page.drawText("Reporte de resultados. Documento interno", { x: M, y: H - 114, size: 11, font: reg, color: rgb(0.85, 0.89, 1) });
  y = H - 172;
  text(`${st.total} ${st.total === 1 ? "respuesta" : "respuestas"}`, serif, 22);
  y -= 5;
  text(`Filtros: ${filters}`, reg, 10, GRAY);
  text(`Generado el ${new Intl.DateTimeFormat("es-GT", { timeZone: "America/Guatemala", dateStyle: "long" }).format(new Date())}`, reg, 10, GRAY);
  y -= 10;
  text("Alcance y límites", bold, 11);
  text(`${LIMITS_TEXT} ${LAW_TEXT}`, reg, 9.5, GRAY);
  y -= 6;

  if (st.hidden) {
    text(`Hay menos de ${MIN_GROUP} respuestas con estos filtros. Los resultados no se muestran para que nadie pueda ser identificado.`, reg, 11);
  } else {
    chart("Por zona", st.total, st.zones.map((z) => ({ label: z.label, n: z.n })), false, "Quiénes respondieron");
    chart("Por edad", st.total, st.bands.map((b) => ({ label: `${b.label} años`, n: b.n })), false);
    for (const [title, ids] of SECTIONS) {
      let section: string | undefined = title;
      for (const id of ids) {
        const q = question(id);
        const base = st.answered[id] ?? 0;
        if (!base) continue;
        chart(q.text, base, q.options!.map((x) => ({ label: x.label, n: st.counts[id]?.[x.id] ?? 0 })), !q.scale, section);
        section = undefined;
      }
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, i) => p.drawText(`Encuesta Ciudadana de Mixco · Resultados no representativos de toda la población · ${i + 1} de ${pages.length}`, { x: M, y: 28, size: 8, font: reg, color: GRAY }));
  return doc.save();
}
