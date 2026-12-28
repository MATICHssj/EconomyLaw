import { Hono, type Context, type Next } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { Env } from './env';
import { handleMessage } from './bot';
import { runDaily } from './cron';
import { handleBankEmail } from './email';
import { categorize, readReceipt } from './lib/ai';
import { verifyMetaSignature } from './lib/crypto';
import { FcmPusher } from './lib/fcm';
import { deleteAuthUser, verifyIdToken, type VerifiedUser } from './lib/google';
import { SmtpMailer, mailConfigured, type Mailer } from './lib/mailer';
import {
  CODE_ERRORS,
  SECURITY_PURPOSES,
  alertEmail,
  checkCode,
  cleanDevice,
  codeEmail,
  maskEmail,
  newCode,
  storeCode,
  type AlertType,
  type SecurityPurpose,
} from './security';
import { FirestoreStore, type Store } from './lib/store';
import { WhatsAppClient, extractMessages } from './lib/whatsapp';

type AppEnv = { Bindings: Env; Variables: { user: VerifiedUser } };

export interface AppOptions {
  /** Para pruebas: verificar el ID token sin ir a Google. */
  verifyToken?: (token: string, env: Env) => Promise<VerifiedUser>;
  /** Para pruebas: correo falso. */
  mailer?: (env: Env) => Mailer;
}

/** Datos de la persona que NO se borran al reiniciar: su cuenta, seguridad y apariencia. */
const KEEP_ON_RESET = new Set(['devices']);
const KEEP_SETTINGS = ['theme', 'accent', 'fontScale', 'iconStyle', 'privacyMode', 'pinEnabled', 'notifications', 'quietHours'];

export function createApp(makeStore: (env: Env) => Store = (env) => new FirestoreStore(env), opts: AppOptions = {}) {
  const app = new Hono<AppEnv>();
  const verify = opts.verifyToken ?? ((token: string, env: Env) => verifyIdToken(token, env.FIREBASE_PROJECT_ID));
  const mailerFor = opts.mailer ?? ((env: Env) => new SmtpMailer(env));
  app.use('*', secureHeaders());
  app.use(
    '/api/*',
    cors({
      origin: (origin, c) => {
        const allowed = (c.env.ALLOWED_ORIGINS ?? '').split(',').map((s: string) => s.trim()).filter(Boolean);
        return allowed.includes(origin) ? origin : null;
      },
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['authorization', 'content-type'],
      maxAge: 86400,
    }),
  );

  app.get('/', (c) => c.text('Fina API ✅'));
  app.get('/health', (c) => c.json({ ok: true, whatsapp: !!c.env.WHATSAPP_TOKEN, firestore: !!c.env.FIREBASE_SERVICE_ACCOUNT, ai: !!c.env.AI, mail: mailConfigured(c.env) }));

  // ——— WhatsApp ———
  // Verificación del webhook (Meta manda un GET al configurarlo).
  app.get('/whatsapp/webhook', (c) => {
    const mode = c.req.query('hub.mode');
    const token = c.req.query('hub.verify_token');
    const challenge = c.req.query('hub.challenge') ?? '';
    if (mode === 'subscribe' && c.env.WHATSAPP_VERIFY_TOKEN && token === c.env.WHATSAPP_VERIFY_TOKEN) return c.text(challenge);
    return c.text('Prohibido', 403);
  });

  app.post('/whatsapp/webhook', async (c) => {
    const raw = await c.req.text();
    if (!c.env.WHATSAPP_APP_SECRET || !(await verifyMetaSignature(c.env.WHATSAPP_APP_SECRET, raw, c.req.header('x-hub-signature-256') ?? null))) {
      return c.text('Firma inválida', 401);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return c.text('JSON inválido', 400);
    }
    const msgs = extractMessages(body as Parameters<typeof extractMessages>[0]);
    const deps = { env: c.env, store: makeStore(c.env), wa: new WhatsAppClient(c.env), kv: c.env.KV };
    // Respondemos 200 de inmediato; el procesamiento sigue en segundo plano.
    c.executionCtx.waitUntil(
      Promise.all(
        msgs.map(async (m) => {
          try {
            await handleMessage(deps, m);
          } catch (e) {
            console.error('bot error', e);
            await deps.wa.text(m.from, '😵 Tuve un problema procesando tu mensaje. Intenta de nuevo en un momento.').catch(() => {});
          }
        }),
      ),
    );
    return c.text('ok');
  });

  // ——— API para la app (requiere ID token de Firebase) ———
  const auth = async (c: Context<AppEnv>, next: Next) => {
    const h = c.req.header('authorization') ?? '';
    if (!h.startsWith('Bearer ')) return c.json({ error: 'Falta iniciar sesión' }, 401);
    try {
      c.set('user', await verify(h.slice(7), c.env));
    } catch {
      return c.json({ error: 'Sesión inválida' }, 401);
    }
    // Límite de frecuencia por usuario (60 solicitudes por minuto).
    const key = `rlapi:${c.get('user').uid}:${Math.floor(Date.now() / 60_000)}`;
    const n = Number((await c.env.KV.get(key)) ?? '0') + 1;
    await c.env.KV.put(key, String(n), { expirationTtl: 120 });
    if (n > 60) return c.json({ error: 'Demasiadas solicitudes' }, 429);
    await next();
  };

  app.post('/api/ai/categorize', auth, async (c) => {
    const { text } = await c.req.json<{ text?: string }>();
    if (!text || text.length > 300) return c.json({ categoryId: null });
    return c.json({ categoryId: await categorize(c.env, text).catch(() => null) });
  });

  app.post('/api/receipt', auth, async (c) => {
    const form = await c.req.formData();
    const file = form.get('image') as unknown as Blob | string | null;
    if (!file || typeof file === 'string' || file.size > 6 * 1024 * 1024) return c.json({ error: 'Imagen inválida (máx. 6 MB)' }, 400);
    const r = await readReceipt(c.env, new Uint8Array(await file.arrayBuffer())).catch(() => null);
    return c.json({ total: r?.total ?? null, merchant: r?.merchant ?? null, date: r?.date ?? null, text: '' });
  });

  // ——— Seguridad por correo ———
  type Body = { purpose?: string; code?: string; device?: string; type?: string };
  const readBody = (c: Context<AppEnv>) => c.req.json<Body>().catch((): Body => ({}));

  /** Manda un aviso sin hacer esperar a la app. */
  const notify = (c: Context<AppEnv>, type: AlertType, device: unknown) => {
    const u = c.get('user');
    if (!mailConfigured(c.env) || !u.email || !u.emailVerified) return;
    const p = mailerFor(c.env)
      .send(alertEmail(u.email, type, cleanDevice(device)))
      .catch((e) => console.error('aviso por correo', e));
    c.executionCtx.waitUntil(p);
  };

  /** Si el correo está configurado, reiniciar/borrar exige el código que llegó al correo. */
  const requireCode = async (c: Context<AppEnv>, purpose: SecurityPurpose, code: unknown) => {
    if (!mailConfigured(c.env)) return null;
    const r = await checkCode(c.env.KV, c.get('user').uid, purpose, String(code ?? ''));
    return r === 'ok' ? null : c.json({ error: CODE_ERRORS[r], reason: r }, 403);
  };

  const wipeUserData = async (store: Store, uid: string, keep: Set<string>) => {
    for (const col of await store.subcollections(`users/${uid}`)) {
      if (keep.has(col)) continue;
      const ids = await store.listIds(`users/${uid}/${col}`);
      for (let i = 0; i < ids.length; i += 400)
        await store.commit(ids.slice(i, i + 400).map((id) => ({ delete: `users/${uid}/${col}/${id}` })));
    }
  };

  /** Sale del hogar y quita los totales que compartía con su pareja. */
  const leaveHousehold = async (store: Store, uid: string) => {
    const hid = (await store.get<{ profile?: { householdId?: unknown } }>(`users/${uid}`))?.profile?.householdId;
    if (typeof hid !== 'string' || !/^[\w-]{1,80}$/.test(hid)) return;
    const h = await store.get<{ members?: string[] }>(`households/${hid}`);
    if (!h?.members?.includes(uid)) return;
    await store.delete(`households/${hid}/summaries/${uid}`);
    await store.patch(`households/${hid}`, { members: h.members.filter((m) => m !== uid) });
  };

  app.get('/api/security/status', auth, (c) =>
    c.json({ emailCodes: mailConfigured(c.env), emailVerified: c.get('user').emailVerified }),
  );

  /** Manda un código de 6 dígitos al correo de la cuenta. */
  app.post('/api/security/code', auth, async (c) => {
    const { purpose } = await readBody(c);
    if (!SECURITY_PURPOSES.includes(purpose as SecurityPurpose)) return c.json({ error: 'Acción inválida' }, 400);
    if (!mailConfigured(c.env)) return c.json({ sent: false });
    const u = c.get('user');
    if (!u.email || !u.emailVerified) return c.json({ error: 'Primero confirma tu correo.' }, 403);
    const kv = c.env.KV;
    if (await kv.get(`seccd:${u.uid}`)) return c.json({ error: 'Espera un minuto antes de pedir otro código.' }, 429);
    const hourKey = `sech:${u.uid}:${Math.floor(Date.now() / 3_600_000)}`;
    const n = Number((await kv.get(hourKey)) ?? '0') + 1;
    if (n > 5) return c.json({ error: 'Pediste muchos códigos. Intenta en una hora.' }, 429);
    await kv.put(hourKey, String(n), { expirationTtl: 3700 });
    const code = newCode();
    await storeCode(kv, u.uid, purpose as SecurityPurpose, code);
    try {
      await mailerFor(c.env).send(codeEmail(u.email, purpose as SecurityPurpose, code));
    } catch (e) {
      console.error('código por correo', e);
      return c.json({ error: 'No pude mandar el correo. Intenta en un momento.' }, 502);
    }
    await kv.put(`seccd:${u.uid}`, '1', { expirationTtl: 60 });
    return c.json({ sent: true, to: maskEmail(u.email) });
  });

  /** Avisos por correo: nuevo inicio de sesión o cambio de contraseña. */
  app.post('/api/security/alert', auth, async (c) => {
    const { type, device } = await readBody(c);
    if (type !== 'signin' && type !== 'password') return c.json({ error: 'Aviso inválido' }, 400);
    const u = c.get('user');
    if (!mailConfigured(c.env) || !u.email || !u.emailVerified) return c.json({ sent: false });
    const dayKey = `secal:${u.uid}:${new Date().toISOString().slice(0, 10)}`;
    const n = Number((await c.env.KV.get(dayKey)) ?? '0') + 1;
    if (n > 10) return c.json({ sent: false });
    await c.env.KV.put(dayKey, String(n), { expirationTtl: 90_000 });
    notify(c, type, device);
    return c.json({ sent: true });
  });

  /** Reiniciar desde cero: borra tus datos pero conserva tu cuenta, tu seguridad y tu apariencia. */
  app.post('/api/account/reset', auth, async (c) => {
    const body = await readBody(c);
    const denied = await requireCode(c, 'reset', body.code);
    if (denied) return denied;
    const { uid } = c.get('user');
    const store = makeStore(c.env);
    const meta = await store.get<{ settings?: Record<string, unknown> }>(`users/${uid}`);
    await leaveHousehold(store, uid);
    await wipeUserData(store, uid, KEEP_ON_RESET);
    const settings = Object.fromEntries(Object.entries(meta?.settings ?? {}).filter(([k]) => KEEP_SETTINGS.includes(k)));
    await store.set(`users/${uid}`, Object.keys(settings).length ? { settings } : {});
    notify(c, 'reset', body.device);
    return c.json({ ok: true });
  });

  /** Borrar cuenta: elimina TODO en cascada (datos, vínculo de WhatsApp y usuario). */
  app.post('/api/account/delete', auth, async (c) => {
    const body = await readBody(c);
    const denied = await requireCode(c, 'delete', body.code);
    if (denied) return denied;
    const { uid } = c.get('user');
    const store = makeStore(c.env);
    await leaveHousehold(store, uid);
    await wipeUserData(store, uid, new Set());
    await store.delete(`users/${uid}`);
    for (const l of await store.query<{ id: string }>('waLinks', [['uid', '==', uid]])) await store.delete(`waLinks/${l.id}`);
    notify(c, 'delete', body.device);
    await deleteAuthUser(c.env, uid);
    return c.json({ ok: true });
  });

  return app;
}

const app = createApp();

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const store = new FirestoreStore(env);
    ctx.waitUntil(runDaily({ store, kv: env.KV, push: new FcmPusher(env, store), wa: env.WHATSAPP_TOKEN ? new WhatsAppClient(env) : undefined }).then((r) => console.log('cron', r)));
  },
  async email(message: ForwardableEmailMessage, env: Env, ctx: ExecutionContext) {
    const store = new FirestoreStore(env);
    const raw = await new Response(message.raw).arrayBuffer();
    const r = await handleBankEmail({ store, push: new FcmPusher(env, store) }, { to: message.to, from: message.from, raw });
    if (r === 'unknown-user') message.setReject('Destinatario desconocido');
    void ctx;
  },
} satisfies ExportedHandler<Env>;
