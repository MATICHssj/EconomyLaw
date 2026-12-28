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
  await page.getByRole('button', { name: demo ? /datos de ejemplo/ : '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('quién debe qué: repartir la tarjeta, abonar y cuadrar con el banco', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, true);
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('quién debe');
  await page.getByRole('link', { name: '¿Quién debe qué en tus tarjetas?' }).click();
  await expect(page.getByText('Se debe en todas tus tarjetas')).toBeVisible();

  // Una persona nueva, con lo que ya debía.
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  let sheet = page.getByRole('dialog');
  await sheet.getByLabel('¿Quién?').fill('Mi hija');
  await sheet.getByLabel('¿Cuánto se debe ya de esto?').fill('300');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await page.getByRole('link', { name: /^Mi hija Abonado/ }).click();
  await expect(page.getByRole('heading', { name: 'Mi hija' })).toBeVisible();

  // Una compra suya y un abono directo a la tarjeta.
  await page.getByRole('button', { name: 'Compras', exact: true }).click();
  sheet = page.getByRole('dialog');
  await sheet.getByRole('radio', { name: 'Compra nueva' }).click();
  await sheet.getByLabel('¿Cuánto?').fill('200');
  await sheet.getByLabel('¿Qué compraron?').fill('Mochila');
  await sheet.getByRole('button', { name: 'Guardar compra' }).click();
  await expect(page.getByText('Abonado $0 de $500')).toBeVisible();
  await page.getByRole('button', { name: 'Anotar abono' }).click();
  sheet = page.getByRole('dialog');
  await sheet.getByLabel('¿Cuánto?').fill('150');
  await sheet.getByRole('button', { name: 'Guardar abono' }).click();
  await expect(page.getByText('Abonado $150 de $500')).toBeVisible();

  // Cuadrar con lo que dice el banco.
  await page.goBack();
  await page
    .getByRole('button', { name: /^Cuadrar .* con el banco$/ })
    .first()
    .click();
  sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('button', { name: 'Todo cuadra' })).toBeDisabled();
  await sheet.getByLabel('Saldo que ves en la app de tu banco').fill('99999');
  await sheet.getByRole('button', { name: 'Anotar la diferencia' }).click();
  await expect(page.getByText('Listo: ya cuadra con tu banco')).toBeVisible();
  expect(errors).toEqual([]);
});

test('yo, mi pareja y los dos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, true);
  await page.goto('./#/hogar');
  await page.getByLabel('Nombre de tu pareja').fill('Sam');
  await page.getByRole('radio', { name: 'Los dos en este' }).click();
  await page.getByRole('button', { name: 'Empezar en pareja' }).click();
  await page.getByRole('link', { name: 'Ver lo tuyo, lo de tu pareja y lo de los dos' }).click();
  await expect(page.getByText('Gastaron')).toBeVisible();
  await page.getByRole('radio', { name: 'Sam' }).click();
  await expect(page.getByText('Debe en tarjetas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('importar mi propio Excel con dos tablas en la misma hoja', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, false);
  await page.goto('./#/importar');
  await page.locator('input[type=file]').setInputFiles('e2e/fixtures/cuentas-inventadas.xlsx');
  await expect(page.getByText('Encontré 2 tablas')).toBeVisible();
  await page.getByLabel('¿A dónde va?').nth(0).selectOption({ label: 'Cuenta nueva (dinero)' });
  await page.getByLabel('¿A dónde va?').nth(1).selectOption({ label: 'Tarjeta de crédito nueva' });
  await page.getByRole('button', { name: 'Traer 2 tablas' }).click();
  await expect(page.getByText('Listo: 5 movimientos')).toBeVisible();
  await page.goto('./#/tarjetas');
  await expect(page.getByText('Tarjeta inventada').first()).toBeVisible();
  await expect(page.getByText('$250').first()).toBeVisible();
  expect(errors).toEqual([]);
});
