/**
 * sound.ts — Sonido corto para los mensajes nuevos (generado, sin archivos).
 *
 * Los navegadores solo dejan sonar audio después de que tocas la página una
 * vez; unlockAudio() se llama en el primer toque.
 *
 * Para no cortar la música de otras apps (iPhone): el audio de la página se
 * pide en modo "ambient" (ver audioSession.ts) y, cuando no está sonando
 * nada, se duerme (suspend) para no quedarse con el audio del teléfono. Se
 * despierta solo para el tono y vuelve a dormirse.
 */

import { mixWithOthers } from "./audioSession";

let ctx: AudioContext | null = null;
let ringing = 0;
let idleTimer: number | null = null;

function context(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Duerme el audio de la página un momento después de usarlo. */
function sleepSoon(ms = 700): void {
  if (idleTimer !== null) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    idleTimer = null;
    if (ctx && ringing === 0 && ctx.state === "running") void ctx.suspend().catch(() => undefined);
  }, ms);
}

/** Despierta el audio, toca `play` y lo vuelve a dormir. */
function withAudio(play: (c: AudioContext) => void): void {
  mixWithOthers();
  const c = context();
  if (!c) return;
  const run = () => {
    try {
      play(c);
    } catch {
      // Sin audio disponible.
    }
    sleepSoon();
  };
  if (c.state === "running") {
    run();
    return;
  }
  void c.resume().then(
    () => {
      if (c.state === "running") run();
    },
    () => undefined
  );
}

export function unlockAudio(): void {
  // Se despierta dentro del toque (así queda permitido) y se vuelve a dormir.
  withAudio(() => undefined);
}

function tone(c: AudioContext, freqs: number[], start: number, length: number, volume: number): void {
  const gain = c.createGain();
  gain.connect(c.destination);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
  gain.gain.setValueAtTime(volume, start + length - 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  for (const f of freqs) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, start);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }
}

/**
 * Tono de llamada: "in" (te llaman: doble timbre) u "out" (estás llamando:
 * tono de espera). Devuelve la función para pararlo.
 */
export function startRing(kind: "in" | "out"): () => void {
  ringing++;
  const play = () =>
    withAudio((c) => {
      const t = c.currentTime;
      if (kind === "in") {
        tone(c, [440, 480], t, 0.4, 0.16);
        tone(c, [440, 480], t + 0.6, 0.4, 0.16);
      } else {
        tone(c, [425], t, 1.0, 0.08);
      }
    });
  play();
  const timer = window.setInterval(play, kind === "in" ? 2500 : 3500);
  let stopped = false;
  return () => {
    window.clearInterval(timer);
    if (stopped) return;
    stopped = true;
    ringing = Math.max(0, ringing - 1);
    sleepSoon();
  };
}

export function playMessageSound(): void {
  // Solo si ya se desbloqueó con un toque (si no, el navegador no deja sonar).
  if (!ctx) return;
  withAudio((c) => {
    const t = c.currentTime;
    const gain = c.createGain();
    gain.connect(c.destination);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(1320, t + 0.1);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + 0.34);
  });
}
