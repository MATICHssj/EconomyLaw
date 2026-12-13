import { expect, test, type Page } from '@playwright/test';

async function start(page: Page, demo: boolean) {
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
  if (demo) await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  else await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('reparte tu quincena: armar el reparto, repartir el pago, ver los sobres y borrar', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, false);

  // Te pagaron la quincena.
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué gastaste o recibiste?').fill('me pagaron 14500');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  // Armar el reparto: ahorro, lo de mamá y gastos de la quincena.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('quincena');
  await page.getByRole('link', { name: 'Reparte tu quincena', exact: true }).click();
  await page.getByRole('button', { name: 'Armar mi reparto' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByRole('button', { name: 'Para mi mamá' }).click();
  await editor.getByLabel('Monto').fill('1500');
  await editor.getByRole('button', { name: 'Guardar mi reparto' }).click();
  await expect(page.getByText('Listo, guardamos tu reparto.')).toBeVisible();

  // El pago que te cayó se reparte con un toque.
  await expect(page.getByText(/Te cayeron \$14,500/)).toBeVisible();
  await page.getByRole('button', { name: 'Repartir', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByText('Lo que sobra ($11,550) va a “Gastos de la quincena”.'),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Repartir $14,500' }).click();
  await expect(page.getByText(/Repartiste \$14,500/)).toBeVisible();

  // Tus sobres: cuánto te queda para gastar hasta tu siguiente pago.
  await expect(page.getByText(/Tu quincena del/)).toBeVisible();
  await expect(page.getByText('Te quedan $11,550')).toBeVisible();

  // Lo de mamá quedó anotado como gasto en "Apoyo a mi familia".
  await page.goto('./#/movimientos');
  await expect(page.getByText('Para mi mamá').first()).toBeVisible();

  // Borrar el reparto: lo anotado se quita y el pago queda como estaba.
  await page.goto('./#/reparto');
  await page.getByRole('button', { name: 'Ver o borrar este reparto' }).click();
  await page.getByRole('button', { name: 'Borrar este reparto', exact: true }).click();
  await expect(page.getByText(/Reparto borrado/)).toBeVisible();
  await expect(page.getByText(/Te cayeron \$14,500/)).toBeVisible();

  expect(errors).toEqual([]);
});

test('con datos de ejemplo: el reparto de siempre y los repartos anteriores', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, true);
  await page.goto('./#/reparto');
  await expect(page.getByRole('heading', { name: 'Reparte tu quincena' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tu reparto' })).toBeVisible();
  await expect(page.getByText('Para mi mamá').first()).toBeVisible();
  await expect(page.getByText('Repartos anteriores')).toBeVisible();
  // Repartir otro pago: aparecen los "otros" de antes (abono a la tarjeta).
  await page.getByRole('button', { name: 'Repartir un pago' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('¿Algo más esta vez?')).toBeVisible();
  await expect(sheet.getByRole('button', { name: /Abono a la tarjeta/ })).toBeVisible();
  expect(errors).toEqual([]);
});
