"use client";
import { startTransition, useActionState } from "react";
import { requestDataRights, type RequestState } from "@/lib/survey/actions";
import { inputCls } from "./fields";

export function DataRequestForm() {
  const [state, action, pending] = useActionState<RequestState, FormData>(requestDataRights, {});
  if (state.ok) return <p role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900">Recibimos su solicitud. El equipo de Congreso Joven le responderá al correo que indicó.</p>;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <div>
        <label htmlFor="dr-kind" className="mb-2 block font-medium text-ink">¿Qué desea solicitar?</label>
        <select id="dr-kind" name="kind" required defaultValue="" className={inputCls}>
          <option value="" disabled>Elija una opción…</option>
          <option value="acceso">Saber qué datos míos conservan</option>
          <option value="correccion">Corregir mis datos</option>
          <option value="eliminacion">Eliminar mis datos</option>
          <option value="retirar_invitaciones">Dejar de recibir invitaciones</option>
        </select>
      </div>
      <div>
        <label htmlFor="dr-email" className="mb-2 block font-medium text-ink">Correo con el que participó</label>
        <input id="dr-email" name="email" type="email" required maxLength={160} autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label htmlFor="dr-msg" className="mb-2 block font-medium text-ink">Detalle <span className="font-normal text-graphite">(opcional)</span></label>
        <textarea id="dr-msg" name="message" rows={3} maxLength={500} className={inputCls} />
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      {state.message && <p role="alert" className="text-sm font-medium text-rose-700">{state.message}</p>}
      <button disabled={pending} className="min-h-13 rounded-full bg-blue-600 px-7 font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60">{pending ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}
