import { expect, test } from '@playwright/test';

test('lo que debes a meses, y un recordatorio de Netflix que se cobra solo', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Lu');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  // Desde "Debes" en Inicio llegas a todo lo que debes, con lo que compraste a meses.
  await page.getByRole('region', { name: 'Tu dinero hoy' }).getByRole('link', { name: /Debes/ }).click();
  await expect(page.getByRole('heading', { name: 'Lo que debes' })).toBeVisible();
  await expect(page.getByText(/Lo que compraste a meses/)).toBeVisible();
  await expect(page.getByText(/de 12 pagos · terminas en/)).toBeVisible();
  await expect(page.getByText(/quedas libre de mensualidades en/)).toBeVisible();

  // Recordatorio desde un ejemplo: Netflix se cobra solo.
  await page.goto('./#/pagos');
  await page.getByRole('button', { name: 'Recordatorio' }).click();
  const sheet = page.getByRole('dialog', { name: 'Nuevo recordatorio de pago' });
  await sheet.getByRole('button', { name: 'Netflix' }).click();
  await expect(sheet.getByRole('radio', { name: 'Se cobra solo' })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByLabel('Monto', { exact: true }).fill('299');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Netflix' }).first()).toContainText('se cobra solo');
  expect(errors).toEqual([]);
});
