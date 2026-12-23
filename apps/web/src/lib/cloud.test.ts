import { describe, expect, it } from 'vitest';
import { migrationPlan, setMigration, wantsMigration } from './cloud';
import { nativeGoogleCode } from './firebase';

describe('pasar del teléfono a la nube', () => {
  const empty = { onboarded: false, docs: 0 };
  it('cuenta nueva y datos en el teléfono: se suben solos', () => {
    expect(migrationPlan(empty, { onboarded: true, docs: 12 })).toBe('auto');
  });
  it('la cuenta ya tiene datos: pregunta antes de juntar', () => {
    expect(migrationPlan({ onboarded: true, docs: 40 }, { onboarded: true, docs: 12 })).toBe('ask');
  });
  it('el teléfono no tiene nada: no hace nada', () => {
    expect(migrationPlan({ onboarded: true, docs: 40 }, empty)).toBe('none');
    expect(migrationPlan(empty, empty)).toBe('none');
  });
  it('solo terminó la bienvenida en el teléfono: no pisa una cuenta con datos', () => {
    expect(migrationPlan({ onboarded: true, docs: 5 }, { onboarded: true, docs: 0 })).toBe('none');
  });
  it('recuerda que hay datos por subir', () => {
    setMigration(true);
    expect(wantsMigration()).toBe(true);
    setMigration(false);
    expect(wantsMigration()).toBe(false);
  });
});

describe('errores de Google en la app de Android', () => {
  it('cerrar el selector no es un error grave', () => {
    expect(nativeGoogleCode('Google Sign-In failed: activity is cancelled by the user.')).toBe(
      'auth/popup-closed-by-user',
    );
  });
  it('huella SHA-1 sin registrar', () => {
    expect(
      nativeGoogleCode('Google Sign-In failed: [28444] Developer console is not set up correctly.'),
    ).toBe('fina/google-sha1');
  });
  it('sin cuenta de Google en el teléfono', () => {
    expect(nativeGoogleCode('Google Sign-In failed: No credentials available')).toBe(
      'fina/google-no-account',
    );
  });
});
