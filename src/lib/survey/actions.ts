"use server";
import { headers } from "next/headers";
import { and, count, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { inCatalog, MIXCO, OTHER } from "./mixco-catalog";
import { ADULT_AGE, ageBand, NOTICE_VERSION, normalizePhone, QUESTIONS, STEPS, validateLocation, validateRegistration, type Answers, type Registration } from "./questions";
import { cryptoReady, encrypt, keyedHash, makeTicket, readTicket } from "./crypto";
import { purgeExpired, surveyAvailable, today } from "./config";

const MIN_SECONDS = 60;
const MAX_HOURS = 24;
/** Amplio a propósito: muchas personas comparten IP en redes móviles o en una jornada comunitaria. */
const LIMITS = { start: 120, submit: 40, request: 5 } as const;
const PER_PHONE = 4;

async function allowed(kind: keyof typeof LIMITS): Promise<boolean> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const r = s.surveyRate;
  const hour = sql`now() - interval '1 hour'`;
  const [row] = await db
    .insert(r)
    .values({ key: keyedHash("ip", `${kind}|${today()}|${ip}`), windowStart: new Date() })
    .onConflictDoUpdate({
      target: r.key,
      set: { hits: sql`case when ${r.windowStart} < ${hour} then 1 else ${r.hits} + 1 end`, windowStart: sql`case when ${r.windowStart} < ${hour} then now() else ${r.windowStart} end` },
    })
    .returning({ hits: r.hits });
  return row.hits <= LIMITS[kind];
}

async function human(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return true;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret, response: token }) });
  return ((await r.json()) as { success: boolean }).success;
}

export async function startSurvey(): Promise<{ ticket?: string; error?: string }> {
  if (!(await surveyAvailable())) return { error: "La encuesta no está abierta en este momento." };
  if (!(await allowed("start"))) return { error: "Hay muchas encuestas iniciadas desde esta conexión. Intente de nuevo en una hora." };
  const [p] = await db.insert(s.surveyProgress).values({ day: today() }).returning({ id: s.surveyProgress.id });
  return { ticket: makeTicket(p.id) };
}

/** Guarda solo el número de paso, nunca lo contestado. */
export async function trackStep(ticket: string, step: number): Promise<void> {
  const t = readTicket(ticket);
  if (!t || !Number.isInteger(step) || step < 0 || step > STEPS.length + 2) return;
  await db.update(s.surveyProgress).set({ lastStep: sql`greatest(${s.surveyProgress.lastStep}, ${step})` }).where(and(eq(s.surveyProgress.id, t.id), eq(s.surveyProgress.completed, false)));
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, max) : "");

/** Acepta solo preguntas y opciones del cuestionario; cualquier otra cosa se rechaza. */
function parseAnswers(raw: unknown): { closed: Answers; texts: { question: string; body: string }[] } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const a = raw as Record<string, unknown>;
  const closed: Answers = {};
  const texts: { question: string; body: string }[] = [];
  for (const q of QUESTIONS) {
    const v = a[q.id];
    if (q.kind === "text") {
      const body = clean(v, q.maxLength ?? 300);
      if (body) texts.push({ question: q.id, body });
      continue;
    }
    const ids = new Set(q.options!.map((x) => x.id));
    if (q.kind === "multi") {
      const list = Array.isArray(v) ? [...new Set(v)] : [];
      if (list.some((x) => typeof x !== "string" || !ids.has(x)) || (q.max && list.length > q.max)) return null;
      if (list.length) closed[q.id] = list as string[];
      if (q.otherText && list.includes("otro")) {
        const body = clean(a[`${q.id}__otro`], 120);
        if (body) texts.push({ question: `${q.id}__otro`, body });
      }
    } else if (v !== undefined && v !== "") {
      if (typeof v !== "string" || !ids.has(v)) return null;
      closed[q.id] = v;
    }
    if (q.required && !closed[q.id]?.length) return null;
  }
  if (!(closed.problemas as string[]).includes(closed.urgente as string)) return null;
  return { closed, texts };
}

export type SubmitInput = { ticket: string; website: string; turnstile?: string; registration: Registration; answers: Record<string, unknown>; consent: boolean; invitesConsent: boolean };
export type SubmitResult = { ok?: boolean; error?: string; duplicate?: boolean };

const INVALID = { error: "Algunas respuestas no son válidas. Revise la encuesta e intente de nuevo." };

export async function submitSurvey(input: SubmitInput): Promise<SubmitResult> {
  if (!input || typeof input !== "object" || input.website) return INVALID;
  if (!(await surveyAvailable())) return { error: "La encuesta ya no está recibiendo respuestas." };
  const t = readTicket(input.ticket);
  const age = t ? (Date.now() - t.startedAt) / 1000 : 0;
  if (!t || age > MAX_HOURS * 3600) return { error: "La sesión de la encuesta venció. Recargue la página e intente de nuevo." };
  if (age < MIN_SECONDS) return { error: "La encuesta se completó demasiado rápido. Revise sus respuestas y envíela en un momento." };
  if (!(await allowed("submit"))) return { error: "Se han enviado muchas encuestas desde esta conexión. Intente de nuevo en una hora." };
  if (!(await human(String(input.turnstile ?? "")))) return { error: "No se pudo verificar que es una persona." };
  if (input.consent !== true) return { error: "Debe aceptar el aviso de privacidad para enviar la encuesta." };

  const g = (input.registration ?? {}) as Partial<Registration>;
  const r: Registration = {
    name: clean(g.name, 121),
    age: clean(g.age, 4),
    email: clean(g.email, 161).toLowerCase(),
    phone: clean(g.phone, 30),
    zone: typeof g.zone === "number" ? g.zone : null,
    neighborhood: clean(g.neighborhood, 120),
    neighborhoodOther: clean(g.neighborhoodOther, 80),
    sector: clean(g.sector, 120),
    resident: g.resident === true,
  };
  const answers = parseAnswers(input.answers);
  if (!answers || Object.keys(validateRegistration(r)).length || Object.keys(validateLocation(r, answers.closed.residencia)).length) return INVALID;
  const zone = r.zone!;
  if (zone !== 0 && !MIXCO[zone]) return INVALID;
  if (r.neighborhood !== OTHER && !inCatalog(zone, r.neighborhood)) return INVALID;
  // Lo escrito a mano se guarda como «Otra: …» para poder revisarlo sin mezclarlo con el catálogo.
  const neighborhood = r.neighborhood === OTHER ? `Otra: ${r.neighborhoodOther}` : r.neighborhood;

  const emailHash = keyedHash("correo", r.email);
  const phoneHash = keyedHash("telefono", normalizePhone(r.phone)!);
  const [{ n }] = await db.select({ n: count() }).from(s.surveyContacts).where(eq(s.surveyContacts.phoneHash, phoneHash));
  if (n >= PER_PHONE) return { duplicate: true };

  const adult = Number(r.age) >= ADULT_AGE;
  const invites = adult && answers.closed.pa_invitaciones === "si" && input.invitesConsent === true;
  const base = { day: today(), zone, ageBand: ageBand(Number(r.age)) };

  const DUP = "encuesta-duplicada";
  try {
   await db.transaction(async (tx) => {
    // Cada ficha sirve una sola vez.
    const used = await tx.update(s.surveyProgress).set({ completed: true, lastStep: STEPS.length + 2 }).where(and(eq(s.surveyProgress.id, t.id), eq(s.surveyProgress.completed, false))).returning({ id: s.surveyProgress.id });
    // Reintento tras un corte de red: la primera vez ya se guardó todo.
    if (!used.length) return;
    const c = await tx
      .insert(s.surveyContacts)
      .values({
        month: today().slice(0, 7),
        emailHash,
        phoneHash,
        nameEnc: adult ? encrypt(r.name) : null,
        emailEnc: adult ? encrypt(r.email) : null,
        phoneEnc: adult ? encrypt(normalizePhone(r.phone)!) : null,
        sectorEnc: invites && r.sector ? encrypt(r.sector) : null,
        zone: invites ? zone : null,
        invites,
        network: invites && answers.closed.pa_red === "si",
        noticeVersion: NOTICE_VERSION,
      })
      .onConflictDoNothing({ target: s.surveyContacts.emailHash })
      .returning({ id: s.surveyContacts.id });
    if (!c.length) throw new Error(DUP); // deshace también el avance
    await tx.insert(s.surveyResponses).values({ ...base, neighborhood, answers: answers.closed });
    if (answers.texts.length) await tx.insert(s.surveyTexts).values(answers.texts.map((x) => ({ ...base, ...x })));
   });
  } catch (e) {
    if (e instanceof Error && e.message === DUP) return { duplicate: true };
    throw e;
  }
  await purgeExpired().catch(() => {});
  return { ok: true };
}

export type RequestState = { ok?: boolean; message?: string };
const KINDS = ["acceso", "correccion", "eliminacion", "retirar_invitaciones"];

export async function requestDataRights(_p: RequestState, form: FormData): Promise<RequestState> {
  if (String(form.get("website") ?? "")) return { message: "No se pudo enviar." };
  const email = clean(form.get("email"), 160).toLowerCase();
  const kind = String(form.get("kind") ?? "");
  if (!KINDS.includes(kind)) return { message: "Elija qué desea solicitar." };
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return { message: "Revise el correo electrónico." };
  if (!cryptoReady()) return { message: "El formulario no está disponible en este momento. Escriba a congresojovendeguatemala@gmail.com." };
  if (!(await allowed("request"))) return { message: "Ha enviado varias solicitudes seguidas. Intente de nuevo en una hora." };
  const message = clean(form.get("message"), 500);
  await db.insert(s.surveyDataRequests).values({ kind, emailEnc: encrypt(email), messageEnc: message ? encrypt(message) : null });
  return { ok: true };
}

