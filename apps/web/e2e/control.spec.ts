import { expect, test } from '@playwright/test';

// PNG de 1×1 para la foto del ticket.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('control: cobros raros, por quincena, etiquetas y garantías', async ({ page }) => {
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

  // Cobros raros: Netflix subió de precio.
  await page.goto('./#/cobros');
  await expect(page.getByText('Netflix subió de precio')).toBeVisible();
  await expect(page.getByText(/\$360 más al año/)).toBeVisible();
  await page.getByRole('button', { name: 'Entendido' }).click();
  await expect(page.getByText('Todo se ve normal')).toBeVisible();

  // Por quincena: cambia los números de Inicio.
  await page.goto('./#/quincenas');
  await expect(page.getByText('Tus últimas quincenas')).toBeVisible();
  await page.getByRole('radio', { name: 'Por quincena' }).click();
  await page.getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByText('esta quincena').first()).toBeVisible();

  // Por persona o cosa: #coche lleva a sus gastos.
  await page.goto('./#/etiquetas');
  await expect(page.getByRole('link', { name: /^#firulais/ })).toBeVisible();
  await page.getByRole('link', { name: /^#coche/ }).click();
  await expect(page.getByLabel('Buscar movimientos')).toHaveValue('#coche');
  await expect(page.getByText('Gasolina').first()).toBeVisible();
  await expect(page.getByText('Croquetas')).toHaveCount(0);

  // Garantías: la plancha se vence pronto; a la licuadora le ponemos foto del ticket.
  await page.goto('./#/garantias');
  await expect(page.getByText('Plancha')).toBeVisible();
  await expect(page.getByText('Quedan 18 días')).toBeVisible();
  await page.getByText('Licuadora').click();
  const sheet = page.getByRole('dialog', { name: 'Editar movimiento' });
  await expect(sheet.getByText('Ticket y garantía')).toBeVisible();
  await expect(sheet.getByRole('button', { name: '1 año' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await sheet.getByLabel('Elegir foto del ticket').setInputFiles({
    name: 'ticket.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(sheet.getByRole('button', { name: 'Ver foto del ticket' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Ver foto del ticket' }).click();
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Foto del ticket' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar foto' }).click();

  expect(errors).toEqual([]);
});
