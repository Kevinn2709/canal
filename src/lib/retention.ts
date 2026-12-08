/**
 * retention.ts — Cuántos mensajes se conservan por chat (en este dispositivo).
 *
 * Si hay más, los más viejos se borran solos (con sus reacciones y archivos),
 * salvo los destacados, que nunca se borran. Lo ejecuta cualquier fundador o
 * administrador al abrir un chat (las reglas de Firestore ya les permiten
 * borrar). 0 = no borrar nunca.
 */

const KEY = "canal:conservar";
const LAST_KEY = "canal:poda:ultima";
const RUN_KEY = "canal:poda:";
const EVERY_MS = 6 * 60 * 60 * 1000; // a lo más una revisión cada 6 h por chat

export const KEEP_OPTIONS = [0, 100, 150, 200, 300] as const;
export const DEFAULT_KEEP = 200;

export function getKeepLast(): number {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return DEFAULT_KEEP;
    const n = Number(raw);
    return (KEEP_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_KEEP;
  } catch {
    return DEFAULT_KEEP;
  }
}

export function setKeepLast(n: number): void {
  try {
    localStorage.setItem(KEY, String(n));
    // Una nueva cifra revisa todos los chats otra vez.
    Object.keys(localStorage)
      .filter((k) => k.startsWith(RUN_KEY) && k !== LAST_KEY)
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Sin almacenamiento.
  }
}

/** ¿Toca revisar este chat? (no más de una vez cada 6 h) */
export function shouldPrune(chatId: string): boolean {
  try {
    const at = Number(localStorage.getItem(RUN_KEY + chatId) ?? 0);
    return !at || Date.now() - at > EVERY_MS;
  } catch {
    return false;
  }
}

export function markPruned(chatId: string): void {
  try {
    localStorage.setItem(RUN_KEY + chatId, String(Date.now()));
  } catch {
    // Nada.
  }
}

export function recordPrune(deleted: number): void {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ at: Date.now(), deleted }));
  } catch {
    // Nada.
  }
}

export function lastPrune(): { at: number; deleted: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_KEY) ?? "null") as { at?: unknown; deleted?: unknown } | null;
    if (raw && typeof raw.at === "number" && typeof raw.deleted === "number") return { at: raw.at, deleted: raw.deleted };
  } catch {
    // Nada.
  }
  return null;
}
