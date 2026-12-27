import "server-only";
import { db, schema as s } from "@/db";
import { and, eq, lt, sql } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { cryptoReady } from "./crypto";
import { RETENTION } from "./questions";

export const SURVEY_KEY = "survey.mixco";
export type SurveyConfig = { open: boolean };

export async function getSurveyConfig(): Promise<SurveyConfig> {
  const v = await getSettings<{ [SURVEY_KEY]: SurveyConfig }>([SURVEY_KEY]);
  return { open: v[SURVEY_KEY]?.open ?? true };
}
/** Abierta para el público: habilitada en el panel y con la clave de cifrado configurada. */
export const surveyAvailable = async () => cryptoReady() && (await getSurveyConfig()).open;

/** Fecha de hoy en Guatemala (AAAA-MM-DD). */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala" }).format(new Date());

/** Mes (AAAA-MM) de hace `n` meses. */
function monthsAgo(n: number) {
  const [y, m] = today().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7);
}

/** Aplica la política de conservación. Se ejecuta al recibir encuestas y al abrir el panel de contactos. */
export async function purgeExpired(): Promise<number> {
  const c = s.surveyContacts;
  const a = await db.delete(c).where(and(eq(c.invites, false), lt(c.month, monthsAgo(RETENTION.withoutInvites)))).returning({ id: c.id });
  const b = await db.delete(c).where(and(eq(c.invites, true), lt(c.month, monthsAgo(RETENTION.withInvites)))).returning({ id: c.id });
  await db.delete(s.surveyRate).where(lt(s.surveyRate.windowStart, sql`now() - interval '1 day'`));
  await db.delete(s.surveyDataRequests).where(and(eq(s.surveyDataRequests.status, "resuelta"), lt(s.surveyDataRequests.resolvedAt, sql`now() - interval '12 months'`)));
  return a.length + b.length;
}
