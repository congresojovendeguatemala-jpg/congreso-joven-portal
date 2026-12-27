import { count, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireCapability } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { purgeExpired } from "@/lib/survey/config";
import { cryptoReady, decrypt, keyedHash } from "@/lib/survey/crypto";
import { RETENTION, zoneLabel } from "@/lib/survey/questions";
import { fmtDate } from "@/lib/format";
import { deleteContact, resolveRequest, withdrawInvites } from "../../../survey-actions";

const KIND: Record<string, string> = { acceso: "Saber qué datos se conservan", correccion: "Corregir datos", eliminacion: "Eliminar datos", retirar_invitaciones: "Dejar de recibir invitaciones" };

export default async function Contactos({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireCapability("survey.contacts");
  const sp = await searchParams;
  if (!cryptoReady()) return <p>Falta configurar SURVEY_ENC_KEY.</p>;
  await purgeExpired();
  return <Body userId={user.id} ok={sp.ok} error={sp.error} />;
}

async function Body({ userId, ok, error }: { userId: string; ok?: string; error?: string }) {
  const c = s.surveyContacts;
  const [invited, [{ total }], requests] = await Promise.all([
    db.select().from(c).where(eq(c.invites, true)).orderBy(c.id),
    db.select({ total: count() }).from(c),
    db.select().from(s.surveyDataRequests).orderBy(sql`${s.surveyDataRequests.status} = 'resuelta'`, s.surveyDataRequests.createdAt),
  ]);
  const people = invited.map((x) => ({ id: x.id, name: decrypt(x.nameEnc), email: decrypt(x.emailEnc), phone: decrypt(x.phoneEnc), sector: decrypt(x.sectorEnc), zone: x.zone, network: x.network }));
  people.sort((a, b) => a.name.localeCompare(b.name, "es"));

  // Para atender solicitudes: ¿ese correo tiene datos guardados?
  const matches = new Map<string, string>();
  const pend = requests.filter((r) => r.status !== "resuelta").map((r) => ({ ...r, email: decrypt(r.emailEnc) }));
  for (const r of pend) {
    const [m] = await db.select({ id: c.id }).from(c).where(eq(c.emailHash, keyedHash("correo", r.email)));
    if (m) matches.set(r.id, m.id);
  }
  await audit(userId, "survey.contacts_view", "survey_contacts", undefined, { personas: people.length });

  const del = (id: string) => (
    <form action={deleteContact.bind(null, id)} className="flex items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" name="confirm" className="accent-blue-600" />Confirmar</label>
      <button className="text-rose-700 underline underline-offset-2">Eliminar datos</button>
    </form>
  );

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Contactos y solicitudes</h1>
          <p className="mt-1 max-w-2xl text-sm text-graphite">Solo personas que autorizaron recibir invitaciones. Aquí no se muestran opiniones y no hay forma de consultarlas por persona. Cada visita a esta página queda registrada en Auditoría.</p>
        </div>
        {people.length > 0 && <a href="/admin/encuesta/contactos/csv" className="border border-stone-400 bg-white px-3.5 py-2 text-sm font-medium hover:border-ink">Exportar CSV</a>}
      </div>
      {ok && <p role="status" className="mt-5 border border-emerald-700/30 bg-emerald-50 p-3 text-sm text-emerald-900">{ok}</p>}
      {error && <p role="alert" className="mt-5 border border-rose-600/40 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <h2 className="mt-9 font-serif text-2xl">Solicitudes sobre datos personales</h2>
      <ul className="mt-3 divide-y divide-stone-200 border border-stone-200 bg-white text-sm">
        {pend.map((r) => {
          const id = matches.get(r.id);
          return (
            <li key={r.id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="font-medium">{KIND[r.kind] ?? r.kind}</p>
                <p className="text-graphite">{r.email} · {fmtDate(r.createdAt, { dateStyle: "medium" })}</p>
                {r.messageEnc && <p className="mt-1 whitespace-pre-wrap">{decrypt(r.messageEnc)}</p>}
                <p className="mt-1 text-xs text-graphite">{id ? "Hay datos guardados con este correo. Antes de actuar, confirma por correo que la solicitud es de esa persona." : "No hay datos guardados con este correo."}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {id && r.kind === "retirar_invitaciones" && <form action={withdrawInvites.bind(null, id)}><button className="text-blue-600 underline underline-offset-2">Retirar de invitaciones</button></form>}
                {id && r.kind === "eliminacion" && del(id)}
                <form action={resolveRequest.bind(null, r.id)}><button className="border border-stone-400 px-3 py-1.5 hover:border-ink">Marcar como resuelta</button></form>
              </div>
            </li>
          );
        })}
        {pend.length === 0 && <li className="p-6 text-graphite">No hay solicitudes pendientes.</li>}
      </ul>

      <h2 className="mt-10 font-serif text-2xl">Personas que quieren invitaciones ({people.length})</h2>
      <p className="mt-1 text-sm text-graphite">Hay {total} registros de contacto en total. Los que no autorizaron invitaciones solo se usan para evitar respuestas repetidas y se eliminan a los {RETENTION.withoutInvites} meses; los autorizados, a los {RETENTION.withInvites} meses.</p>
      <div className="mt-3 overflow-x-auto border border-stone-200 bg-white">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-stone-100 text-left text-xs text-graphite"><tr>{["Nombre", "Correo", "Teléfono", "Zona", "Referencia", "Red de ciudadanos", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {people.map((x) => (
              <tr key={x.id} className="border-t border-stone-200 align-top">
                <td className="px-3 py-2.5 font-medium">{x.name}</td><td className="px-3">{x.email}</td><td className="whitespace-nowrap px-3">{x.phone}</td><td className="whitespace-nowrap px-3">{x.zone ? zoneLabel(x.zone) : "–"}</td><td className="px-3">{x.sector || "–"}</td><td className="px-3">{x.network ? "Sí" : "–"}</td><td className="whitespace-nowrap px-3 py-2.5">{del(x.id)}</td>
              </tr>
            ))}
            {people.length === 0 && <tr><td colSpan={7} className="p-6 text-graphite">Todavía nadie ha autorizado recibir invitaciones.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
