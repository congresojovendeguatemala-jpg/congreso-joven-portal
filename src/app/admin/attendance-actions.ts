"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireCapability } from "@/lib/auth";
import { audit } from "@/lib/audit";

const STATUSES = ["confirmado", "asistio", "cancelado"] as const;

/** Concluye la convocatoria: el formulario deja de aceptar confirmaciones (también en el servidor). */
export async function concludeRegistration(eventId: number, form: FormData) {
  const user = await requireCapability("events.manage");
  if (form.get("confirm") !== "on") redirect(`/admin/asistencia/${eventId}?error=${encodeURIComponent("Marca la casilla para confirmar que quieres concluir la convocatoria.")}`);
  await db.update(s.events).set({ registrationOpen: false, registrationClosedAt: new Date() }).where(eq(s.events.id, eventId));
  await audit(user.id, "registration.close", "events", eventId);
  revalidatePath(`/admin/asistencia/${eventId}`);
  redirect(`/admin/asistencia/${eventId}?ok=${encodeURIComponent("Convocatoria concluida: el formulario ya no acepta respuestas.")}`);
}

/** Reabre una convocatoria concluida. */
export async function reopenRegistration(eventId: number) {
  const user = await requireCapability("events.manage");
  await db.update(s.events).set({ registrationOpen: true, registrationClosedAt: null }).where(eq(s.events.id, eventId));
  await audit(user.id, "registration.reopen", "events", eventId);
  revalidatePath(`/admin/asistencia/${eventId}`);
  redirect(`/admin/asistencia/${eventId}?ok=${encodeURIComponent("Convocatoria reabierta: el formulario vuelve a aceptar respuestas.")}`);
}

export async function setRegistrationStatus(registrationId: number, eventId: number, form: FormData) {
  const user = await requireCapability("events.manage");
  const status = String(form.get("status") ?? "");
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) return;
  await db
    .update(s.eventRegistrations)
    .set({ status: status as (typeof STATUSES)[number], updatedAt: new Date() })
    .where(eq(s.eventRegistrations.id, registrationId));
  await audit(user.id, "registration.status", "event_registrations", registrationId, { status });
  revalidatePath(`/admin/asistencia/${eventId}`);
}
