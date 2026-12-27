import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Cifrado de los datos de contacto (AES-256-GCM) y hash con clave para duplicados.
 * SURVEY_ENC_KEY: 32 bytes en base64, solo en el servidor. Si se pierde, los contactos no se pueden recuperar.
 */
function master(): Buffer | null {
  const raw = process.env.SURVEY_ENC_KEY;
  if (raw) {
    const k = Buffer.from(raw, "base64");
    return k.length === 32 ? k : null;
  }
  // En desarrollo se usa una clave fija; en producción la encuesta no abre sin su clave.
  return process.env.NODE_ENV === "production" ? null : Buffer.alloc(32, "cj-dev-only");
}
export const cryptoReady = () => master() !== null;

const cache = new Map<string, Buffer>();
function key(purpose: string): Buffer {
  let k = cache.get(purpose);
  if (!k) {
    const m = master();
    if (!m) throw new Error("Falta SURVEY_ENC_KEY (32 bytes en base64).");
    k = Buffer.from(hkdfSync("sha256", m, "encuesta-mixco", purpose, 32));
    cache.set(purpose, k);
  }
  return k;
}

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key("contacto"), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(v: string | null): string {
  if (!v) return "";
  try {
    const b = Buffer.from(v, "base64");
    const d = createDecipheriv("aes-256-gcm", key("contacto"), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "(no se pudo descifrar)";
  }
}
export const keyedHash = (purpose: "correo" | "telefono" | "ip", v: string) => createHmac("sha256", key(purpose)).update(v).digest("hex");

/** Ficha de inicio firmada: prueba cuándo se abrió el formulario sin confiar en el navegador. */
const sign = (body: string) => createHmac("sha256", key("ficha")).update(body).digest("base64url");
export const makeTicket = (id: string) => {
  const body = `${id}.${Date.now()}`;
  return `${body}.${sign(body)}`;
};
export function readTicket(t: string): { id: string; startedAt: number } | null {
  const [id, ts, sig] = String(t).split(".");
  if (!id || !ts || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(`${id}.${ts}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { id, startedAt: Number(ts) };
}
