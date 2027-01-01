import { expect, test } from '@playwright/test';

test('Entrar con solo el nombre, encontrar todo en Más y anotar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  await page.getByRole('button', { name: 'Entrar ya y configurar después' }).click();
  await expect(page.getByText(/Buen[oa]s.*Ale/)).toBeVisible();
  await expect(page.getByText('¿Cuánto dinero tienes?')).toBeVisible();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('galleta 30');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Galleta').first()).toBeVisible();

  // Más: grupos cerrados que dicen qué traen; al regresar siguen como los dejaste.
  await page.goto('./#/mas');
  const group = page.getByRole('button', { name: /^Calculadoras/ });
  await expect(group).toContainText('Dividir la cuenta');
  await expect(page.getByRole('link', { name: 'Dividir la cuenta' })).toHaveCount(0);
  await group.click();
  await page.getByRole('link', { name: 'Dividir la cuenta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/dividir/i);
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Dividir la cuenta' })).toBeVisible();

  // Buscar encuentra sin abrir grupos.
  await page.getByLabel('Buscar en Más').fill('aguinaldo');
  await expect(page.getByRole('link', { name: 'Mi aguinaldo' })).toBeVisible();

  // Ajustes: llegar directo a una parte.
  await page.goto('./#/ajustes');
  await page
    .getByRole('navigation', { name: 'Ir a' })
    .getByRole('button', { name: 'Respaldo' })
    .click();
  await expect(page.getByRole('heading', { name: 'Tus datos' })).toBeInViewport();
  expect(errors).toEqual([]);
});
