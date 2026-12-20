import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, cspString, workerOrigin } from './csp';

describe('política de seguridad (CSP)', () => {
  it('Firebase Hosting usa exactamente la misma política', () => {
    const fb = JSON.parse(
      readFileSync(resolve(process.cwd(), '../../firebase/firebase.json'), 'utf8'),
    ) as { hosting: { headers: { headers: { key: string; value: string }[] }[] } };
    const header = fb.hosting.headers[0]!.headers.find((h) => h.key === 'Content-Security-Policy');
    expect(header?.value).toBe(cspString({ header: true }));
  });

  it('no permite scripts en línea ni eval, ni objetos incrustados', () => {
    const scripts = CSP_DIRECTIVES['script-src']!;
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(CSP_DIRECTIVES['object-src']).toEqual(["'none'"]);
    expect(cspString()).not.toContain('frame-ancestors');
    expect(cspString({ header: true })).toContain("frame-ancestors 'none'");
  });

  it('el Worker con dominio propio se agrega; *.workers.dev ya está', () => {
    expect(workerOrigin('https://api.fina.mx/')).toBe('https://api.fina.mx');
    expect(workerOrigin('https://fina.cuenta.workers.dev')).toBeNull();
    expect(workerOrigin('http://inseguro.mx')).toBeNull();
    expect(workerOrigin('')).toBeNull();
    expect(cspString({ extraConnect: ['https://api.fina.mx'] })).toContain(
      'https://api.github.com https://api.fina.mx; frame-src',
    );
  });
});
