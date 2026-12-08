"use client";

/**
 * backClose.ts — Visores a pantalla completa que se cierran con "atrás".
 *
 * Al abrir un visor (foto, video) se agrega una entrada al historial. Así, el
 * gesto de deslizar desde el borde del iPhone (o el botón atrás) solo cierra el
 * visor y deja al chat abierto, en lugar de regresar a la lista de chats.
 * Cerrar con la X, tocando fuera o con Escape quita esa entrada también.
 */

import { useCallback, useEffect, useRef } from "react";

const MARK = "canalViewer";

export function useBackToClose(onClose: () => void): () => void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const entry = useRef(false);

  useEffect(() => {
    try {
      // Se conserva el estado que ya tenía el historial (Next.js guarda cosas ahí).
      window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, "");
      entry.current = true;
    } catch {
      entry.current = false;
    }
    const onPop = () => {
      if (!entry.current) return;
      entry.current = false;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Si el visor se cerró sin "atrás" y su entrada sigue arriba, se quita.
      if (entry.current && (window.history.state as Record<string, unknown> | null)?.[MARK]) {
        entry.current = false;
        window.history.back();
      }
    };
  }, []);

  return useCallback(() => {
    if (entry.current) window.history.back(); // dispara popstate y cierra
    else closeRef.current();
  }, []);
}
