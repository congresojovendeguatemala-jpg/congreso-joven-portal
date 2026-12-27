"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { AGE_BANDS, zoneLabel } from "@/lib/survey/questions";
import { ZONES } from "@/lib/survey/mixco-catalog";

const cls = "w-full border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:bg-stone-100 disabled:text-graphite/60";

/** Los filtros viven en la dirección de la página: se pueden guardar y pasan a las exportaciones. */
export function FilterBar({ value, neighborhoods, withNeighborhood = true, extra = {} }: { value: { zone?: number; neighborhood?: string; band?: string; from?: string; to?: string }; neighborhoods?: string[]; withNeighborhood?: boolean; extra?: Record<string, string> }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, go] = useTransition();
  const apply = (form: HTMLFormElement, resetPlace: boolean) => {
    const q = new URLSearchParams(extra);
    for (const [k, v] of new FormData(form)) if (v && !(resetPlace && k === "colonia")) q.set(k, String(v));
    go(() => router.push(`${path}?${q}`, { scroll: false }));
  };
  const any = value.zone !== undefined || value.band || value.from || value.to;
  return (
    <form key={JSON.stringify(value)} onChange={(e) => { if ((e.target as unknown as HTMLInputElement).type !== "date") apply(e.currentTarget, (e.target as unknown as HTMLSelectElement).name === "zona"); }} onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget, false); }} className={`grid gap-3 border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_1fr_1fr_auto] lg:items-end ${pending ? "opacity-60" : ""}`}>
      <label className="text-xs font-medium">Zona
        <select name="zona" defaultValue={value.zone ?? ""} className={`${cls} mt-1`}><option value="">Todas</option>{[...ZONES, 0].map((z) => <option key={z} value={z}>{zoneLabel(z)}</option>)}</select>
      </label>
      {withNeighborhood && (
        <label className="text-xs font-medium">Colonia
          <select name="colonia" defaultValue={value.neighborhood ?? ""} disabled={value.zone === undefined} className={`${cls} mt-1`}>
            <option value="">{value.zone === undefined ? "Elige primero una zona" : "Todas"}</option>
            {neighborhoods?.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      <label className="text-xs font-medium">Edad
        <select name="edad" defaultValue={value.band ?? ""} className={`${cls} mt-1`}><option value="">Todas</option>{AGE_BANDS.map((b) => <option key={b}>{b}</option>)}</select>
      </label>
      <label className="text-xs font-medium">Desde<input type="date" name="desde" defaultValue={value.from ?? ""} className={`${cls} mt-1`} /></label>
      <label className="text-xs font-medium">Hasta<input type="date" name="hasta" defaultValue={value.to ?? ""} className={`${cls} mt-1`} /></label>
      <div className="flex items-center gap-3">
        <button className="bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">Aplicar</button>
        {any && <Link href={path} className="text-sm text-blue-600 underline underline-offset-2">Limpiar</Link>}
      </div>
    </form>
  );
}
