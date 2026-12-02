import { expect, test } from '@playwright/test';

test('compra a plazos: simular un auto, guardarlo y marcar un pago', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Leo');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  await page.goto('./#/plazos');
  await page.getByRole('button', { name: 'Agregar o simular' }).click();
  const sheet = page.getByRole('dialog', { name: 'Compra a plazos' });
  await sheet.getByLabel('Precio total').fill('300000');
  await sheet.getByRole('button', { name: '20 %' }).click();
  await sheet.getByRole('button', { name: '4 años' }).click();
  const quote = sheet.getByRole('region', { name: 'Cuánto pagarías' });
  await expect(quote).toContainText(/\$6,7(59|60)/);
  await expect(quote).toContainText('48 pagos');
  await expect(quote).toContainText('Pagas de más');
  await sheet.getByRole('button', { name: 'Guardar y seguir mis pagos' }).click();
  await expect(sheet).toHaveCount(0);

  await expect(page.getByText('Pago 0 de 48')).toBeVisible();
  await expect(page.getByText('$240,000').first()).toBeVisible();
  await page.getByRole('button', { name: 'Ya lo pagué' }).first().click();
  await expect(page.getByText('Pago 1 de 48')).toBeVisible();

  await page.goto('./');
  await expect(page.getByRole('region', { name: 'Tu dinero hoy' }).getByRole('link', { name: /Debes/ })).toContainText(/pagas \$6,7\d\d/);
  expect(errors).toEqual([]);
});
