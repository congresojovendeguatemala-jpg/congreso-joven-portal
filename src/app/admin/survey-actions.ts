"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireCapability } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { SURVEY_KEY } from "@/lib/survey/config";

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

export async function setSurveyOpen(open: boolean) {
  const user = await requireCapability("survey.manage");
  const value = { open };
  await db.insert(s.settings).values({ key: SURVEY_KEY, value }).onConflictDoUpdate({ target: s.settings.key, set: { value } });
  await audit(user.id, open ? "survey.open" : "survey.close", "survey", "mixco");
  revalidatePath("/admin/encuesta");
}

export async function setTextHidden(id: string, hidden: boolean) {
  const user = await requireCapability("survey.results");
  if (!isId(id)) return;
  await db.update(s.surveyTexts).set({ hidden }).where(eq(s.surveyTexts.id, id));
  await audit(user.id, hidden ? "survey.text_hide" : "survey.text_show", "survey_texts", id);
  revalidatePath("/admin/encuesta/abiertas");
}

/** Borrado definitivo, para textos que contienen datos personales. */
export async function deleteText(id: string) {
  const user = await requireCapability("survey.manage");
  if (!isId(id)) return;
  await db.delete(s.surveyTexts).where(eq(s.surveyTexts.id, id));
  await audit(user.id, "survey.text_delete", "survey_texts", id);
  revalidatePath("/admin/encuesta/abiertas");
}

export async function withdrawInvites(id: string) {
  const user = await requireCapability("survey.contacts");
  if (!isId(id)) return;
  await db.update(s.surveyContacts).set({ invites: false, network: false, zone: null, sectorEnc: null }).where(eq(s.surveyContacts.id, id));
  await audit(user.id, "survey.invites_withdraw", "survey_contacts", id);
  redirect(`/admin/encuesta/contactos?ok=${encodeURIComponent("La persona ya no recibirá invitaciones.")}`);
}

export async function deleteContact(id: string, form: FormData) {
  const user = await requireCapability("survey.contacts");
  if (!isId(id)) return;
  if (form.get("confirm") !== "on") redirect(`/admin/encuesta/contactos?error=${encodeURIComponent("Marca la casilla para confirmar la eliminación.")}`);
  await db.delete(s.surveyContacts).where(eq(s.surveyContacts.id, id));
  await audit(user.id, "survey.contact_delete", "survey_contacts", id);
  redirect(`/admin/encuesta/contactos?ok=${encodeURIComponent("Datos de contacto eliminados.")}`);
}

export async function resolveRequest(id: string) {
  const user = await requireCapability("survey.contacts");
  if (!isId(id)) return;
  await db.update(s.surveyDataRequests).set({ status: "resuelta", resolvedAt: new Date() }).where(eq(s.surveyDataRequests.id, id));
  await audit(user.id, "survey.request_resolve", "survey_data_requests", id);
  revalidatePath("/admin/encuesta/contactos");
}
