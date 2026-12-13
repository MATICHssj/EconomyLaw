import { expect, test, type Page } from '@playwright/test';

async function startWithDemo(page: Page) {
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
}

test('tus bancos: saldo por banco, traspasos entre cuentas y mover dinero', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startWithDemo(page);

  // Se llega desde Más con el buscador.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('traspasos');
  await page.getByRole('link', { name: 'Tus bancos y traspasos' }).click();
  await expect(page.getByRole('heading', { name: 'Tus bancos' })).toBeVisible();

  // Resumen y un banco por tarjeta.
  await expect(page.getByText('Tienes en total')).toBeVisible();
  await expect(page.getByText(/en \d+ bancos y apps/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nu', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ahorro Nu \(cajitas\)/ })).toBeVisible();

  // Lo que se movió entre cuentas.
  await expect(page.getByText('Entre tus cuentas')).toBeVisible();
  const retiro = page.getByRole('listitem').filter({ hasText: /Retiro ·/ });
  await expect(retiro.first()).toContainText('BBVA Débito');
  await expect(retiro.first()).toContainText('Efectivo');

  // Mover dinero de BBVA a Efectivo.
  await page.getByRole('button', { name: 'Mover', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel('¿De dónde sale?').locator('option:checked')).toHaveText(
    /^BBVA Débito \(\$/,
  );
  await expect(sheet.getByLabel('¿A dónde va?').locator('option:checked')).toHaveText(
    /^Efectivo \(\$/,
  );
  await sheet.getByLabel('¿Cuánto?').fill('500');
  await sheet.getByRole('button', { name: 'Mover', exact: true }).click();
  await expect(page.getByText('Listo: $500 de BBVA Débito a Efectivo')).toBeVisible();

  // El traspaso queda en Movimientos sin contar como gasto.
  await page.getByRole('link', { name: 'Movimientos', exact: true }).click();
  await expect(page.getByText('Retiro de BBVA Débito').first()).toBeVisible();

  expect(errors).toEqual([]);
});
