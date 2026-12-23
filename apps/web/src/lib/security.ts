import { sha256Hex } from '@fina/core';

/**
 * Bloqueo local con PIN o huella. El PIN nunca sale del dispositivo: solo se
 * guarda una huella lenta (PBKDF2 con sal) para que no se pueda adivinar
 * probando millones de PINs. Tras varios intentos fallidos hay que esperar.
 * La huella usa WebAuthn (el sensor del teléfono/PC).
 */
const PIN_KEY = 'fina:pin';
const BIO_KEY = 'fina:bio';
const FAILS_KEY = 'fina:pin-fails';
/** Vueltas de PBKDF2-SHA256: lento para quien adivina, rápido para ti (~0.1 s). */
export const PIN_ITERATIONS = 210_000;

interface PinRecord {
  salt: string;
  hash: string;
  /** 2 = PBKDF2. Sin versión = SHA-256 de antes (se actualiza al entrar). */
  v?: 2;
  iter?: number;
  len?: number;
}

const toHex = (buf: ArrayBuffer | Uint8Array) =>
  Array.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], (h) => parseInt(h, 16));

async function pbkdf2(pin: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations },
    key,
    256,
  );
  return toHex(bits);
}

/** Compara sin salir antes en el primer carácter distinto. */
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readRecord(): PinRecord | null {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    return raw ? (JSON.parse(raw) as PinRecord) : null;
  } catch {
    return null;
  }
}

export async function setPin(pin: string): Promise<void> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const rec: PinRecord = {
    v: 2,
    salt,
    iter: PIN_ITERATIONS,
    len: pin.length,
    hash: await pbkdf2(pin, salt, PIN_ITERATIONS),
  };
  localStorage.setItem(PIN_KEY, JSON.stringify(rec));
  resetPinFailures();
}

/** Revisa el PIN (sin contar intentos). Sin PIN guardado: no hay nada que revisar. */
export async function checkPin(pin: string): Promise<boolean> {
  const rec = readRecord();
  if (!rec) return true;
  if (rec.v === 2)
    return sameHex(await pbkdf2(pin, rec.salt, rec.iter ?? PIN_ITERATIONS), rec.hash);
  const ok = sameHex(await sha256Hex(`${rec.salt}:${pin}`), rec.hash);
  // PIN de una versión anterior: se guarda con la protección nueva.
  if (ok) await setPin(pin).catch(() => {});
  return ok;
}

/** Cuántos dígitos tiene tu PIN (para revisarlo justo al terminar de escribirlo). */
export function pinLength(): number | null {
  return readRecord()?.len ?? null;
}

export function hasPin(): boolean {
  return readRecord() !== null;
}

export function clearPin() {
  localStorage.removeItem(PIN_KEY);
  localStorage.removeItem(BIO_KEY);
  resetPinFailures();
}

// ——— Intentos fallidos ———

interface Fails {
  n: number;
  until: number;
}

/** Espera tras cada error a partir del 5.º: 30 s, 1 min, 5 min, 15 min y luego 1 hora. */
export function lockoutMs(failures: number): number {
  if (failures < 5) return 0;
  const steps = [30_000, 60_000, 5 * 60_000, 15 * 60_000];
  return steps[failures - 5] ?? 60 * 60_000;
}

function readFails(): Fails {
  try {
    const raw = localStorage.getItem(FAILS_KEY);
    const f = raw ? (JSON.parse(raw) as Partial<Fails>) : {};
    return { n: Number(f.n) || 0, until: Number(f.until) || 0 };
  } catch {
    return { n: 0, until: 0 };
  }
}

/** Hasta cuándo hay que esperar para volver a intentar (0 = ya puedes). */
export function pinLockedUntil(now = Date.now()): number {
  const { until } = readFails();
  return until > now ? until : 0;
}

export function pinFailures(): number {
  return readFails().n;
}

function recordFailure(now: number): number {
  const n = readFails().n + 1;
  const wait = lockoutMs(n);
  const until = wait ? now + wait : 0;
  try {
    localStorage.setItem(FAILS_KEY, JSON.stringify({ n, until }));
  } catch {
    /* sin almacenamiento */
  }
  return until;
}

export function resetPinFailures() {
  try {
    localStorage.removeItem(FAILS_KEY);
  } catch {
    /* sin almacenamiento */
  }
}

export type PinResult = { ok: true } | { ok: false; lockedUntil: number; failures: number };

/** Revisa el PIN contando intentos: tras varios errores hay que esperar. */
export async function verifyPin(pin: string, now = Date.now()): Promise<PinResult> {
  const locked = pinLockedUntil(now);
  if (locked) return { ok: false, lockedUntil: locked, failures: pinFailures() };
  if (await checkPin(pin)) {
    resetPinFailures();
    return { ok: true };
  }
  const until = recordFailure(now);
  return { ok: false, lockedUntil: until, failures: pinFailures() };
}

/** "0:30", "4:59", "59:00" */
export function formatWait(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ——— Huella / Face ID ———

export function biometricAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential && window.isSecureContext;
}

export function hasBiometric(): boolean {
  try {
    return !!localStorage.getItem(BIO_KEY);
  } catch {
    return false;
  }
}

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function enrollBiometric(): Promise<boolean> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Fina' },
      user: {
        id: crypto.getRandomValues(new Uint8Array(16)),
        name: 'fina-local',
        displayName: 'Fina',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!cred) return false;
  localStorage.setItem(BIO_KEY, b64(cred.rawId));
  return true;
}

export async function verifyBiometric(): Promise<boolean> {
  const id = localStorage.getItem(BIO_KEY);
  if (!id) return false;
  try {
    const res = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(id) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    if (res) resetPinFailures();
    return !!res;
  } catch {
    return false;
  }
}
