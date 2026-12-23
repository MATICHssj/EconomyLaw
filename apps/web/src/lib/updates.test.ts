import { describe, expect, it } from 'vitest';
import { buildOf, isTrustedApkUrl, pickApk } from '@/lib/updates';

describe('actualizaciones de Android', () => {
  it('solo acepta APKs de las versiones del repositorio de Fina', () => {
    expect(
      isTrustedApkUrl('https://github.com/MATICHssj/EconomyLaw/releases/latest/download/fina.apk'),
    ).toBe(true);
    expect(
      isTrustedApkUrl('https://github.com/MATICHssj/EconomyLaw/releases/download/v0.1.42/fina.apk'),
    ).toBe(true);
    expect(isTrustedApkUrl('http://github.com/MATICHssj/EconomyLaw/releases/x/fina.apk')).toBe(
      false,
    );
    expect(isTrustedApkUrl('https://github.com/otro/repo/releases/latest/download/fina.apk')).toBe(
      false,
    );
    expect(
      isTrustedApkUrl('https://github.com.evil.mx/MATICHssj/EconomyLaw/releases/fina.apk'),
    ).toBe(false);
    expect(isTrustedApkUrl('https://evil.mx/MATICHssj/EconomyLaw/releases/fina.apk')).toBe(false);
    expect(isTrustedApkUrl('no es url')).toBe(false);
  });

  it('elige fina.apk y su huella SHA-256 de GitHub', () => {
    const hash = 'a'.repeat(64);
    expect(
      pickApk([
        {
          name: 'fina.aab',
          browser_download_url:
            'https://github.com/MATICHssj/EconomyLaw/releases/download/v0.1.9/fina.aab',
        },
        {
          name: 'fina.apk',
          browser_download_url:
            'https://github.com/MATICHssj/EconomyLaw/releases/download/v0.1.9/fina.apk',
          digest: `sha256:${hash}`,
        },
      ]),
    ).toEqual({
      url: 'https://github.com/MATICHssj/EconomyLaw/releases/download/v0.1.9/fina.apk',
      sha256: hash,
    });
    // De otro lado: se ignora.
    expect(
      pickApk([{ name: 'fina.apk', browser_download_url: 'https://evil.mx/fina.apk' }]),
    ).toEqual({});
    expect(pickApk(undefined)).toEqual({});
  });

  it('lee el número de versión de la etiqueta', () => {
    expect(buildOf('v0.1.42')).toBe(42);
    expect(buildOf('0.1.7')).toBe(7);
    expect(buildOf('beta')).toBeNull();
  });
});
