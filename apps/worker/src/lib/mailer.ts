import { connect } from 'cloudflare:sockets';
import type { Env } from '../env';

/**
 * Correo saliente por SMTP (por defecto Gmail con "contraseña de aplicación":
 * gratis y sin tarjeta). Se usa solo para seguridad: códigos para reiniciar o
 * borrar tu cuenta y avisos ("se inició sesión", "cambió tu contraseña").
 *
 * Secretos: SMTP_USER (la cuenta de Gmail de la app) y SMTP_PASS (contraseña de
 * aplicación). Opcionales: SMTP_HOST (smtp.gmail.com) y SMTP_PORT (465, TLS).
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(m: MailMessage): Promise<void>;
}

export function mailConfigured(env: Env): boolean {
  return !!(env.SMTP_USER && env.SMTP_PASS);
}

/** Conexión TCP con TLS. En las pruebas se inyecta una falsa. */
export interface SmtpSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  close(): Promise<void>;
}
export type SocketFactory = (host: string, port: number) => SmtpSocket;

const cloudflareSocket: SocketFactory = (hostname, port) => connect({ hostname, port }, { secureTransport: 'on', allowHalfOpen: false });

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
export const isSafeEmail = (e: string) => e.length <= 254 && EMAIL_RE.test(e) && !/[\r\n]/.test(e);

const enc = new TextEncoder();
const b64 = (s: string) => {
  let bin = '';
  for (const byte of enc.encode(s)) bin += String.fromCharCode(byte);
  return btoa(bin);
};
const wrap76 = (s: string) => s.replace(/.{1,76}/g, (l) => `${l}\r\n`);
/** Encabezado con acentos: =?UTF-8?B?...?= */
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

/** Arma el mensaje (texto + HTML) con todo en base64: acentos seguros y sin líneas que empiecen con ".". */
export function buildMessage(from: { name: string; email: string }, m: MailMessage, now = new Date()): string {
  const boundary = `fina-${crypto.randomUUID()}`;
  const headers = [
    `From: ${encodeHeader(from.name)} <${from.email}>`,
    `To: <${m.to}>`,
    `Subject: ${encodeHeader(m.subject)}`,
    `Date: ${now.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@fina.app>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const part = (type: string, body: string) =>
    [`--${boundary}`, `Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', wrap76(b64(body))].join('\r\n');
  const parts = [part('text/plain', m.text)];
  if (m.html) parts.push(part('text/html', m.html));
  return `${headers.join('\r\n')}\r\n\r\n${parts.join('')}--${boundary}--`;
}

/** Cliente SMTP mínimo: EHLO, AUTH LOGIN, MAIL FROM, RCPT TO, DATA, QUIT. */
export class SmtpMailer implements Mailer {
  constructor(
    private env: Env,
    private socket: SocketFactory = cloudflareSocket,
  ) {}

  async send(m: MailMessage): Promise<void> {
    const user = this.env.SMTP_USER;
    const pass = this.env.SMTP_PASS;
    if (!user || !pass) throw new Error('Correo no configurado');
    if (!isSafeEmail(m.to)) throw new Error('Correo de destino inválido');
    const sock = this.socket(this.env.SMTP_HOST ?? 'smtp.gmail.com', Number(this.env.SMTP_PORT ?? 465));
    const writer = sock.writable.getWriter();
    const reader = sock.readable.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const reply = async (): Promise<number> => {
      for (;;) {
        // Una respuesta termina en una línea "NNN texto" (las intermedias son "NNN-texto").
        const lines = buf.split('\r\n');
        const done = lines.findIndex((l) => /^\d{3} /.test(l) || /^\d{3}$/.test(l));
        if (done >= 0 && done < lines.length - 1) {
          buf = lines.slice(done + 1).join('\r\n');
          return Number(lines[done]!.slice(0, 3));
        }
        const { value, done: end } = await reader.read();
        if (end) throw new Error('El servidor de correo cerró la conexión');
        buf += dec.decode(value, { stream: true });
      }
    };
    const expect = async (codes: number[], step: string) => {
      const code = await reply();
      if (!codes.includes(code)) throw new Error(`SMTP ${step}: ${code}`);
    };
    const cmd = async (line: string, codes: number[], step: string) => {
      await writer.write(enc.encode(`${line}\r\n`));
      await expect(codes, step);
    };
    try {
      await expect([220], 'saludo');
      await cmd('EHLO fina.app', [250], 'EHLO');
      await cmd('AUTH LOGIN', [334], 'AUTH');
      await cmd(b64(user), [334], 'usuario');
      await cmd(b64(pass), [235], 'contraseña');
      await cmd(`MAIL FROM:<${user}>`, [250], 'MAIL FROM');
      await cmd(`RCPT TO:<${m.to}>`, [250, 251], 'RCPT TO');
      await cmd('DATA', [354], 'DATA');
      const msg = buildMessage({ name: this.env.MAIL_FROM_NAME ?? 'Fina', email: user }, m);
      await cmd(`${msg}\r\n.`, [250], 'mensaje');
      await writer.write(enc.encode('QUIT\r\n')).catch(() => {});
    } finally {
      await sock.close().catch(() => {});
    }
  }
}
