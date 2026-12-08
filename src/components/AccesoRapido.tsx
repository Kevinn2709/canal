"use client";

/**
 * AccesoRapido.tsx — Hoja del acceso rápido a la consola (tres toques en
 * "Latencia media" del monitor), que pide Face ID.
 *
 * - Sin Face ID configurado en este dispositivo: explica y lo activa con un
 *   toque (el navegador exige que Face ID se pida desde un toque).
 * - Si la verificación falla: reintentar o configurarlo de nuevo.
 * - Si el dispositivo no lo permite: avisa y deja el buscador (`root`).
 *
 * Cuando Face ID funciona, esta hoja ni se ve: se entra directo.
 */

import { Sheet } from "./ui/Sheet";

export type AccesoState = null | { kind: "setup" } | { kind: "error" } | { kind: "unsupported" };

const primary =
  "flex h-12 w-full items-center justify-center rounded-[14px] bg-sky-500 text-[17px] font-semibold text-white active:opacity-80 disabled:opacity-50";
const secondary =
  "flex h-12 w-full items-center justify-center rounded-[14px] bg-white/10 text-[17px] font-medium text-neutral-100 active:opacity-80 disabled:opacity-50";

export function AccesoRapido({
  state,
  busy,
  onClose,
  onEnroll,
  onRetry,
  onReset,
}: {
  state: AccesoState;
  busy: boolean;
  onClose: () => void;
  onEnroll: () => void;
  onRetry: () => void;
  onReset: () => void;
}) {
  return (
    <Sheet open={state !== null} onClose={onClose} title="Acceso rápido" trailing={<span />}>
      <div className="space-y-4 px-5 pb-8 pt-3">
        {state?.kind === "setup" && (
          <>
            <p className="text-[15px] leading-relaxed text-neutral-300">
              Este acceso entra a la consola con tres toques, pero pide Face ID. Se activa una sola vez en este
              dispositivo; después basta con tocar y mirar al teléfono.
            </p>
            <button type="button" className={primary} disabled={busy} onClick={onEnroll}>
              {busy ? "Esperando…" : "Activar Face ID"}
            </button>
            <button type="button" className={secondary} onClick={onClose}>
              Ahora no
            </button>
            <p className="text-[13px] text-neutral-500">
              También puedes entrar escribiendo la palabra de siempre en el buscador de dominios, sin Face ID.
            </p>
          </>
        )}
        {state?.kind === "error" && (
          <>
            <p className="text-[15px] leading-relaxed text-neutral-300">
              No se pudo verificar con Face ID. Inténtalo de nuevo; si cambiaste de teléfono o borraste la llave,
              configúralo otra vez.
            </p>
            <button type="button" className={primary} disabled={busy} onClick={onRetry}>
              {busy ? "Esperando…" : "Reintentar"}
            </button>
            <button type="button" className={secondary} disabled={busy} onClick={onReset}>
              Configurar de nuevo
            </button>
          </>
        )}
        {state?.kind === "unsupported" && (
          <>
            <p className="text-[15px] leading-relaxed text-neutral-300">
              Este dispositivo o navegador no permite usar Face ID desde la web. Para entrar usa el buscador de
              dominios.
            </p>
            <button type="button" className={secondary} onClick={onClose}>
              Entendido
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
