"use client";

/**
 * AjustesLocales.tsx — Dos ajustes de este dispositivo para fundadores y
 * administradores, en Configuración:
 *
 * - Cuántos mensajes se conservan por chat (los más viejos se borran solos,
 *   salvo los destacados).
 * - Acceso rápido con Face ID (solo fundadores): ver si está activo y quitarlo.
 */

import { useEffect, useState } from "react";
import { hasBiometric, removeBiometric } from "@/lib/biometric";
import { getKeepLast, KEEP_OPTIONS, lastPrune, setKeepLast } from "@/lib/retention";
import { ArranqueDiagnostico } from "./ArranqueDiagnostico";

const smallButton =
  "rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-200 hover:bg-neutral-900 disabled:opacity-40";

export function ConservarMensajes() {
  const [keep, setKeep] = useState(200);
  const [last, setLast] = useState<{ at: number; deleted: number } | null>(null);

  useEffect(() => {
    setKeep(getKeepLast());
    setLast(lastPrune());
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-neutral-200">Mensajes que se conservan por chat</span>
          <span className="mt-0.5 block text-xs text-neutral-500">
            Si un chat tiene más, los más viejos se borran solos (con sus archivos y reacciones). Los destacados
            nunca se borran. Se revisa al abrir el chat, a lo más cada 6 horas, y lo hace quien sea fundador o
            administrador. Borrar es definitivo para todos.
          </span>
        </span>
        <select
          value={keep}
          onChange={(e) => {
            const n = Number(e.target.value);
            setKeepLast(n);
            setKeep(n);
          }}
          className="mt-0.5 shrink-0 rounded-md border border-neutral-800 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-200"
          aria-label="Mensajes que se conservan por chat"
        >
          {KEEP_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n === 0 ? "Todos" : n}
            </option>
          ))}
        </select>
      </div>
      {last && (
        <p className="text-xs text-neutral-500">
          Última limpieza: {last.deleted} {last.deleted === 1 ? "mensaje" : "mensajes"} ({new Date(last.at).toLocaleString("es-MX")}).
        </p>
      )}
    </div>
  );
}

export function AccesoFaceId({ uid }: { uid: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(hasBiometric(uid)), [uid]);

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-neutral-200">Acceso rápido con Face ID</span>
          <span className="mt-0.5 block text-xs text-neutral-500">
            {on
              ? "Activo en este dispositivo: tres toques en «Latencia media» del monitor piden Face ID y abren la consola."
              : "Sin activar. La primera vez que des tres toques en «Latencia media» del monitor se configura."}{" "}
            Escribir la palabra de siempre en el buscador sigue entrando sin Face ID.
          </span>
        </span>
        {on && (
          <button
            type="button"
            className={smallButton}
            onClick={() => {
              removeBiometric();
              setOn(false);
            }}
          >
            Quitar
          </button>
        )}
      </div>
      <ArranqueDiagnostico />
    </div>
  );
}
