import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { SmtpMailer, buildMessage, isSafeEmail, type MailMessage, type SmtpSocket } from '../src/lib/mailer';
import { MemoryStore } from '../src/lib/store';
import { checkCode, maskEmail, storeCode } from '../src/security';
import type { Env } from '../src/env';
import type { VerifiedUser } from '../src/lib/google';

class FakeKV {
  m = new Map<string, string>();
  async get(k: string) {
    return this.m.get(k) ?? null;
  }
  async put(k: string, v: string) {
    this.m.set(k, v);
  }
  async delete(k: string) {
    this.m.delete(k);
  }
}

class FakeMailer {
  sent: MailMessage[] = [];
  async send(m: MailMessage) {
    this.sent.push(m);
  }
}

const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
const base = { FIREBASE_PROJECT_ID: 'demo', ALLOWED_ORIGINS: 'https://app.test', APP_URL: 'https://app.test' };
/** Token falso para pruebas: "uid|correo|verificado". */
const verifyToken = async (token: string): Promise<VerifiedUser> => {
  const [uid, email, v] = token.split('|');
  if (!uid) throw new Error('sin usuario');
  return { uid, email: email || undefined, emailVerified: v === '1' };
};

function setup(withMail = true) {
  const store = new MemoryStore();
  const mailer = new FakeMailer();
  const kv = new FakeKV();
  const env = { ...base, KV: kv, ...(withMail ? { SMTP_USER: 'fina.app@gmail.com', SMTP_PASS: 'xxxx' } : {}) } as unknown as Env;
  const app = createApp(() => store, { verifyToken, mailer: () => mailer });
  const call = (path: string, body: unknown, token = 'ana|ana@correo.com|1') =>
    app.request(path, { method: 'POST', body: JSON.stringify(body), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } }, env, ctx);
  const lastCode = () => mailer.sent.at(-1)!.text.match(/(\d{3}) (\d{3})/)!.slice(1).join('');
  return { store, mailer, kv, call, lastCode };
}

async function seed(store: MemoryStore) {
  await store.set('users/ana', { profile: { name: 'Ana', onboarded: true }, settings: { theme: 'dark', pinEnabled: true, budgetMethod: 'zero' } });
  await store.set('users/ana/transactions/t1', { id: 't1' });
  await store.set('users/ana/transactions/t2', { id: 't2' });
  await store.set('users/ana/accounts/a1', { id: 'a1' });
  await store.set('users/ana/devices/tok', { token: 'tok' });
}

describe('códigos de seguridad por correo', () => {
  it('sin correo configurado no se manda nada (la app usa contraseña y PIN)', async () => {
    const { call, mailer } = setup(false);
    const r = await call('/api/security/code', { purpose: 'reset' });
    expect(await r.json()).toEqual({ sent: false });
    expect(mailer.sent).toHaveLength(0);
  });

  it('exige correo confirmado y espera entre códigos', async () => {
    const { call, mailer } = setup();
    expect((await call('/api/security/code', { purpose: 'reset' }, 'ana|ana@correo.com|0')).status).toBe(403);
    const ok = await call('/api/security/code', { purpose: 'reset' });
    expect(await ok.json()).toEqual({ sent: true, to: 'an•••@correo.com' });
    expect(mailer.sent[0]!.to).toBe('ana@correo.com');
    expect(mailer.sent[0]!.subject).toBe('Código para reiniciar tu Fina');
    expect((await call('/api/security/code', { purpose: 'reset' })).status).toBe(429);
    expect((await call('/api/security/code', { purpose: 'otra' })).status).toBe(400);
  });

  it('reiniciar: con el código correcto borra tus datos y conserva cuenta, seguridad y apariencia', async () => {
    const { call, store, mailer, lastCode } = setup();
    await seed(store);
    await store.patch('users/ana', { profile: { householdId: 'h1' } });
    await store.set('households/h1', { members: ['ana', 'beto'] });
    await store.set('households/h1/summaries/ana', { uid: 'ana' });
    await call('/api/security/code', { purpose: 'reset' });
    const code = lastCode();
    const bad = await call('/api/account/reset', { code: code === '000000' ? '111111' : '000000' });
    expect(bad.status).toBe(403);
    expect((await bad.json()) as { reason: string }).toMatchObject({ reason: 'wrong' });
    expect(await store.list('users/ana/transactions')).toHaveLength(2);

    const ok = await call('/api/account/reset', { code, device: 'Chrome en Android' });
    expect(ok.status).toBe(200);
    expect(await store.list('users/ana/transactions')).toHaveLength(0);
    expect(await store.list('users/ana/accounts')).toHaveLength(0);
    expect(await store.list('users/ana/devices')).toHaveLength(1);
    expect(await store.get('households/h1/summaries/ana')).toBeNull();
    expect(await store.get('households/h1')).toEqual({ members: ['beto'] });
    expect(await store.get('users/ana')).toEqual({ settings: { theme: 'dark', pinEnabled: true } });
    expect(mailer.sent.at(-1)!.subject).toBe('Se reinició tu Fina');
    expect(mailer.sent.at(-1)!.text).toContain('Chrome en Android');
    // El código es de un solo uso.
    expect((await call('/api/account/reset', { code })).status).toBe(403);
  });

  it('borrar la cuenta también pide el código', async () => {
    const { call, store } = setup();
    await seed(store);
    const r = await call('/api/account/delete', {});
    expect(r.status).toBe(403);
    expect(await store.get('users/ana')).not.toBeNull();
  });

  it('el código vence, y se bloquea tras 5 intentos', async () => {
    const kv = new FakeKV() as unknown as KVNamespace;
    await storeCode(kv, 'ana', 'reset', '123456', 0);
    expect(await checkCode(kv, 'ana', 'reset', '123456', 11 * 60_000)).toBe('expired');
    await storeCode(kv, 'ana', 'reset', '123456');
    for (let i = 0; i < 4; i++) expect(await checkCode(kv, 'ana', 'reset', '999999')).toBe('wrong');
    expect(await checkCode(kv, 'ana', 'reset', '999999')).toBe('locked');
    expect(await checkCode(kv, 'ana', 'reset', '123456')).toBe('expired');
  });

  it('avisos de inicio de sesión y cambio de contraseña', async () => {
    const { call, mailer } = setup();
    expect(await (await call('/api/security/alert', { type: 'signin', device: 'Safari en iPhone\r\nBcc: x' })).json()).toEqual({ sent: true });
    expect(mailer.sent[0]!.subject).toBe('Nuevo inicio de sesión en Fina');
    expect(mailer.sent[0]!.text).toContain('Safari en iPhone');
    expect(mailer.sent[0]!.text).not.toContain('\r\nBcc');
    expect((await call('/api/security/alert', { type: 'spam' })).status).toBe(400);
  });
});

describe('correo SMTP', () => {
  it('valida direcciones y oculta el correo', () => {
    expect(isSafeEmail('ana@correo.com')).toBe(true);
    expect(isSafeEmail('ana@correo.com\r\nBcc: x@y.com')).toBe(false);
    expect(isSafeEmail('no-es-correo')).toBe(false);
    expect(maskEmail('ana.lopez@gmail.com')).toBe('an•••@gmail.com');
  });

  it('arma el mensaje con acentos en base64', () => {
    const raw = buildMessage({ name: 'Fina', email: 'fina.app@gmail.com' }, { to: 'ana@correo.com', subject: 'Código', text: 'Hola, José', html: '<p>Hola</p>' });
    expect(raw).toContain('Subject: =?UTF-8?B?');
    expect(raw).toContain('Content-Type: text/html; charset=UTF-8');
    expect(raw.split('\r\n').some((l) => l.startsWith('.'))).toBe(false);
  });

  it('habla SMTP: saludo, AUTH, MAIL, RCPT, DATA', async () => {
    const written: string[] = [];
    const replies = ['220 hola', '250-smtp.gmail.com\r\n250 AUTH LOGIN', '334 VXNlcm5hbWU6', '334 UGFzc3dvcmQ6', '235 ok', '250 ok', '250 ok', '354 dale', '250 enviado'];
    const enc = new TextEncoder();
    let pull: ((v: Uint8Array) => void) | null = null;
    let next = 0;
    const readable = new ReadableStream<Uint8Array>({
      start(ctrl) {
        pull = (v) => ctrl.enqueue(v);
        pull(enc.encode(`${replies[next++]}\r\n`));
      },
    });
    const writable = new WritableStream<Uint8Array>({
      write(chunk) {
        written.push(new TextDecoder().decode(chunk));
        if (next < replies.length) pull!(enc.encode(`${replies[next++]}\r\n`));
      },
    });
    const sock: SmtpSocket = { readable, writable, close: async () => {} };
    const env = { SMTP_USER: 'fina.app@gmail.com', SMTP_PASS: 'clave' } as unknown as Env;
    await new SmtpMailer(env, () => sock).send({ to: 'ana@correo.com', subject: 'Hola', text: 'Prueba' });
    expect(written[0]).toBe('EHLO fina.app\r\n');
    expect(written[2]).toBe(`${btoa('fina.app@gmail.com')}\r\n`);
    expect(written[4]).toBe('MAIL FROM:<fina.app@gmail.com>\r\n');
    expect(written[5]).toBe('RCPT TO:<ana@correo.com>\r\n');
    expect(written[7]).toMatch(/\r\n\.\r\n$/);
    expect(written.at(-1)).toBe('QUIT\r\n');
  });
});
