/** Celda CSV segura: comillas escapadas y sin fórmulas (evita inyección en Excel). */
export function csvCell(v: unknown) {
  if (typeof v === "number") return String(v);
  return `"${plainText(v).replace(/"/g, '""')}"`;
}
/** Neutraliza textos que una hoja de cálculo interpretaría como fórmula. */
export function plainText(v: unknown) {
  const t = String(v ?? "");
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
}
/** Con BOM, para que Excel abra bien los acentos. */
export const toCsv = (rows: unknown[][]) => "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
