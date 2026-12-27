import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { today } from "@/lib/survey/config";
import { cryptoReady, decrypt } from "@/lib/survey/crypto";

/** Solo quienes autorizaron invitaciones. No incluye ninguna opinión. */
export async function GET() {
  const user = await getSessionUser();
  if (!user || !can(user.role, "survey.contacts") || !cryptoReady()) return new Response("No autorizado", { status: 401 });
  const rows = await db.select().from(s.surveyContacts).where(eq(s.surveyContacts.invites, true));
  await audit(user.id, "survey.contacts_export", "survey_contacts", undefined, { personas: rows.length });
  const data = rows.map((r) => [decrypt(r.nameEnc), decrypt(r.emailEnc), decrypt(r.phoneEnc).replace("+", ""), r.zone || "", decrypt(r.sectorEnc), r.network ? "Sí" : "No"]);
  data.sort((a, b) => String(a[0]).localeCompare(String(b[0]), "es"));
  return new Response(toCsv([["Nombre", "Correo", "Teléfono", "Zona", "Referencia", "Red de ciudadanos"], ...data]), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="invitaciones-mixco-${today()}.csv"`, "Cache-Control": "no-store" },
  });
}
