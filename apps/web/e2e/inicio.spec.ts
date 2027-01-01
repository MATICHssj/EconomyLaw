import { expect, test } from '@playwright/test';

test('Inicio a tu gusto y modo sencillo', async ({ page }) => {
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
  // Lo de consultar de vez en cuando queda tras "Ver más", y se acuerda.
  await expect(page.getByText('Últimos movimientos')).toBeVisible();
  await expect(page.getByText('Tus gastos hormiga del mes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver más de Inicio' }).click();
  await expect(page.getByText('Tus gastos hormiga del mes')).toBeVisible();

  // Ocultar "Gastos hormiga" y volver a dejarlo como venía.
  await page.goto('./#/inicio-a-tu-gusto');
  await expect(page.getByRole('heading', { name: 'Inicio a tu gusto' })).toBeVisible();
  const ant = page.getByRole('switch', { name: 'Mostrar Gastos hormiga' });
  await ant.click();
  await expect(ant).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: 'Subir Últimos movimientos' }).click();
  await page.getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByText('Últimos movimientos')).toBeVisible();
  await expect(page.getByText('Tus gastos hormiga del mes')).toHaveCount(0);

  await page.goto('./#/inicio-a-tu-gusto');
  await page.getByRole('button', { name: 'Dejarlo como venía' }).click();
  await expect(page.getByRole('switch', { name: 'Mostrar Gastos hormiga' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Modo sencillo: letras grandes y 4 botones.
  await page.getByRole('switch', { name: 'Modo sencillo' }).click();
  await page.getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByText('Disponible hoy')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lo que debo pagar' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'En qué se fue' })).toBeVisible();
  await expect(page.getByText('Tus gastos hormiga del mes')).toHaveCount(0);

  await page.getByRole('button', { name: 'Me entró dinero' }).click();
  await expect(page.getByLabel('¿Qué pagaste o recibiste?')).toHaveValue('me pagaron ');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Anotar un gasto', exact: true }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('galleta 30');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('link', { name: 'En qué se fue' }).click();
  await expect(page.getByText('Galleta').first()).toBeVisible();

  await page.getByRole('link', { name: 'Inicio' }).click();
  await page.getByRole('button', { name: 'Ver Inicio completo' }).click();
  await expect(page.getByText('Tus gastos hormiga del mes')).toBeVisible();

  expect(errors).toEqual([]);
});
