import { beforeEach, describe, expect, it } from 'vitest';
import { sha256Hex } from '@fina/core';
import {
  checkPin,
  clearPin,
  formatWait,
  hasPin,
  lockoutMs,
  pinFailures,
  pinLength,
  pinLockedUntil,
  setPin,
  verifyPin,
} from '@/lib/security';

describe('PIN', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('se guarda con PBKDF2, sal y largo; nunca el PIN', async () => {
    await setPin('4821');
    const raw = localStorage.getItem('fina:pin')!;
    expect(raw).not.toContain('4821');
    const rec = JSON.parse(raw) as { v: number; iter: number; len: number; salt: string };
    expect(rec.v).toBe(2);
    expect(rec.iter).toBeGreaterThanOrEqual(200_000);
    expect(rec.len).toBe(4);
    expect(rec.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(pinLength()).toBe(4);
    expect(await checkPin('4821')).toBe(true);
    expect(await checkPin('4822')).toBe(false);
  });

  it('el mismo PIN da huellas distintas (sal aleatoria)', async () => {
    await setPin('123456');
    const a = JSON.parse(localStorage.getItem('fina:pin')!).hash;
    await setPin('123456');
    const b = JSON.parse(localStorage.getItem('fina:pin')!).hash;
    expect(a).not.toBe(b);
  });

  it('un PIN de la versión anterior funciona y se actualiza a PBKDF2', async () => {
    const salt = 'ab'.repeat(16);
    localStorage.setItem(
      'fina:pin',
      JSON.stringify({ salt, hash: await sha256Hex(`${salt}:9090`) }),
    );
    expect(pinLength()).toBeNull();
    expect(await checkPin('1111')).toBe(false);
    expect(await checkPin('9090')).toBe(true);
    const rec = JSON.parse(localStorage.getItem('fina:pin')!);
    expect(rec.v).toBe(2);
    expect(rec.len).toBe(4);
    expect(await checkPin('9090')).toBe(true);
  });

  it('tras 5 errores hay que esperar, y la espera crece', async () => {
    await setPin('2468');
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) {
      const r = await verifyPin('0000', t0);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.lockedUntil).toBe(0);
    }
    const fifth = await verifyPin('0000', t0);
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) expect(fifth.lockedUntil).toBe(t0 + 30_000);
    // Mientras espera, ni el PIN correcto entra.
    expect((await verifyPin('2468', t0 + 1000)).ok).toBe(false);
    expect(pinLockedUntil(t0 + 1000)).toBe(t0 + 30_000);
    // Pasada la espera, otro error = espera más larga.
    const sixth = await verifyPin('0000', t0 + 31_000);
    if (!sixth.ok) expect(sixth.lockedUntil).toBe(t0 + 31_000 + 60_000);
    // El correcto, ya sin espera, entra y reinicia el contador.
    expect((await verifyPin('2468', t0 + 100_000)).ok).toBe(true);
    expect(pinFailures()).toBe(0);
  });

  it('esperas: 30 s, 1, 5, 15 min y luego 1 hora', () => {
    expect([4, 5, 6, 7, 8, 9, 20].map(lockoutMs)).toEqual([
      0, 30_000, 60_000, 300_000, 900_000, 3_600_000, 3_600_000,
    ]);
    expect(formatWait(30_000)).toBe('0:30');
    expect(formatWait(299_100)).toBe('5:00');
  });

  it('quitar el PIN borra también los intentos', async () => {
    await setPin('1357');
    await verifyPin('0000');
    clearPin();
    expect(hasPin()).toBe(false);
    expect(pinFailures()).toBe(0);
  });
});
