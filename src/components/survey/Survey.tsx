"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MIXCO, OTHER, ZONES } from "@/lib/survey/mixco-catalog";
import { ADULT_AGE, RESIDENCIA_Q, STEPS, validateLocation, validateRegistration, validateStep, zoneLabel, type Errors, type Question, type Registration } from "@/lib/survey/questions";
import { startSurvey, submitSurvey, trackStep } from "@/lib/survey/actions";
import { Choice, ErrorText, inputCls, LongText, shuffled } from "./fields";

type Values = Record<string, string | string[] | undefined>;
const EMPTY: Registration = { name: "", age: "", email: "", phone: "", zone: null, neighborhood: "", neighborhoodOther: "", sector: "", resident: false };
const DRAFT = "cj-encuesta-mixco";
const TOTAL = STEPS.length + 2;

const FIELDS: { name: "name" | "age" | "email" | "phone"; label: string; type: string; auto: string; mode?: "numeric" | "email" | "tel"; ph?: string }[] = [
  { name: "name", label: "Nombre completo", type: "text", auto: "name" },
  { name: "age", label: "Edad", type: "text", auto: "off", mode: "numeric" },
  { name: "email", label: "Correo electrónico", type: "email", auto: "email", mode: "email", ph: "nombre@correo.com" },
  { name: "phone", label: "Número de teléfono", type: "tel", auto: "tel", mode: "tel", ph: "0000 0000" },
];

const btn = "inline-flex min-h-13 items-center justify-center rounded-full px-7 text-base font-semibold transition disabled:opacity-60";

export function Survey({ open, seed: serverSeed }: { open: boolean; seed: number }) {
  // 0 = portada · 1 = datos · 2 = ubicación · 3… = preguntas · TOTAL + 1 = gracias
  const [step, setStep] = useState(0);
  const [seed, setSeed] = useState(serverSeed);
  const [ticket, setTicket] = useState("");
  const [reg, setReg] = useState<Registration>(EMPTY);
  const [vals, setVals] = useState<Values>({});
  const [consent, setConsent] = useState(false);
  const [invites, setInvites] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [website, setWebsite] = useState("");
  const [canResume, setCanResume] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);

  // Borrador solo en esta pestaña y sin nombre, correo ni teléfono.
  useEffect(() => {
    try {
      setCanResume(!!sessionStorage.getItem(DRAFT));
    } catch {}
  }, []);
  useEffect(() => {
    if (step < 1 || step > TOTAL) return;
    try {
      const { zone, neighborhood, neighborhoodOther, resident } = reg;
      sessionStorage.setItem(DRAFT, JSON.stringify({ step, seed, ticket, vals, loc: { zone, neighborhood, neighborhoodOther, resident } }));
    } catch {}
  }, [step, seed, ticket, vals, reg]);
  useEffect(() => {
    if (step === 0) return;
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [step]);

  const set = (id: string, v: string | string[] | undefined) => {
    setVals((p) => {
      const n = { ...p, [id]: v };
      if (id === "problemas" && n.urgente && !(v as string[]).includes(n.urgente as string)) n.urgente = undefined;
      return n;
    });
    setErrors((e) => ({ ...e, [id]: "" }));
  };
  const setR = (patch: Partial<Registration>) => {
    setReg((p) => ({ ...p, ...patch }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, ""])) }));
  };

  async function start(resume: boolean) {
    if (!consent) return setErrors({ consent: "Para comenzar, acepte el aviso de privacidad." });
    setBusy(true);
    setFail("");
    try {
      if (resume) {
        const d = JSON.parse(sessionStorage.getItem(DRAFT)!);
        setSeed(d.seed);
        setVals(d.vals);
        setReg((r) => ({ ...r, ...d.loc }));
        setTicket(d.ticket);
      } else if (!ticket) {
        const r = await startSurvey();
        if (!r.ticket) return setFail(r.error ?? "No se pudo iniciar.");
        setTicket(r.ticket);
      }
      setStep(1);
    } catch {
      setFail("No se pudo iniciar. Revise su conexión e intente de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const minor = /^\d+$/.test(reg.age) && Number(reg.age) < ADULT_AGE;
  const current = step >= 3 ? STEPS[step - 3] : undefined;

  function check(): Errors {
    if (step === 1) return validateRegistration(reg);
    if (step === 2) return validateLocation(reg, vals.residencia);
    return current ? validateStep(current, vals as Record<string, string | string[]>) : {};
  }

  async function next() {
    const e = check();
    const bad = Object.keys(e);
    setErrors(e);
    if (bad.length) {
      const el = document.getElementById(`q-${bad[0]}`);
      el?.scrollIntoView({ block: "center" });
      (el?.matches("input,select") ? el : el?.querySelector<HTMLElement>("input,select"))?.focus({ preventScroll: true });
      return;
    }
    if (step === 1) setVals((p) => (minor ? { ...p, pa_invitaciones: "no" } : p));
    if (step < TOTAL) {
      void trackStep(ticket, step).catch(() => {});
      return setStep(step + 1);
    }
    setBusy(true);
    setFail("");
    try {
      const r = await submitSurvey({ ticket, website, registration: reg, answers: vals, consent, invitesConsent: invites });
      if (r.error) return setFail(r.error);
      setDuplicate(!!r.duplicate);
      try {
        sessionStorage.removeItem(DRAFT);
      } catch {}
      setReg(EMPTY);
      setVals({});
      setStep(TOTAL + 1);
    } catch {
      setFail("No se pudo enviar. Sus respuestas siguen aquí: revise su conexión e intente de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  if (step === 0)
    return (
      <Intro open={open} consent={consent} setConsent={(v) => { setConsent(v); setErrors({}); }} error={errors.consent} fail={fail} busy={busy} canResume={canResume} onStart={start} />
    );
  if (step > TOTAL) return <Done duplicate={duplicate} />;

  const title = step === 1 ? "Cuéntenos sobre usted" : step === 2 ? "¿Dónde vive?" : current!.title;
  const pct = Math.round((step / (TOTAL + 1)) * 100);
  const last = step === TOTAL;

  return (
    <div className="min-h-svh bg-paper">
      <div className="bg-ink pb-6 pt-24 text-white md:pt-28">
        <div className="mx-auto max-w-3xl px-5">
          <div className="flex items-baseline justify-between gap-4 text-sm text-blue-100/80">
            <p>Encuesta Ciudadana de Mixco</p>
            <p className="tabular-nums">Paso {step} de {TOTAL}</p>
          </div>
          <div role="progressbar" aria-label="Avance de la encuesta" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-glow-strong transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
        className="mx-auto max-w-3xl px-5 pb-32 pt-10"
      >
        <h1 ref={top} tabIndex={-1} className="font-serif text-3xl leading-tight text-ink outline-none md:text-4xl">{title}</h1>
        {step === 1 && <p className="mt-3 max-w-xl text-graphite">Sus datos se guardan cifrados y separados de sus opiniones. No pedimos DPI.</p>}
        {step === 2 && <p className="mt-3 max-w-xl text-graphite">Así sabremos qué necesita cada zona del municipio.</p>}
        {current?.intro && <p className="mt-3 max-w-xl text-graphite">{current.intro}</p>}

        <div className="mt-9 space-y-11">
          {step === 1 && (
            <div className="grid gap-6 sm:grid-cols-[1fr_9rem]">
              {FIELDS.map((f) => (
                <div key={f.name} className={f.name === "email" || f.name === "phone" ? "sm:col-span-2" : ""}>
                  <label htmlFor={`q-${f.name}`} className="mb-2 block font-medium text-ink">{f.label}</label>
                  <input id={`q-${f.name}`} type={f.type} autoComplete={f.auto} inputMode={f.mode} placeholder={f.ph} maxLength={f.name === "age" ? 3 : 160} value={reg[f.name]} onChange={(e) => setR({ [f.name]: e.target.value })} aria-invalid={!!errors[f.name]} aria-describedby={errors[f.name] ? `e-${f.name}` : undefined} className={inputCls} />
                  <ErrorText id={`e-${f.name}`}>{errors[f.name]}</ErrorText>
                </div>
              ))}
              {minor && <p className="rounded-xl bg-blue-100 p-4 text-sm text-navy-900 sm:col-span-2">Por ser menor de edad, no conservaremos su nombre, correo ni teléfono, y no le enviaremos invitaciones. Su opinión sí cuenta.</p>}
            </div>
          )}

          {step === 2 && <Location reg={reg} setR={setR} errors={errors} residencia={vals.residencia} setResidencia={(v) => set("residencia", v)} />}

          {current?.questions.map((q, i) => {
            const head = q.group && q.group !== current.questions[i - 1]?.group ? q.group : null;
            const picked = q.from ? ((vals[q.from] as string[]) ?? []) : null;
            if (picked && picked.length === 0) return null;
            if (minor && q.id === "pa_invitaciones") return null;
            return (
              <div key={q.id} className="space-y-6">
                {head && <h2 className="eyebrow border-b border-stone-200 pb-2 text-blue-600">{head}</h2>}
                {q.kind === "text" ? (
                  <LongText q={q} value={(vals[q.id] as string) ?? ""} onChange={(v) => set(q.id, v)} />
                ) : (
                  <Choice q={q} options={optionsFor(q, picked, seed)} value={vals[q.id]} onChange={(v) => set(q.id, v)} other={vals[`${q.id}__otro`] as string} onOther={(v) => set(`${q.id}__otro`, v)} error={errors[q.id]} />
                )}
                {q.id === "pa_invitaciones" && vals.pa_invitaciones === "si" && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-600/40 bg-blue-100/60 p-4 text-[0.95rem]">
                    <input type="checkbox" checked={invites} onChange={(e) => setInvites(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-blue-600" />
                    <span>
                      Autorizo a Congreso Joven a usar mi nombre, correo, teléfono y zona para enviarme invitaciones. Este permiso no depende de mis respuestas y puedo retirarlo cuando quiera.
                      {!invites && <span className="mt-1 block text-sm text-graphite">Sin esta autorización no recibirá invitaciones.</span>}
                    </span>
                  </label>
                )}
              </div>
            );
          })}
        </div>

        {/* Campo trampa para programas automáticos */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>Sitio web <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        </div>

        {fail && <p role="alert" className="mt-8 rounded-xl border border-rose-600/40 bg-rose-50 p-4 text-rose-800">{fail}</p>}

        <div className="mt-12 flex flex-col-reverse gap-3 border-t border-stone-200 pt-6 sm:flex-row sm:justify-between">
          <button type="button" onClick={() => { setErrors({}); setFail(""); setStep(step - 1); }} className={`${btn} border border-stone-400 bg-white text-ink hover:border-ink`}>Regresar</button>
          <button type="submit" disabled={busy} className={`${btn} bg-blue-600 text-white hover:bg-navy-800`}>{last ? (busy ? "Enviando…" : "Enviar mi opinión") : "Continuar"}</button>
        </div>
      </form>
    </div>
  );
}

function optionsFor(q: Question, picked: string[] | null, seed: number) {
  const base = picked ? q.options!.filter((x) => picked.includes(x.id)) : q.options!;
  return q.shuffle ? shuffled(base, seed, q.id) : picked ? shuffled(base, seed, q.from!) : base;
}

function Location({ reg, setR, errors, residencia, setResidencia }: { reg: Registration; setR: (p: Partial<Registration>) => void; errors: Errors; residencia: Values[string]; setResidencia: (v: string | string[] | undefined) => void }) {
  const [unknown, setUnknown] = useState(reg.zone === 0);
  // «No sé mi zona»: se muestra todo el catálogo y la colonia elegida indica la zona.
  const all = useMemo(() => ZONES.flatMap((z) => MIXCO[z].map((n) => ({ z, n }))).sort((a, b) => a.n.localeCompare(b.n, "es", { numeric: true })), []);
  const isOther = reg.neighborhood === OTHER;
  return (
    <>
      <fieldset id="q-zone">
        <legend className="font-serif text-xl text-ink md:text-2xl">¿En qué zona de Mixco vive?</legend>
        <div className="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
          {[...ZONES, 0].map((z) => {
            const on = z === 0 ? unknown : !unknown && reg.zone === z;
            return (
              <label key={z} className={`flex min-h-14 cursor-pointer items-center justify-center rounded-xl border px-2 text-center font-semibold transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-500/30 ${z === 0 ? "col-span-4 text-[0.95rem] sm:col-span-6" : "text-lg"} ${on ? "border-blue-600 bg-blue-600 text-white" : "border-stone-400/60 bg-white text-ink hover:border-blue-600"}`}>
                <input type="radio" name="zone" className="sr-only" checked={on} onChange={() => { setUnknown(z === 0); setR({ zone: z, neighborhood: "", neighborhoodOther: "" }); }} />
                {z === 0 ? "No sé mi zona" : <><span className="sr-only">Zona </span>{z}</>}
              </label>
            );
          })}
        </div>
        <ErrorText id="e-zone">{errors.zone}</ErrorText>
      </fieldset>

      {reg.zone !== null && (
        <div>
          <label htmlFor="q-neighborhood" className="font-serif text-xl text-ink md:text-2xl">¿En qué colonia, residencial o barrio?</label>
          <select
            id="q-neighborhood"
            className={`${inputCls} mt-4`}
            aria-invalid={!!errors.neighborhood}
            value={reg.neighborhood === "" ? "" : isOther ? OTHER : `${reg.zone}|${reg.neighborhood}`}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "" || v === OTHER) return setR({ neighborhood: v, ...(unknown ? { zone: 0 } : {}) });
              const i = v.indexOf("|");
              setR({ zone: Number(v.slice(0, i)), neighborhood: v.slice(i + 1), neighborhoodOther: "" });
            }}
          >
            <option value="">Elija una opción…</option>
            <option value={OTHER}>Otra (escribir el nombre)</option>
            {unknown ? all.map(({ z, n }) => <option key={`${z}${n}`} value={`${z}|${n}`}>{n} — zona {z}</option>) : MIXCO[reg.zone]?.map((n) => <option key={n} value={`${reg.zone}|${n}`}>{n}</option>)}
          </select>
          {unknown && reg.zone > 0 && <p className="mt-2 text-sm text-graphite">Según el catálogo oficial, corresponde a la {zoneLabel(reg.zone).toLowerCase()}.</p>}
          {isOther && <input aria-label="Nombre de su colonia, residencial o barrio" placeholder="Nombre de su colonia, residencial o barrio" maxLength={80} value={reg.neighborhoodOther} onChange={(e) => setR({ neighborhoodOther: e.target.value, neighborhood: OTHER })} className={`${inputCls} mt-3`} />}
          <ErrorText id="e-neighborhood">{errors.neighborhood}</ErrorText>
          <label htmlFor="q-sector" className="mb-2 mt-6 block font-medium text-ink">Sector o referencia <span className="font-normal text-graphite">(opcional)</span></label>
          <input id="q-sector" value={reg.sector} maxLength={120} onChange={(e) => setR({ sector: e.target.value })} className={inputCls} placeholder="Por ejemplo: sector 3, cerca del parque" />
          <p className="mt-1.5 text-sm text-graphite">Solo se guarda si autoriza recibir invitaciones.</p>
        </div>
      )}

      <Choice q={RESIDENCIA_Q} options={RESIDENCIA_Q.options!} value={residencia} onChange={setResidencia} error={errors.residencia} />

      <div id="q-resident">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-400/60 bg-white p-4">
          <input type="checkbox" checked={reg.resident} onChange={(e) => setR({ resident: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-blue-600" />
          <span>Declaro que resido en el municipio de Mixco.</span>
        </label>
        <ErrorText id="e-resident">{errors.resident}</ErrorText>
      </div>
    </>
  );
}

function Intro({ open, consent, setConsent, error, fail, busy, canResume, onStart }: { open: boolean; consent: boolean; setConsent: (v: boolean) => void; error?: string; fail: string; busy: boolean; canResume: boolean; onStart: (resume: boolean) => void }) {
  return (
    <section className="relative flex min-h-svh items-center overflow-hidden bg-ink pb-16 pt-28 text-white md:pt-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_10%,rgba(59,106,224,0.35),transparent_60%)]" />
      <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 md:px-8 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div>
          <h1 className="font-serif text-[2.6rem] leading-[1.05] md:text-6xl">Encuesta Ciudadana de Mixco</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-blue-100/85 md:text-xl">Tu opinión importa. Construyamos el futuro de nuestro municipio.</p>
          <p className="mt-6 text-blue-100/75">Para residentes de Mixco. Toma entre 5 y 8 minutos.</p>
        </div>
        <div className="rounded-2xl bg-white p-6 text-ink md:p-8">
          {open ? (
            <>
              <h2 className="font-serif text-2xl">Antes de comenzar</h2>
              <ul className="mt-4 space-y-3 text-[0.98rem] text-graphite">
                <li>Participar es voluntario. Puede dejar en blanco la mayoría de preguntas y salir en cualquier momento.</li>
                <li>Su nombre y contacto se guardan cifrados y <strong className="text-ink">separados de sus opiniones</strong>, sin una clave que los una.</li>
                <li>Los resultados se analizan en grupo y no se publican datos personales.</li>
                <li>Congreso Joven es apartidista: no apoya ni rechaza a ninguna persona o partido.</li>
              </ul>
              <label className="mt-6 flex cursor-pointer items-start gap-3 border-t border-stone-200 pt-5 text-[0.98rem]">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={!!error} className="mt-0.5 size-5 shrink-0 accent-blue-600" />
                <span>
                  He leído el <Link href="/encuesta-mixco/privacidad" target="_blank" className="font-medium text-blue-600 underline underline-offset-2">aviso de privacidad</Link> y acepto participar, incluidas preguntas de opinión política.
                </span>
              </label>
              <ErrorText id="e-consent">{error}</ErrorText>
              {fail && <p role="alert" className="mt-4 text-sm font-medium text-rose-700">{fail}</p>}
              <button type="button" disabled={busy} onClick={() => onStart(false)} className={`${btn} mt-6 w-full bg-blue-600 text-white hover:bg-navy-800`}>{busy ? "Abriendo…" : "Comenzar la encuesta"}</button>
              {canResume && <button type="button" disabled={busy} onClick={() => onStart(true)} className={`${btn} mt-3 w-full border border-stone-400 text-ink hover:border-ink`}>Continuar donde me quedé</button>}
            </>
          ) : (
            <>
              <h2 className="font-serif text-2xl">La encuesta no está abierta</h2>
              <p className="mt-3 text-graphite">En este momento no se reciben respuestas. Gracias por su interés en Mixco.</p>
              <Link href="/participa" className={`${btn} mt-6 bg-blue-600 text-white hover:bg-navy-800`}>Otras formas de participar</Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Done({ duplicate }: { duplicate: boolean }) {
  return (
    <section className="flex min-h-svh items-center bg-ink px-5 py-32 text-white">
      <div className="mx-auto max-w-2xl text-center" role="status">
        <h1 className="font-serif text-4xl leading-tight md:text-5xl">{duplicate ? "Ya tenemos una encuesta con estos datos" : "¡Gracias por participar!"}</h1>
        <p className="mt-6 text-lg leading-relaxed text-blue-100/85">
          {duplicate ? "Cada persona puede participar una sola vez, por eso no se guardó este segundo envío." : "Tu opinión forma parte del diagnóstico ciudadano de Mixco."}
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/" className={`${btn} bg-white text-ink hover:bg-glow`}>Conocer Congreso Joven</Link>
          <Link href="/encuesta-mixco/privacidad#derechos" className={`${btn} border border-white/40 hover:border-white`}>Mis datos personales</Link>
        </div>
      </div>
    </section>
  );
}
