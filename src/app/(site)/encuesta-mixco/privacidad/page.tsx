import type { Metadata } from "next";
import { Container, PageHero } from "@/components/ui";
import { DataRequestForm } from "@/components/survey/DataRequestForm";
import { getSiteMeta } from "@/lib/settings";
import { ADULT_AGE, MIN_AGE, MIN_GROUP, RETENTION } from "@/lib/survey/questions";

export const metadata: Metadata = { title: "Aviso de privacidad · Encuesta Ciudadana de Mixco" };

export default async function AvisoEncuesta() {
  const { email } = await getSiteMeta();
  return (
    <>
      <PageHero label="Encuesta Ciudadana de Mixco" title="Aviso de privacidad" intro="Qué datos pedimos, para qué los usamos y cómo puede pedir que los eliminemos." />
      <section className="py-16">
        <Container className="max-w-3xl">
          <div className="prose-cj text-graphite">
            <h2>Quién es responsable</h2>
            <p>Congreso Joven Guatemala, organización juvenil apartidista.{email && <> Contacto: <a href={`mailto:${email}`}>{email}</a>.</>}</p>
            <h2>Qué guardamos</h2>
            <p>Guardamos dos registros independientes, sin nombre, código ni clave que permita unirlos:</p>
            <ul>
              <li><strong>Contacto:</strong> nombre, correo y teléfono, cifrados. Si autoriza recibir invitaciones, también su zona y la referencia que haya escrito.</li>
              <li><strong>Opiniones:</strong> sus respuestas, la zona, la colonia, un rango de edad y la fecha, sin la hora. No incluyen quién respondió.</li>
            </ul>
            <p>No pedimos DPI ni documentos. No guardamos su dirección IP; usamos un código temporal, que cambia cada día, para limitar envíos automáticos.</p>
            <h2>Para qué los usamos</h2>
            <p>Las opiniones sirven para elaborar un diagnóstico ciudadano de Mixco. El contacto sirve para evitar respuestas repetidas y, solo si lo autoriza, para enviarle invitaciones. No elaboramos perfiles políticos individuales ni entregamos sus datos a partidos, candidatos o empresas.</p>
            <h2>Quién puede verlos</h2>
            <p>Solo personas autorizadas de Congreso Joven. El panel muestra resultados de grupos de {MIN_GROUP} personas o más, y cada consulta de datos de contacto queda registrada. La información se aloja en proveedores de servicios en la nube que pueden estar fuera de Guatemala.</p>
            <h2>Cuánto tiempo los conservamos</h2>
            <p>El contacto se elimina a los {RETENTION.withoutInvites} meses, o a los {RETENTION.withInvites} meses si autorizó invitaciones. Las opiniones, que no lo identifican, se conservan como registro del diagnóstico.</p>
            <h2>Menores de edad</h2>
            <p>Pueden participar personas desde los {MIN_AGE} años. Si tiene menos de {ADULT_AGE}, no conservamos su nombre, correo ni teléfono; solo un código irreversible para evitar respuestas repetidas.</p>
            <h2>Alcance de la encuesta</h2>
            <p>La participación es voluntaria y abierta. Los resultados reflejan la opinión de quienes responden y no representan estadísticamente a toda la población de Mixco.</p>
          </div>
          <div id="derechos" className="mt-14 scroll-mt-28 border-t border-stone-200 pt-10">
            <h2 className="font-serif text-3xl">Sus derechos</h2>
            <p className="mb-8 mt-3 text-graphite">Puede conocer, corregir o eliminar sus datos de contacto, o dejar de recibir invitaciones. Como las opiniones no están vinculadas a usted, no podemos localizarlas ni retirarlas después del envío.</p>
            <DataRequestForm />
          </div>
        </Container>
      </section>
    </>
  );
}
