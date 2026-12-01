import { sha256Hex, timingSafeEqual } from './lib/crypto';
import type { MailMessage } from './lib/mailer';

/**
 * Seguridad por correo: códigos de 6 dígitos para acciones que no se pueden
 * deshacer (reiniciar o borrar la cuenta) y avisos cuando pasa algo importante.
 * Los códigos se guardan solo como hash, vencen en 10 minutos, son de un solo
 * uso y se bloquean tras 5 intentos.
 */
export type SecurityPurpose = 'reset' | 'delete';
export const SECURITY_PURPOSES: SecurityPurpose[] = ['reset', 'delete'];

const CODE_TTL = 600;
const MAX_TRIES = 5;

interface StoredCode {
  h: string;
  exp: number;
  tries: number;
}

const key = (uid: string, purpose: SecurityPurpose) => `sec:${purpose}:${uid}`;
const hashCode = (uid: string, purpose: SecurityPurpose, code: string) => sha256Hex(`${uid}:${purpose}:${code}`);

export function newCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return String(n).padStart(6, '0');
}

export async function storeCode(kv: KVNamespace, uid: string, purpose: SecurityPurpose, code: string, now = Date.now()): Promise<void> {
  const v: StoredCode = { h: await hashCode(uid, purpose, code), exp: now + CODE_TTL * 1000, tries: 0 };
  await kv.put(key(uid, purpose), JSON.stringify(v), { expirationTtl: CODE_TTL });
}

export type CodeCheck = 'ok' | 'wrong' | 'expired' | 'locked';

export async function checkCode(kv: KVNamespace, uid: string, purpose: SecurityPurpose, code: string, now = Date.now()): Promise<CodeCheck> {
  const raw = await kv.get(key(uid, purpose));
  if (!raw) return 'expired';
  const v = JSON.parse(raw) as StoredCode;
  if (v.exp < now) {
    await kv.delete(key(uid, purpose));
    return 'expired';
  }
  const clean = String(code ?? '').replace(/\D/g, '');
  if (clean.length === 6 && timingSafeEqual(await hashCode(uid, purpose, clean), v.h)) {
    await kv.delete(key(uid, purpose)); // un solo uso
    return 'ok';
  }
  v.tries += 1;
  if (v.tries >= MAX_TRIES) {
    await kv.delete(key(uid, purpose));
    return 'locked';
  }
  await kv.put(key(uid, purpose), JSON.stringify(v), { expirationTtl: Math.max(60, Math.ceil((v.exp - now) / 1000)) });
  return 'wrong';
}

export const CODE_ERRORS: Record<Exclude<CodeCheck, 'ok'>, string> = {
  wrong: 'El código no coincide. Revisa el correo e inténtalo de nuevo.',
  expired: 'El código venció o ya se usó. Pide uno nuevo.',
  locked: 'Demasiados intentos. Pide un código nuevo.',
};

/** "ana.lopez@gmail.com" → "an•••@gmail.com" */
export function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.split('@');
  return `${user.slice(0, 2)}•••@${domain}`;
}

/** Texto seguro para mostrar el dispositivo en un correo. */
export function cleanDevice(d: unknown): string {
  return String(d ?? '')
    .replace(/[^\p{L}\p{N} .,()/-]/gu, '')
    .slice(0, 60)
    .trim() || 'un dispositivo';
}

const when = (now: Date) =>
  now.toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'long', timeStyle: 'short' });

const ACTIONS: Record<SecurityPurpose, string> = {
  reset: 'reiniciar tu Fina (borrar tus movimientos y cuentas)',
  delete: 'borrar tu cuenta de Fina para siempre',
};

function html(title: string, paragraphs: string[], code?: string): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1f2330">
<div style="max-width:480px;margin:0 auto;padding:24px">
<div style="background:#fff;border-radius:16px;padding:24px;border:1px solid #e5e7eb">
<p style="margin:0 0 4px;color:#4f46e5;font-weight:bold">Fina</p>
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>
${code ? `<p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:8px 0 16px">${esc(code)}</p>` : ''}
${paragraphs.map((p) => `<p style="font-size:15px;line-height:1.5;margin:0 0 12px">${esc(p)}</p>`).join('\n')}
</div>
<p style="font-size:12px;color:#6b7280;margin:16px 4px">Este correo es automático. Fina nunca te pedirá tu contraseña ni este código por teléfono, WhatsApp o mensaje.</p>
</div></body></html>`;
}

function message(to: string, subject: string, title: string, paragraphs: string[], code?: string): MailMessage {
  const text = [title, code ? `\n${code}\n` : '', ...paragraphs, '', 'Fina nunca te pedirá tu contraseña ni este código por teléfono, WhatsApp o mensaje.']
    .filter((x) => x !== '')
    .join('\n\n');
  return { to, subject, text, html: html(title, paragraphs, code) };
}

export function codeEmail(to: string, purpose: SecurityPurpose, code: string): MailMessage {
  return message(
    to,
    purpose === 'reset' ? 'Código para reiniciar tu Fina' : 'Código para borrar tu cuenta de Fina',
    'Tu código de seguridad',
    [
      `Alguien (esperamos que tú) pidió ${ACTIONS[purpose]}. Escribe este código en la app para confirmarlo.`,
      'Vence en 10 minutos y solo sirve una vez.',
      'Si no fuiste tú, ignora este correo y cambia tu contraseña: sin este código no se puede borrar nada.',
    ],
    code.replace(/(\d{3})(\d{3})/, '$1 $2'),
  );
}

export type AlertType = 'signin' | 'password' | 'reset' | 'delete';

export function alertEmail(to: string, type: AlertType, device: string, now = new Date()): MailMessage {
  const at = when(now);
  switch (type) {
    case 'signin':
      return message(to, 'Nuevo inicio de sesión en Fina', 'Entraste a Fina desde otro dispositivo', [
        `Se inició sesión en tu cuenta el ${at} desde ${device}.`,
        'Si fuiste tú, no tienes que hacer nada.',
        'Si no fuiste tú, cambia tu contraseña ahora en Fina → Ajustes → Cuenta, o con “¿Olvidaste tu contraseña?” al entrar.',
      ]);
    case 'password':
      return message(to, 'Tu contraseña de Fina cambió', 'Cambiaste tu contraseña', [
        `Tu contraseña se cambió el ${at} desde ${device}.`,
        'Si no fuiste tú, usa “¿Olvidaste tu contraseña?” al entrar para recuperar tu cuenta.',
      ]);
    case 'reset':
      return message(to, 'Se reinició tu Fina', 'Tu Fina empezó desde cero', [
        `El ${at} se borraron tus movimientos, cuentas y metas desde ${device}. Tu cuenta y tu correo siguen activos.`,
        'Si no fuiste tú, cambia tu contraseña de inmediato. Si tienes un respaldo, puedes restaurarlo en Ajustes → Tus datos.',
      ]);
    case 'delete':
      return message(to, 'Tu cuenta de Fina fue borrada', 'Borramos tu cuenta', [
        `El ${at} se borró tu cuenta de Fina y todos tus datos desde ${device}.`,
        'Gracias por usar Fina. Si no fuiste tú, responde a este correo de inmediato.',
      ]);
  }
}
