/**
 * Cuestionario de la Encuesta Ciudadana de Mixco. Fuente única para el formulario, la validación
 * del servidor, el panel y las exportaciones.
 *
 * NEUTRALIDAD: las opciones sin orden natural se muestran en orden aleatorio por persona (`shuffle`),
 * con «Otro» o «Sin preferencia» siempre al final (`last`). Las escalas mantienen su orden.
 * Los identificadores se guardan en la base: no los cambies después de publicar; solo el texto visible.
 */
export type Opt = { id: string; label: string; last?: boolean };
export type Question = {
  id: string;
  text: string;
  kind: "single" | "multi" | "text";
  options?: Opt[];
  max?: number;
  required?: boolean;
  shuffle?: boolean;
  scale?: boolean;
  /** Permite escribir un texto al elegir la opción «otro». */
  otherText?: boolean;
  /** Opciones limitadas a lo elegido en otra pregunta. */
  from?: string;
  maxLength?: number;
  hint?: string;
  group?: string;
};
export type Step = { id: string; title: string; intro?: string; questions: Question[] };

const o = (id: string, label: string, last?: boolean): Opt => (last ? { id, label, last } : { id, label });
const SI_NO_TALVEZ = [o("si", "Sí"), o("no", "No"), o("talvez", "Tal vez")];
const CALIDAD = [o("excelente", "Excelente"), o("buena", "Buena"), o("regular", "Regular"), o("mala", "Mala"), o("muy_mala", "Muy mala")];
const ACUERDO = [
  o("muy_acuerdo", "Totalmente de acuerdo"),
  o("acuerdo", "De acuerdo"),
  o("neutral", "Ni de acuerdo ni en desacuerdo"),
  o("desacuerdo", "En desacuerdo"),
  o("muy_desacuerdo", "Totalmente en desacuerdo"),
  o("ns", "No tengo suficiente información"),
];

export const PROBLEMAS = [
  o("agua", "Falta de agua potable"),
  o("trafico", "Tráfico y congestionamiento"),
  o("transporte", "Transporte público deficiente"),
  o("calles", "Calles deterioradas y baches"),
  o("banquetas", "Falta de banquetas"),
  o("inseguridad", "Inseguridad"),
  o("iluminacion", "Falta de iluminación"),
  o("basura", "Basura y contaminación"),
  o("drenajes", "Drenajes"),
  o("parques", "Falta de parques y espacios públicos"),
  o("empleo", "Falta de oportunidades de empleo"),
  o("inversion", "Falta de inversión"),
  o("infraestructura", "Problemas de infraestructura"),
  o("otro", "Otro", true),
];

export const PROYECTOS = [
  o("agua", "Construcción de nuevos sistemas de abastecimiento de agua"),
  o("asfalto", "Recuperación y asfaltado de calles"),
  o("mixbus", "Creación de rutas MIX-BUS"),
  o("mixgo", "Conexiones metropolitanas MIX-GO"),
  o("banquetas", "Construcción de banquetas"),
  o("pasarelas", "Pasarelas y cruces peatonales"),
  o("semaforos", "Semáforos inteligentes"),
  o("iluminacion", "Iluminación pública"),
  o("camaras", "Cámaras y centros de monitoreo"),
  o("parques", "Recuperación de parques"),
  o("deportivos", "Construcción de centros deportivos"),
  o("escuelas", "Escuelas municipales modernas"),
  o("ingles", "Cursos gratuitos de inglés"),
  o("robotica", "Formación en robótica y tecnología"),
  o("callcenters", "Atracción de call centers"),
  o("empresas", "Atracción de empresas internacionales"),
  o("empleo", "Programas de primer empleo juvenil"),
  o("modernizacion", "Modernización de los servicios municipales"),
];

export const STEPS: Step[] = [
  {
    id: "problemas",
    title: "Los problemas de Mixco",
    intro: "Piensa en lo que más afecta tu día a día y el de tu familia.",
    questions: [
      { id: "problemas", text: "¿Cuál considera que es el principal problema de Mixco actualmente?", hint: "Elija hasta tres.", kind: "multi", max: 3, options: PROBLEMAS, shuffle: true, otherText: true, required: true },
      { id: "urgente", text: "De los que eligió, ¿cuál es el más urgente?", kind: "single", options: PROBLEMAS, from: "problemas", required: true },
    ],
  },
  {
    id: "agua",
    title: "Agua",
    questions: [
      { id: "agua_frecuencia", text: "¿Con qué frecuencia recibe agua potable?", kind: "single", scale: true, options: [o("diario", "Todos los días"), o("4a6", "De 4 a 6 días por semana"), o("2a3", "2 o 3 días por semana"), o("1", "Una vez por semana"), o("menos", "Menos de una vez por semana"), o("nunca", "No recibo agua por tubería")] },
      { id: "agua_horas", text: "Cuando recibe agua, ¿cuántas horas al día la recibe?", kind: "single", scale: true, options: [o("24", "Las 24 horas"), o("12a23", "De 12 a 23 horas"), o("6a11", "De 6 a 11 horas"), o("1a5", "De 1 a 5 horas"), o("0", "Menos de una hora"), o("na", "No aplica")] },
      { id: "agua_gasto", text: "¿Cuánto gasta aproximadamente al mes en conseguir agua adicional?", hint: "Por ejemplo: camión cisterna, toneles o garrafones.", kind: "single", scale: true, options: [o("0", "No gasto"), o("1a100", "Q1 a Q100"), o("101a250", "Q101 a Q250"), o("251a500", "Q251 a Q500"), o("mas500", "Más de Q500")] },
      { id: "agua_cambio", text: "¿Considera que el servicio ha mejorado o empeorado?", kind: "single", scale: true, options: [o("mejorado", "Ha mejorado"), o("igual", "Sigue igual"), o("empeorado", "Ha empeorado"), o("ns", "No sé")] },
    ],
  },
  {
    id: "transporte",
    title: "Transporte",
    questions: [
      { id: "tr_tiempo", text: "¿Cuánto tiempo tarda normalmente en trasladarse a su trabajo, estudio o actividad principal?", kind: "single", scale: true, options: [o("menos30", "Menos de 30 minutos"), o("30a60", "De 30 minutos a 1 hora"), o("60a120", "De 1 a 2 horas"), o("mas120", "Más de 2 horas"), o("na", "No me traslado")] },
      { id: "tr_medio", text: "¿Qué medio de transporte utiliza?", hint: "Puede elegir varios.", kind: "multi", shuffle: true, options: [o("bus", "Bus o transporte público"), o("carro", "Carro propio"), o("moto", "Motocicleta"), o("taxi", "Taxi o aplicación"), o("mototaxi", "Mototaxi"), o("bici", "Bicicleta"), o("pie", "A pie"), o("otro", "Otro", true)] },
      { id: "tr_suficiente", text: "¿Considera suficiente el transporte público?", kind: "single", scale: true, options: [o("si", "Sí"), o("parcial", "En parte"), o("no", "No"), o("ns", "No lo utilizo")] },
      { id: "tr_conexiones", text: "¿Qué conexiones considera necesarias?", hint: "Escriba, por ejemplo, de dónde a dónde.", kind: "text", maxLength: 300 },
    ],
  },
  {
    id: "calles",
    title: "Calles y seguridad",
    questions: [
      { id: "ca_estado", group: "Calles", text: "¿Cómo califica el estado de las calles de su sector?", kind: "single", scale: true, options: CALIDAD.map((x) => ({ ...x, label: { buena: "Bueno", mala: "Malo", muy_mala: "Muy malo" }[x.id] ?? x.label })) },
      { id: "ca_asfalto", group: "Calles", text: "¿Considera que se realizan suficientes trabajos de asfaltado?", kind: "single", scale: true, options: [o("si", "Sí"), o("parcial", "En parte"), o("no", "No"), o("ns", "No sé")] },
      { id: "se_seguro", group: "Seguridad", text: "¿Qué tan seguro o segura se siente en su colonia?", kind: "single", scale: true, options: [o("muy_seguro", "Muy seguro/a"), o("seguro", "Seguro/a"), o("medio", "Más o menos"), o("inseguro", "Inseguro/a"), o("muy_inseguro", "Muy inseguro/a")] },
      { id: "se_iluminacion", group: "Seguridad", text: "¿Cómo califica la iluminación pública?", kind: "single", scale: true, options: CALIDAD },
      { id: "se_medidas", group: "Seguridad", text: "¿Qué medidas considera prioritarias?", hint: "Elija hasta tres.", kind: "multi", max: 3, shuffle: true, otherText: true, options: [o("patrullaje", "Más patrullaje"), o("camaras", "Cámaras de vigilancia"), o("luz", "Mejor iluminación"), o("vecinos", "Organización vecinal"), o("prevencion", "Programas de prevención para jóvenes"), o("espacios", "Recuperación de espacios públicos"), o("denuncia", "Mejores canales de denuncia"), o("otro", "Otra", true)] },
    ],
  },
  {
    id: "espacios",
    title: "Parques y espacios públicos",
    questions: [
      { id: "es_cerca", text: "¿Tiene parques o espacios recreativos cerca?", kind: "single", scale: true, options: [o("si", "Sí"), o("no", "No"), o("ns", "No sé")] },
      { id: "es_estado", text: "¿Considera que están en buen estado?", kind: "single", scale: true, options: [o("si", "Sí"), o("parcial", "En parte"), o("no", "No"), o("na", "No tengo cerca / No sé")] },
      { id: "es_instalaciones", text: "¿Qué instalaciones le gustaría tener?", hint: "Elija hasta tres.", kind: "multi", max: 3, shuffle: true, otherText: true, options: [o("canchas", "Canchas deportivas"), o("juegos", "Juegos infantiles"), o("gimnasio", "Gimnasio al aire libre"), o("verdes", "Áreas verdes y senderos"), o("cultura", "Biblioteca o centro cultural"), o("skate", "Pista de patinaje o ciclovía"), o("mascotas", "Área para mascotas"), o("salon", "Salón comunitario"), o("otro", "Otra", true)] },
    ],
  },
  {
    id: "gestion",
    title: "Opinión sobre la gestión municipal",
    intro: "No hay respuestas correctas ni incorrectas. Sus respuestas se guardan separadas de su nombre y puede dejar en blanco lo que prefiera.",
    questions: [
      { id: "ge_gestion", text: "¿Cómo califica la gestión de la Municipalidad de Mixco actualmente?", kind: "single", scale: true, options: [...CALIDAD, o("ns", "No sabe / No responde")] },
      { id: "ge_logro", text: "¿Cuál considera que ha sido el principal logro de la administración municipal actual?", kind: "text", maxLength: 300 },
      { id: "ge_deficiencia", text: "¿Cuál considera que ha sido su principal deficiencia?", kind: "text", maxLength: 300 },
      { id: "ge_atencion", text: "¿Cómo califica la atención que recibe de la Municipalidad?", kind: "single", scale: true, options: [...CALIDAD, o("ns", "No he utilizado servicios municipales")] },
      { id: "ge_transparencia", text: "¿Cómo evalúa la transparencia en el uso de los recursos municipales?", kind: "single", scale: true, options: [o("excelente", "Muy alta"), o("buena", "Alta"), o("regular", "Media"), o("mala", "Baja"), o("muy_mala", "Muy baja"), o("ns", "No tengo suficiente información")] },
    ],
  },
  {
    id: "recursos",
    title: "Uso de recursos municipales",
    intro: "Queremos conocer su opinión general sobre el uso de recursos públicos. Las preguntas no afirman que un hecho haya ocurrido.",
    questions: [
      { id: "re_promocion", text: "¿Qué opinión tiene sobre el uso de recursos municipales para actividades de promoción personal o política de funcionarios?", kind: "single", scale: true, options: ACUERDO },
      { id: "re_publicar", text: "¿Considera importante que la Municipalidad publique información detallada sobre los gastos de comunicación, publicidad y promoción institucional?", kind: "single", scale: true, options: [o("muy", "Muy importante"), o("importante", "Importante"), o("poco", "Poco importante"), o("nada", "Nada importante"), o("ns", "No tengo suficiente información")] },
      { id: "re_prioridad", text: "¿Está de acuerdo con que los recursos municipales se destinen prioritariamente a servicios públicos, infraestructura y necesidades comunitarias?", kind: "single", scale: true, options: ACUERDO },
    ],
  },
  {
    id: "futuro",
    title: "Figuras públicas y futuro municipal",
    intro: "Esta sección recoge opiniones diversas. Congreso Joven no promueve ni rechaza a ninguna persona o partido.",
    questions: [
      { id: "fi_conoce", text: "¿Conoce a Nancy Bran?", kind: "single", scale: true, options: [o("si", "Sí"), o("no", "No"), o("oido", "He escuchado sobre ella, pero no conozco su trayectoria")] },
      { id: "fi_opinion", text: "¿Qué opinión tiene sobre la posibilidad de que Nancy Bran ejerza como alcaldesa de Mixco?", kind: "single", scale: true, options: [o("muy_favorable", "Muy favorable"), o("favorable", "Favorable"), o("neutral", "Neutral"), o("desfavorable", "Desfavorable"), o("muy_desfavorable", "Muy desfavorable"), o("ns", "No tengo suficiente información")] },
      { id: "fu_caracteristicas", text: "¿Qué características considera más importantes para la próxima persona que ocupe la Alcaldía de Mixco?", hint: "Elija hasta tres.", kind: "multi", max: 3, shuffle: true, options: [o("admin", "Experiencia en administración pública"), o("juventud", "Juventud y nuevas ideas"), o("honestidad", "Honestidad y transparencia"), o("tecnica", "Capacidad técnica y profesional"), o("empresarial", "Experiencia empresarial"), o("cercania", "Cercanía con las comunidades"), o("independencia", "Independencia de los grupos políticos tradicionales"), o("infraestructura", "Experiencia en proyectos de infraestructura"), o("inversion", "Capacidad para atraer inversión"), o("conocimiento", "Conocimiento de los problemas de Mixco")] },
      { id: "fu_perfil", text: "¿Qué perfil de alcalde o alcaldesa preferiría para el próximo período municipal?", kind: "single", shuffle: true, options: [o("joven", "Una persona joven con ideas nuevas"), o("politica", "Una persona con experiencia política"), o("tecnico", "Un profesional con experiencia técnica y administrativa"), o("empresario", "Un empresario con experiencia en gestión"), o("comunitaria", "Una figura comunitaria reconocida"), o("independiente", "Una persona independiente de los partidos tradicionales"), o("ninguna", "No tengo una preferencia definida", true)] },
      { id: "fu_proyecto", text: "¿Qué considera más importante en un nuevo proyecto municipal?", kind: "single", shuffle: true, options: [o("continuidad", "Continuidad de los proyectos actuales"), o("renovacion", "Renovación de la administración"), o("nuevo", "Un proyecto municipal completamente nuevo"), o("combinacion", "Una combinación de experiencia y renovación"), o("ninguna", "No tengo una preferencia", true)] },
    ],
  },
  {
    id: "prioridades",
    title: "Prioridades para el futuro de Mixco",
    questions: [
      { id: "pr_prioridad", text: "¿Cuáles de estos proyectos deberían recibir prioridad municipal?", hint: "Elija todos los que quiera.", kind: "multi", shuffle: true, options: PROYECTOS },
      { id: "pr_top3", text: "Si la Municipalidad solamente pudiera iniciar tres grandes proyectos durante su primer año, ¿cuáles elegiría?", hint: "Elija hasta tres.", kind: "multi", max: 3, shuffle: true, options: PROYECTOS, required: true },
    ],
  },
  {
    id: "participacion",
    title: "Participación ciudadana",
    questions: [
      { id: "pa_consultas", text: "¿Le gustaría participar en futuras consultas ciudadanas sobre Mixco?", kind: "single", scale: true, options: SI_NO_TALVEZ },
      { id: "pa_presencial", text: "¿Estaría dispuesto o dispuesta a participar en actividades presenciales organizadas por Congreso Joven en su comunidad?", kind: "single", scale: true, options: SI_NO_TALVEZ },
      { id: "pa_actividades", text: "¿En cuáles actividades le gustaría participar?", hint: "Elija todas las que quiera.", kind: "multi", shuffle: true, options: [o("limpieza", "Jornadas de limpieza"), o("parques", "Recuperación de parques"), o("deporte", "Actividades deportivas"), o("reforestacion", "Jornadas de reforestación"), o("dialogo", "Mesas de diálogo comunitario"), o("talleres", "Talleres de capacitación"), o("educativas", "Actividades educativas"), o("sociales", "Proyectos sociales"), o("juveniles", "Encuentros juveniles"), o("fiscalizacion", "Fiscalización ciudadana de servicios públicos")] },
      { id: "pa_red", text: "¿Le gustaría formar parte de una red de ciudadanos que contribuya a identificar problemas y proponer soluciones para Mixco?", kind: "single", scale: true, options: SI_NO_TALVEZ },
      { id: "pa_invitaciones", text: "¿Le gustaría recibir invitaciones para futuras actividades?", kind: "single", scale: true, required: true, options: [o("si", "Sí"), o("no", "No")] },
    ],
  },
  {
    id: "final",
    title: "Una última pregunta",
    questions: [{ id: "cambio", text: "Si pudiera cambiar una sola cosa de Mixco, ¿qué cambiaría?", kind: "text", maxLength: 500 }],
  },
];

export const RESIDENCIA = [o("menos1", "Menos de un año"), o("1a5", "Entre 1 y 5 años"), o("6a10", "Entre 6 y 10 años"), o("mas10", "Más de 10 años"), o("toda", "Toda mi vida")];
/** Pregunta de registro que se guarda con las respuestas (no con el contacto). */
export const RESIDENCIA_Q: Question = { id: "residencia", text: "¿Cuánto tiempo lleva viviendo en Mixco?", kind: "single", scale: true, options: RESIDENCIA, required: true };

export const QUESTIONS: Question[] = [RESIDENCIA_Q, ...STEPS.flatMap((s) => s.questions)];
export const question = (id: string) => QUESTIONS.find((q) => q.id === id)!;
export const TEXT_QUESTIONS: { id: string; text: string }[] = [
  ...QUESTIONS.filter((q) => q.kind === "text").map((q) => ({ id: q.id, text: q.text })),
  ...QUESTIONS.filter((q) => q.otherText).map((q) => ({ id: `${q.id}__otro`, text: `«Otro» en: ${q.text}` })),
];

export const MIN_AGE = 14;
/** Menores de edad: participan, pero no se conserva su contacto. */
export const ADULT_AGE = 18;
export const AGE_BANDS = ["14–17", "18–24", "25–34", "35–49", "50–64", "65 o más"] as const;
export const ageBand = (n: number) => AGE_BANDS[n < 18 ? 0 : n < 25 ? 1 : n < 35 ? 2 : n < 50 ? 3 : n < 65 ? 4 : 5];

/** Con menos personas que este mínimo no se muestra ningún resultado. */
export const MIN_GROUP = 10;
export const NOTICE_VERSION = "2026-12";
export const RETENTION = { withInvites: 24, withoutInvites: 6 };

export const zoneLabel = (z: number) => (z ? `Zona ${z}` : "Zona no indicada");

export type Answers = Record<string, string | string[]>;
export type Registration = { name: string; age: string; email: string; phone: string; zone: number | null; neighborhood: string; neighborhoodOther: string; sector: string; resident: boolean };
export type Errors = Record<string, string>;

/** Validación compartida: el navegador la usa para guiar; el servidor, para decidir. */
export function validateRegistration(r: Registration): Errors {
  const e: Errors = {};
  const name = r.name.trim();
  if (name.length < 5 || name.length > 120 || !/^[\p{L}][\p{L}'’\-. ]*$/u.test(name) || !name.includes(" ")) e.name = "Escriba su nombre y apellido, solo con letras.";
  const age = Number(r.age);
  if (!/^\d{1,3}$/.test(r.age.trim()) || age > 110) e.age = "Escriba su edad en años.";
  else if (age < MIN_AGE) e.age = `La encuesta es para personas de ${MIN_AGE} años en adelante.`;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(r.email.trim()) || r.email.length > 160) e.email = "Revise el correo. Ejemplo: nombre@correo.com";
  if (!normalizePhone(r.phone)) e.phone = "Revise el teléfono: 8 dígitos, o con código de país.";
  return e;
}
export function validateLocation(r: Registration, residencia: unknown): Errors {
  const e: Errors = {};
  if (r.zone === null) e.zone = "Elija su zona. Si no la sabe, marque «No sé mi zona».";
  if (!r.neighborhood) e.neighborhood = "Elija su colonia o marque «Otra».";
  else if (r.neighborhood === "Otra" && r.neighborhoodOther.trim().length < 2) e.neighborhood = "Escriba el nombre de su colonia.";
  if (!RESIDENCIA.some((x) => x.id === residencia)) e.residencia = "Elija una opción.";
  if (!r.resident) e.resident = "La encuesta es solo para residentes de Mixco.";
  return e;
}
/** Teléfono de Guatemala (8 dígitos) o internacional, en formato +código. */
export function normalizePhone(v: string): string | null {
  const t = v.replace(/[\s\-().]/g, "");
  if (/^[2-7]\d{7}$/.test(t)) return `+502${t}`;
  if (/^(\+|00)?502[2-7]\d{7}$/.test(t)) return `+502${t.slice(-8)}`;
  return /^\+(?!502)[1-9]\d{7,14}$/.test(t) ? t : null;
}
export function validateStep(step: Step, a: Answers): Errors {
  const e: Errors = {};
  for (const q of step.questions) {
    const v = a[q.id];
    if (q.required && (!v || v.length === 0)) e[q.id] = q.kind === "multi" ? "Elija al menos una opción." : "Elija una opción.";
  }
  return e;
}
