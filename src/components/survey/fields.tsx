"use client";
import type { Opt, Question } from "@/lib/survey/questions";

export const inputCls =
  "w-full rounded-xl border border-stone-400/70 bg-white px-4 py-3.5 text-base text-ink outline-none transition placeholder:text-graphite/50 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/15 aria-[invalid=true]:border-rose-600";

export function ErrorText({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={id} role="alert" className="mt-2 text-sm font-medium text-rose-700">
      {children}
    </p>
  ) : null;
}

/** Orden aleatorio, estable durante la sesión y distinto por pregunta. */
export function shuffled(opts: Opt[], seed: number, key: string): Opt[] {
  let h = seed ^ 0x9e3779b9;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995);
  const rnd = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const a = opts.filter((x) => !x.last);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return [...a, ...opts.filter((x) => x.last)];
}

export function Choice({
  q,
  options,
  value,
  onChange,
  other,
  onOther,
  error,
}: {
  q: Question;
  options: Opt[];
  value: string | string[] | undefined;
  onChange: (v: string | string[] | undefined) => void;
  other?: string;
  onOther?: (v: string) => void;
  error?: string;
}) {
  const multi = q.kind === "multi";
  const list = Array.isArray(value) ? value : value ? [value] : [];
  const full = multi && !!q.max && list.length >= q.max;
  const toggle = (id: string) => {
    if (!multi) return onChange(id);
    if (list.includes(id)) return onChange(list.filter((x) => x !== id));
    if (!full) onChange([...list, id]);
  };
  return (
    <fieldset id={`q-${q.id}`} aria-describedby={error ? `e-${q.id}` : undefined} className="scroll-mt-32">
      <legend className="font-serif text-xl leading-snug text-ink md:text-2xl">
        {q.text}
        {q.required && <span className="sr-only"> (obligatoria)</span>}
      </legend>
      {(q.hint || (multi && q.max)) && (
        <p className="mt-1.5 text-sm text-graphite" aria-live="polite">
          {q.hint}
          {multi && q.max ? <span className="ml-1 font-semibold text-blue-600">{list.length} de {q.max}</span> : null}
        </p>
      )}
      <div className={`mt-4 grid gap-2.5 ${options.length > 3 || options.some((x) => x.label.length > 28) ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        {options.map((x) => {
          const on = list.includes(x.id);
          const off = full && !on;
          return (
            <label
              key={x.id}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[0.98rem] leading-snug transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-500/30 ${
                on ? "border-blue-600 bg-blue-100 font-semibold text-navy-900" : off ? "cursor-not-allowed border-stone-200 bg-stone-100 text-graphite/60" : "border-stone-400/60 bg-white text-ink hover:border-blue-600"
              }`}
            >
              <input
                type={multi ? "checkbox" : "radio"}
                name={q.id}
                checked={on}
                disabled={off}
                onChange={() => toggle(x.id)}
                className="sr-only"
              />
              <span aria-hidden className={`grid size-5 shrink-0 place-items-center border-2 ${multi ? "rounded-md" : "rounded-full"} ${on ? "border-blue-600 bg-blue-600 text-white" : "border-stone-400"}`}>
                {on && <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M2.5 6.5l2.4 2.4 4.6-5.3" /></svg>}
              </span>
              {x.label}
            </label>
          );
        })}
      </div>
      {q.otherText && list.includes("otro") && onOther && (
        <input aria-label="Escriba cuál" placeholder="Escriba cuál" maxLength={120} value={other ?? ""} onChange={(e) => onOther(e.target.value)} className={`${inputCls} mt-3`} />
      )}
      {!q.required && !multi && list.length > 0 && (
        <button type="button" onClick={() => onChange(undefined)} className="mt-2 text-sm text-graphite underline underline-offset-2 hover:text-ink">
          Borrar respuesta
        </button>
      )}
      <ErrorText id={`e-${q.id}`}>{error}</ErrorText>
    </fieldset>
  );
}

export function LongText({ q, value, onChange }: { q: Question; value: string; onChange: (v: string) => void }) {
  const max = q.maxLength ?? 300;
  return (
    <div>
      <label htmlFor={`q-${q.id}`} className="font-serif text-xl leading-snug text-ink md:text-2xl">{q.text}</label>
      <p className="mt-1.5 text-sm text-graphite">{q.hint ? `${q.hint} ` : ""}Opcional. Por favor, no escriba nombres ni datos personales.</p>
      <textarea id={`q-${q.id}`} rows={max > 300 ? 5 : 3} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} mt-3 resize-y`} />
      <p className="mt-1 text-right text-xs tabular-nums text-graphite">{value.length} / {max}</p>
    </div>
  );
}
