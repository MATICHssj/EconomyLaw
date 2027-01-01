import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const FIXTURE = new URL('../../../packages/core/test-fixtures/nomina-cfdi40.xml', import.meta.url);

/** Hoy en México (como lo ve la app). */
function todayMx() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
}

test('recibo de nómina: qué te descuentan, qué cambió y subir el XML', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  for (let i = 0; i < 6; i++) {
    const next = page.getByRole('button', { name: 'Continuar' });
    if (!(await next.isVisible().catch(() => false))) break;
    await next.click();
  }
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  // Desde Más.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByRole('button', { name: /^Hojas, archivos y papeles/ }).click();
  await page.getByRole('link', { name: /Recibo de nómina/ }).click();
  await expect(page.getByText('Tu último recibo')).toBeVisible();
  await expect(page.getByText(/Te depositaron/).first()).toBeVisible();
  await expect(page.getByText('El impuesto sobre tu sueldo', { exact: false }).first()).toBeVisible();

  // ¿Qué cambió? horas extra y un descuento nuevo de Fonacot.
  const cambio = page.locator('section').filter({ hasText: '¿Qué cambió?' });
  await expect(cambio.getByText('Crédito Fonacot')).toBeVisible();
  await expect(cambio.getByText(/Nuevo descuento de/)).toBeVisible();
  await expect(page.getByText(/De cada \$100 que ganaste/)).toBeVisible();

  // Subir un XML de otra empresa con fecha de hoy.
  const xml = readFileSync(FIXTURE, 'utf8')
    .replaceAll('2026-11-30', todayMx())
    .replace(/UUID="[^"]+"/, 'UUID="e2e00000-0000-4000-8000-000000000001"');
  await page.getByLabel('Elegir recibos de nómina').setInputFiles({
    name: 'recibo.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from(xml),
  });
  await expect(page.getByText('Listo, guardamos tu recibo')).toBeVisible();
  await expect(page.getByText(/EMPRESA EJEMPLO & ASOCIADOS · pagado/)).toBeVisible();
  await expect(page.getByText('Tiempo extra doble').first()).toBeVisible();

  // El mismo otra vez: ya lo tenías.
  await page.getByLabel('Elegir recibos de nómina').setInputFiles({
    name: 'recibo.xml',
    mimeType: 'text/xml',
    buffer: Buffer.from(xml),
  });
  await expect(page.getByText('Ese recibo ya lo tenías.')).toBeVisible();

  // Ver uno y borrarlo (con deshacer).
  await page.getByRole('button', { name: /EMPRESA EJEMPLO & ASOCIADOS/ }).click();
  const sheet = page.getByRole('dialog', { name: /Recibo del/ });
  await expect(sheet.getByText('Lo que te descontaron')).toBeVisible();
  await sheet.getByRole('button', { name: 'Borrar recibo' }).click();
  await expect(page.getByText(/Recibo borrado/)).toBeVisible();

  expect(errors).toEqual([]);
});
