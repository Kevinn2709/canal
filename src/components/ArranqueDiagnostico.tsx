"use client";

/**
 * ArranqueDiagnostico.tsx — Tiempos de los últimos arranques de la web, en
 * Configuración. Sirve para ver en qué paso se tarda (conexión con Firebase,
 * paquete de llaves, permisos…). Solo guarda nombres de paso y milisegundos.
 */

import { useState } from "react";
import { clearBoots, readBoots, type BootRun } from "@/lib/boot";

function fmt(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

export function ArranqueDiagnostico() {
  const [open, setOpen] = useState(false);
  const [runs, setRuns] = useState<BootRun[]>([]);

  const toggle = () => {
    if (!open) setRuns(readBoots());
    setOpen((o) => !o);
  };

  return (
    <div className="space-y-2">
      <button type="button" onClick={toggle} className="text-left text-sm text-sky-400 active:opacity-70">
        {open ? "Ocultar tiempos de arranque" : "Ver tiempos de arranque"}
      </button>
      {open && (
        <div className="space-y-3 rounded-xl bg-neutral-900 p-3 text-xs text-neutral-300">
          {runs.length === 0 ? (
            <p className="text-neutral-500">Aún no hay arranques guardados. Cierra la web por completo y vuelve a abrirla.</p>
          ) : (
            runs.map((r) => (
              <div key={r.at}>
                <p className="mb-1 text-neutral-500">{new Date(r.at).toLocaleString("es-MX")}</p>
                <ul className="space-y-0.5 tabular-nums">
                  {r.steps.map((s) => (
                    <li key={s.n} className="flex justify-between gap-3">
                      <span>{s.n}</span>
                      <span className="text-neutral-400">{fmt(s.ms)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {runs.length > 0 && (
            <button
              type="button"
              className="text-sky-400 active:opacity-70"
              onClick={() => {
                clearBoots();
                setRuns([]);
              }}
            >
              Borrar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
