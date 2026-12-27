import Link from "next/link";
import { requireCapability } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { FilterBar } from "@/components/admin/survey/FilterBar";
import { MIN_GROUP, TEXT_QUESTIONS } from "@/lib/survey/questions";
import { filterQuery, getTexts, parseFilters } from "@/lib/survey/stats";
import { deleteText, setTextHidden } from "../../../survey-actions";

const PER = 40;

export default async function Abiertas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCapability("survey.results");
  const sp = await searchParams;
  const f = parseFilters(sp);
  const q = TEXT_QUESTIONS.some((x) => x.id === sp.pregunta) ? String(sp.pregunta) : "cambio";
  const hidden = sp.ocultas === "1";
  const page = Math.max(1, Number(sp.pagina) || 1);
  const t = await getTexts(f, { question: q, hidden, limit: PER, offset: (page - 1) * PER });
  const url = (p: Record<string, string>) => `/admin/encuesta/abiertas?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(filterQuery(f))), pregunta: q, ...(hidden ? { ocultas: "1" } : {}), ...p })}`;
  return (
    <div className="max-w-5xl">
      <h1 className="font-serif text-3xl">Respuestas abiertas</h1>
      <p className="mt-1 max-w-2xl text-sm text-graphite">Se guardan sueltas: no indican quién las escribió ni qué más contestó esa persona. Oculta las que mencionen datos personales o contengan insultos.</p>
      <div className="mt-6"><FilterBar value={f} withNeighborhood={false} extra={{ pregunta: q }} /></div>
      <ul className="mt-6 flex flex-wrap gap-2 text-sm">
        {TEXT_QUESTIONS.map((x) => <li key={x.id}><Link href={url({ pregunta: x.id })} className={`block border px-3 py-1.5 ${x.id === q ? "border-navy-900 bg-navy-900 text-white" : "border-stone-200 bg-white hover:border-blue-500"}`}>{x.text}</Link></li>)}
      </ul>
      <div className="mt-6 flex items-center justify-between text-sm">
        <p className="text-graphite">{t.suppressed ? "" : `${t.total} ${hidden ? "ocultas" : "respuestas"}`}</p>
        <Link href={hidden ? `/admin/encuesta/abiertas?pregunta=${q}` : url({ ocultas: "1" })} className="text-blue-600 underline underline-offset-2">{hidden ? "Ver visibles" : "Ver ocultas"}</Link>
      </div>
      {t.suppressed ? (
        <p className="mt-4 border border-dashed border-stone-400 bg-white p-8 text-center text-sm text-graphite">Se muestran a partir de {MIN_GROUP} encuestas, para que nadie pueda ser identificado.</p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-200 border border-stone-200 bg-white">
          {t.rows.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-6 p-4">
              <p className="whitespace-pre-wrap break-words">{x.body}</p>
              <div className="flex shrink-0 gap-4 text-sm">
                <form action={setTextHidden.bind(null, x.id, !x.hidden)}><button className="text-graphite underline underline-offset-2 hover:text-ink">{x.hidden ? "Mostrar" : "Ocultar"}</button></form>
                {x.hidden && can(user.role, "survey.manage") && <form action={deleteText.bind(null, x.id)}><button className="text-rose-700 underline underline-offset-2">Eliminar para siempre</button></form>}
              </div>
            </li>
          ))}
          {t.rows.length === 0 && <li className="p-8 text-center text-sm text-graphite">No hay respuestas.</li>}
        </ul>
      )}
      {t.total > PER && (
        <div className="mt-4 flex justify-between text-sm">
          {page > 1 ? <Link href={url({ pagina: String(page - 1) })} className="text-blue-600">Anteriores</Link> : <span />}
          {page * PER < t.total && <Link href={url({ pagina: String(page + 1) })} className="text-blue-600">Siguientes</Link>}
        </div>
      )}
    </div>
  );
}
