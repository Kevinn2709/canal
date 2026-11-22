/**
 * audioSession.ts — Que la app no corte la música de otras apps.
 *
 * En el iPhone, cuando una página activa su audio (el tono de mensajes y de
 * llamadas usa Web Audio), puede quedarse con la sesión de audio del teléfono
 * y pausar Spotify / Apple Music. Con la API Audio Session (Safari 17+) se
 * pide el modo "ambient": los tonos suenan mezclados con la música (y respetan
 * el interruptor de silencio).
 *
 * Cuando hace falta el audio completo —llamada, grabar o escuchar una nota de
 * voz, ver un video— se vuelve a "auto" (lo que el navegador hacía antes) y al
 * terminar se regresa a "ambient". Si el navegador no tiene la API, no se hace
 * nada.
 */

type SessionType = "auto" | "playback" | "transient" | "transient-solo" | "ambient" | "play-and-record";

/** Quién está usando el audio completo ahora mismo. */
const holders = new Set<string>();

function setType(type: SessionType): void {
  try {
    const session = (navigator as unknown as { audioSession?: { type: SessionType } }).audioSession;
    if (session && session.type !== type) session.type = type;
  } catch {
    // Navegador sin la API o que no deja cambiarla.
  }
}

/** Tonos cortos de la app: mezclados con la música, sin pausarla. */
export function mixWithOthers(): void {
  if (holders.size === 0) setType("ambient");
}

/** Llamada, grabación, nota de voz o video: audio completo mientras dure. */
export function takeAudio(owner: string): void {
  holders.add(owner);
  setType("auto");
}

/** Terminó: si nadie más lo usa, vuelve a mezclarse con la música. */
export function releaseAudio(owner: string): void {
  if (!holders.delete(owner)) return;
  if (holders.size === 0) setType("ambient");
}
