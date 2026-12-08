/**
 * boot.ts — Tiempos de arranque (solo para diagnóstico, en este dispositivo).
 *
 * Marca cuánto tarda cada paso desde que carga la página hasta que la sesión
 * está abierta. Guarda los últimos arranques en localStorage ("canal:arranque")
 * y se ven en Configuración. No guarda nada personal: solo nombres de paso y
 * milisegundos.
 */

const KEY = "canal:arranque";
const MAX_BOOTS = 6;

export interface BootRun {
  at: number;
  steps: { n: string; ms: number }[];
}

let t0 = 0;
let current: BootRun | null = null;

function now(): number {
  return typeof performance !== "undefined" ? Math.round(performance.now()) : Date.now();
}

/** Marca un paso (ms desde que cargó la página). Solo la primera vez que se nombra. */
export function bootMark(name: string): void {
  if (typeof window === "undefined") return;
  if (!current) {
    t0 = 0;
    current = { at: Date.now(), steps: [] };
  }
  if (current.steps.some((s) => s.n === name)) return;
  current.steps.push({ n: name, ms: now() - t0 });
}

/** Guarda este arranque (se llama cuando ya se sabe el resultado final). */
export function bootDone(name: string): void {
  bootMark(name);
  if (!current) return;
  try {
    const list = readBoots().filter((b) => b.at !== current?.at);
    list.unshift(current);
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_BOOTS)));
  } catch {
    // Sin almacenamiento: no hay diagnóstico.
  }
}

export function readBoots(): BootRun[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return (raw as BootRun[]).filter(
      (b) => typeof b?.at === "number" && Array.isArray(b.steps) && b.steps.every((s) => typeof s?.n === "string" && typeof s?.ms === "number")
    );
  } catch {
    return [];
  }
}

export function clearBoots(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada.
  }
}
