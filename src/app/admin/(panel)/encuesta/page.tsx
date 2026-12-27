import { requireCapability } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { BarList, CrossTable, ScaleBar, type Bar } from "@/components/admin/survey/Charts";
import { FilterBar } from "@/components/admin/survey/FilterBar";
import { getSurveyConfig } from "@/lib/survey/config";
import { cryptoReady } from "@/lib/survey/crypto";
import { MIN_GROUP, question, QUESTIONS, STEPS } from "@/lib/survey/questions";
import { describeFilters, filterQuery, getProgress, getStats, LAW_TEXT, LIMITS_TEXT, parseFilters, type Segment } from "@/lib/survey/stats";
import { setSurveyOpen } from "../../survey-actions";

const TONE: Record<string, number> = {
  excelente: 0, buena: 1, regular: 2, mala: 3, muy_mala: 4,
  muy_acuerdo: 0, acuerdo: 1, neutral: 2, desacuerdo: 3, muy_desacuerdo: 4,
  muy_favorable: 0, favorable: 1, desfavorable: 3, muy_desfavorable: 4,
  muy_seguro: 0, seguro: 1, medio: 2, inseguro: 3, muy_inseguro: 4,
  muy: 0, importante: 1, poco: 3, nada: 4,
};
const SCALES = new Set(["ge_gestion", "ge_atencion", "ge_transparencia", "re_promocion", "re_publicar", "re_prioridad", "fi_opinion", "ca_estado", "se_seguro", "se_iluminacion"]);

const SECTIONS: { id: string; letter: string; title: string; questions: string[] }[] = [
  { id: "problemas", letter: "C", title: "Principales problemas", questions: ["problemas", "urgente"] },
  { id: "servicios", letter: "", title: "Servicios y vida diaria", questions: ["agua_frecuencia", "agua_horas", "agua_gasto", "agua_cambio", "tr_tiempo", "tr_medio", "tr_suficiente", "ca_estado", "ca_asfalto", "se_seguro", "se_iluminacion", "se_medidas", "es_cerca", "es_estado", "es_instalaciones"] },
  { id: "gestion", letter: "D", title: "Evaluación de la administración municipal", questions: ["ge_gestion", "ge_atencion", "ge_transparencia", "re_promocion", "re_publicar", "re_prioridad"] },
  { id: "figuras", letter: "E", title: "Figuras públicas consultadas", questions: ["fi_conoce", "fi_opinion"] },
  { id: "perfil", letter: "F", title: "Perfil del próximo alcalde o alcaldesa", questions: ["fu_caracteristicas", "fu_perfil", "fu_proyecto"] },
  { id: "proyectos", letter: "G", title: "Proyectos municipales prioritarios", questions: ["pr_top3", "pr_prioridad"] },
  { id: "participacion", letter: "H", title: "Interés en participar", questions: ["pa_consultas", "pa_presencial", "pa_red", "pa_invitaciones", "pa_actividades"] },
];

const num = (n: number) => n.toLocaleString("es-GT");

export default async function Encuesta({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCapability("survey.results");
  const f = parseFilters(await searchParams);
  const [st, prog, cfg] = await Promise.all([getStats(f), getProgress(), getSurveyConfig()]);
  // La lista de colonias sale de la zona completa, para poder cambiar de una a otra.
  const places = f.neighborhood ? (await getStats({ ...f, neighborhood: undefined })).neighborhoods : st.neighborhoods;
  const qs = filterQuery(f);
  const link = (patch: object) => `/admin/encuesta?${filterQuery({ ...f, ...patch })}`;
  const started = prog.completed + prog.incomplete;
  const cross = QUESTIONS.filter((q) => q.kind !== "text").map((q) => ({ id: q.id, text: q.text, items: q.options!.map(({ id, label }) => ({ id, label })) }));
  cross.sort((a, b) => Number(b.id === "problemas") - Number(a.id === "problemas"));
  const seg = (list: Segment[]) => list.map((x) => ({ key: x.key, label: x.label, n: x.n, hidden: x.hidden, values: x.counts, answered: x.answered }));

  const chart = (id: string) => {
    const q = question(id);
    const base = st.answered[id] ?? 0;
    const items: Bar[] = q.options!.map((o) => ({ id: o.id, label: o.label, n: st.counts[id]?.[o.id] ?? 0 }));
    if (SCALES.has(id)) return <ScaleBar key={id} title={q.text} base={base} items={items.map((x) => ({ ...x, tone: TONE[x.id] ?? null }))} />;
    return <BarList key={id} title={q.text} base={base} items={items} sorted={!q.scale} note={q.kind === "multi" ? (q.max ? `hasta ${q.max} por persona` : "varias por persona") : undefined} />;
  };

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Encuesta Ciudadana de Mixco</h1>
          <p className="mt-1 text-sm text-graphite">Resultados privados. {cfg.open && cryptoReady() ? "La encuesta está abierta." : "La encuesta está cerrada."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {(["xlsx", "csv", "pdf"] as const).map((x) => (
            <a key={x} href={`/admin/encuesta/exportar?formato=${x}${qs ? `&${qs}` : ""}`} className="border border-stone-400 bg-white px-3.5 py-2 font-medium hover:border-ink">{{ xlsx: "Excel", csv: "CSV", pdf: "Reporte PDF" }[x]}</a>
          ))}
          {can(user.role, "survey.manage") && (
            <form action={setSurveyOpen.bind(null, !cfg.open)}><button className="bg-navy-900 px-3.5 py-2 font-medium text-white hover:bg-blue-600">{cfg.open ? "Cerrar encuesta" : "Abrir encuesta"}</button></form>
          )}
        </div>
      </div>

      {!cryptoReady() && <p className="mt-5 border border-rose-600/40 bg-rose-50 p-4 text-sm text-rose-800">Falta configurar la clave de cifrado SURVEY_ENC_KEY en el servidor. Hasta entonces la encuesta no recibe respuestas.</p>}

      <div className="mt-6"><FilterBar value={f} neighborhoods={places.map((x) => x.name)} /></div>

      <section className="mt-5 border border-amber-700/30 bg-amber-50 p-4 text-sm text-amber-950">
        <p><strong>{num(st.total)} {st.total === 1 ? "respuesta" : "respuestas"}</strong> · {describeFilters(f)}</p>
        <p className="mt-1">{LIMITS_TEXT} {LAW_TEXT}</p>
      </section>

      <section aria-label="Totales" className="mt-5 grid gap-px bg-stone-200 sm:grid-cols-3">
        {[
          ["A. Encuestas completadas", num(st.total), qs ? "con los filtros actuales" : "en total"],
          ["Sin terminar", num(prog.incomplete), "no se guardó ninguna respuesta"],
          ["Terminan la encuesta", started ? `${Math.round((prog.completed / started) * 100)} %` : "–", `de ${num(started)} iniciadas`],
        ].map(([a, b, c]) => (
          <div key={a} className="bg-white p-5"><p className="text-sm text-graphite">{a}</p><p className="mt-1 font-serif text-4xl text-navy-900">{b}</p><p className="mt-1 text-xs text-graphite">{c}</p></div>
        ))}
      </section>

      {st.hidden ? (
        <p className="mt-8 border border-dashed border-stone-400 bg-white p-10 text-center text-graphite">
          {st.total === 0 ? "No hay respuestas con estos filtros." : `Los resultados se muestran a partir de ${MIN_GROUP} respuestas, para que nadie pueda ser identificado. Amplía los filtros.`}
        </p>
      ) : (
        <>
          <nav aria-label="Secciones" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-b border-stone-200 pb-3 text-sm">
            <a href="#territorio" className="text-blue-600 hover:underline">Territorio</a>
            {SECTIONS.map((x) => <a key={x.id} href={`#${x.id}`} className="text-blue-600 hover:underline">{x.title}</a>)}
            <a href="#comparar" className="text-blue-600 hover:underline">Comparar</a>
          </nav>

          <section id="territorio" className="mt-8 scroll-mt-6">
            <h2 className="font-serif text-2xl">B. Quiénes respondieron</h2>
            <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
              <BarList title="Por zona" base={st.total} unit="del total" note="clic para filtrar" items={st.zones.map((z) => ({ id: z.key, label: z.label, n: z.n, active: f.zone === Number(z.key), href: link({ zone: Number(z.key), neighborhood: undefined }) }))} />
              <div className="grid gap-4">
                <BarList title="Por edad" base={st.total} unit="del total" note="clic para filtrar" items={st.bands.map((b) => ({ id: b.key, label: `${b.label} años`, n: b.n, active: f.band === b.key, href: link({ band: b.key }) }))} />
                <div className="border border-stone-200 bg-white p-5 text-sm">
                  <p className="font-medium">Colonias con {MIN_GROUP} respuestas o más</p>
                  <ul className="mt-3 max-h-60 space-y-1.5 overflow-y-auto">
                    {st.neighborhoods.map((x) => <li key={`${x.zone}${x.name}`} className="flex justify-between gap-3"><a href={link({ zone: x.zone, neighborhood: x.name })} className="text-blue-600 hover:underline">{x.name} <span className="text-graphite">(zona {x.zone})</span></a><span className="tabular-nums">{x.n}</span></li>)}
                  </ul>
                  <p className="mt-3 text-xs text-graphite">{st.smallNeighborhoods.places ? `Otras ${st.smallNeighborhoods.places} colonias suman ${st.smallNeighborhoods.n} respuestas y no se detallan por privacidad.` : "No hay colonias con menos respuestas."}</p>
                </div>
              </div>
            </div>
          </section>

          {SECTIONS.map((x) => (
            <section key={x.id} id={x.id} className="mt-12 scroll-mt-6">
              <h2 className="font-serif text-2xl">{x.letter ? `${x.letter}. ` : ""}{x.title}</h2>
              <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">{x.questions.map(chart)}</div>
            </section>
          ))}

          <section id="comparar" className="mt-12 scroll-mt-6 space-y-4">
            <h2 className="font-serif text-2xl">Comparar por zona y edad</h2>
            <CrossTable segmentLabel="zona" options={cross} segments={seg(st.zones)} />
            <CrossTable segmentLabel="edad" options={cross} segments={seg(st.bands)} />
          </section>
        </>
      )}

      {prog.incomplete > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl">Dónde se detienen quienes no terminan</h2>
          <div className="mt-4 max-w-xl">
            <BarList title="Último paso completado" base={prog.incomplete} unit="de las incompletas" items={["Solo abrió la encuesta", "Datos personales", "Ubicación", ...STEPS.map((x) => x.title)].map((label, i) => ({ id: String(i), label, n: prog.byStep.find((b) => b.step === i)?.n ?? 0 })).filter((b) => b.n > 0)} />
          </div>
        </section>
      )}
    </div>
  );
}
