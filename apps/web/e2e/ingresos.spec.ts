import { expect, test, type Page } from '@playwright/test';

/** Bienvenida hasta la pregunta de ingresos. */
async function toIncome(page: Page) {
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
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('me pagan otros días: cada 14 días, cambiar solo esta vez y ver por pago', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'));
  await toIncome(page);
  await page.goto('./#/ingresos');
  await expect(page.getByText('Los días 15 y último de cada mes')).toBeVisible();
  await page.getByRole('button', { name: 'Editar' }).click();
  const sheet = page.getByRole('dialog');

  // Días 10 y 25, no 15 y último.
  await sheet.getByLabel('Primer pago').selectOption('10');
  await sheet.getByLabel('Segundo pago').selectOption('25');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Los días 10 y 25 de cada mes')).toBeVisible();
  await expect(page.getByText('10 de enero')).toBeVisible();

  // Cada 14 días, contando desde un viernes que me pagaron.
  await page.getByRole('button', { name: 'Editar' }).click();
  await sheet.getByRole('button', { name: 'Cada 14 días' }).click();
  await sheet.getByLabel('Un día que te pagaron o te van a pagar').fill('2026-12-18');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cada 14 días')).toBeVisible();
  await expect(page.getByText('1 de enero')).toBeVisible();

  // Esta vez se atrasa.
  await page.getByRole('button', { name: 'Cambiar fecha' }).click();
  await sheet.getByLabel('Solo esta vez cae el').fill('2027-01-04');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('(solo esta vez)')).toBeVisible();
  await expect(page.getByText('4 de enero', { exact: false }).first()).toBeVisible();

  // El periodo va de un pago al siguiente.
  await page.goto('./#/quincenas');
  await expect(page.getByText('18 dic – 31 dic').first()).toBeVisible();
});
