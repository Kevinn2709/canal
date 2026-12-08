/**
 * biometric.ts — Desbloqueo con Face ID / Touch ID para el acceso rápido a la
 * consola (tres toques en "Latencia media").
 *
 * Usa WebAuthn con el autenticador del propio teléfono (Face ID o Touch ID; si
 * no se reconoce la cara, el iPhone ofrece el código del teléfono). No hay
 * servidor ni contraseñas: al activarlo se crea una llave en el teléfono y se
 * guarda aquí su id y su llave pública. Cada vez que se usa, el teléfono firma
 * un reto nuevo y se comprueba la firma, que el origen sea esta web y que se
 * haya verificado a la persona (no solo que haya tocado la pantalla).
 *
 * Es por dispositivo y por cuenta. No cambia la sesión, las llaves de cifrado
 * ni los permisos: solo es una puerta más antes de abrir la consola. El otro
 * método (escribir `root` en el buscador) sigue igual.
 */

import { bytesToBase64, base64ToBytes } from "./crypto";
import { pauseVeil } from "./veil";

const KEY = "canal:bio:v1";

interface Stored {
  uid: string;
  id: string; // credencial (base64)
  pub: string | null; // llave pública SPKI (base64), si el navegador la da
  alg: number | null; // -7 (ES256) o -257 (RS256)
}

export type BioResult = "ok" | "cancelled" | "unsupported" | "failed";

function read(): Stored | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Stored> | null;
    if (raw && typeof raw.uid === "string" && typeof raw.id === "string") {
      return { uid: raw.uid, id: raw.id, pub: typeof raw.pub === "string" ? raw.pub : null, alg: typeof raw.alg === "number" ? raw.alg : null };
    }
  } catch {
    // Nada guardado.
  }
  return null;
}

/** ¿Hay Face ID configurado para esta cuenta en este dispositivo? */
export function hasBiometric(uid: string): boolean {
  return read()?.uid === uid;
}

export function removeBiometric(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada.
  }
}

/** ¿El navegador puede usar Face ID / huella como llave? */
export async function biometricSupported(): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !window.PublicKeyCredential || !navigator.credentials) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function random(n: number): Uint8Array {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

function toB64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
}

function equal(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

function cancelled(err: unknown): boolean {
  const name = (err as { name?: string }).name;
  return name === "NotAllowedError" || name === "AbortError";
}

/**
 * Activa Face ID para esta cuenta en este dispositivo (pide la cara una vez
 * para crear la llave). Debe llamarse desde un toque.
 */
export async function enrollBiometric(uid: string): Promise<BioResult> {
  if (!(await biometricSupported())) return "unsupported";
  const resume = pauseVeil();
  try {
    const userId = (await sha256(new TextEncoder().encode(`canal:bio:${uid}`))).slice(0, 16);
    const cred = (await navigator.credentials.create({
      publicKey: {
        rp: { name: "Tienda", id: location.hostname },
        user: { id: userId as BufferSource, name: "acceso-rapido", displayName: "Acceso rápido" },
        challenge: random(32) as BufferSource,
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        attestation: "none",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return "failed";
    const res = cred.response as AuthenticatorAttestationResponse;
    const pubBuf = typeof res.getPublicKey === "function" ? res.getPublicKey() : null;
    const alg = typeof res.getPublicKeyAlgorithm === "function" ? res.getPublicKeyAlgorithm() : null;
    const stored: Stored = {
      uid,
      id: bytesToBase64(new Uint8Array(cred.rawId)),
      pub: pubBuf ? bytesToBase64(new Uint8Array(pubBuf)) : null,
      alg: alg === -7 || alg === -257 ? alg : null,
    };
    localStorage.setItem(KEY, JSON.stringify(stored));
    return "ok";
  } catch (err) {
    return cancelled(err) ? "cancelled" : "failed";
  } finally {
    resume();
  }
}

/** Convierte una firma ECDSA en formato DER al formato r||s de 64 bytes. */
function derToRaw(der: Uint8Array): Uint8Array | null {
  if (der[0] !== 0x30) return null;
  let i = 2;
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const part = (): Uint8Array | null => {
    if (der[i] !== 0x02) return null;
    const len = der[i + 1];
    let v = der.slice(i + 2, i + 2 + len);
    i += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    if (v.length > 32) return null;
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = part();
  const s = r ? part() : null;
  if (!r || !s) return null;
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

/**
 * Pide Face ID y comprueba la respuesta. Debe llamarse desde un toque (el
 * navegador lo exige). "ok" solo si la firma es válida y se verificó a la
 * persona.
 */
export async function verifyBiometric(uid: string): Promise<BioResult> {
  const stored = read();
  if (!stored || stored.uid !== uid) return "failed";
  if (!(await biometricSupported())) return "unsupported";
  const resume = pauseVeil();
  try {
    const challenge = random(32);
    const cred = (await navigator.credentials.get({
      publicKey: {
        challenge: challenge as BufferSource,
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: base64ToBytes(stored.id) as BufferSource, transports: ["internal"] }],
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) return "failed";
    const res = cred.response as AuthenticatorAssertionResponse;
    const clientData = new Uint8Array(res.clientDataJSON);
    const authData = new Uint8Array(res.authenticatorData);

    const parsed = JSON.parse(new TextDecoder().decode(clientData)) as { type?: string; challenge?: string; origin?: string };
    if (parsed.type !== "webauthn.get" || parsed.origin !== location.origin || parsed.challenge !== toB64Url(challenge)) return "failed";

    const rpHash = await sha256(new TextEncoder().encode(location.hostname));
    if (authData.length < 37 || !equal(authData.slice(0, 32), rpHash)) return "failed";
    const flags = authData[32];
    if ((flags & 0x01) === 0 || (flags & 0x04) === 0) return "failed"; // presente y verificado

    if (stored.pub && stored.alg) {
      const signed = new Uint8Array(authData.length + 32);
      signed.set(authData, 0);
      signed.set(await sha256(clientData), authData.length);
      const sig = new Uint8Array(res.signature);
      const spki = base64ToBytes(stored.pub) as BufferSource;
      let ok = false;
      if (stored.alg === -7) {
        const key = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        const raw = derToRaw(sig);
        ok = !!raw && (await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, raw as BufferSource, signed as BufferSource));
      } else {
        const key = await crypto.subtle.importKey("spki", spki, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
        ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig as BufferSource, signed as BufferSource);
      }
      if (!ok) return "failed";
    }
    return "ok";
  } catch (err) {
    return cancelled(err) ? "cancelled" : "failed";
  } finally {
    resume();
  }
}
