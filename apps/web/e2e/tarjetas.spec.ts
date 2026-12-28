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

test('agrega varias tarjetas de crédito y débito buscándolas', async ({ page }) => {
  await start(page, false);
  await page.goto('./#/tarjetas');
  await page.getByRole('button', { name: 'Agregar tarjeta' }).click();
  const sheet = page.getByRole('dialog');
  const search = sheet.getByLabel('Buscar tarjeta o banco');

  await search.fill('azul bbva');
  await sheet.getByRole('button', { name: /BBVA Azul/ }).click();
  await expect(sheet.getByLabel('Nombre', { exact: true })).toHaveValue('BBVA Azul');
  await sheet.getByRole('button', { name: 'Guardar y otra' }).click();

  // Otra del mismo banco, de débito.
  await sheet
    .getByRole('radio', { name: 'Débito' })
    .or(sheet.getByRole('button', { name: 'Débito', exact: true }))
    .first()
    .click();
  await search.fill('bbva nomina');
  await sheet.getByRole('button', { name: /BBVA Nómina/ }).click();
  await sheet.getByRole('button', { name: 'Guardar y otra' }).click();

  // Una que no está en la lista.
  await search.fill('Caja del Pueblo');
  await sheet.getByRole('button', { name: 'Agregar “Caja del Pueblo”' }).click();
  await expect(sheet.getByLabel('Nombre', { exact: true })).toHaveValue('Caja del Pueblo');
  await sheet.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(sheet).toBeHidden();

  const main = page.getByRole('main');
  for (const n of ['BBVA Azul', 'BBVA Nómina', 'Caja del Pueblo'])
    await expect(main.getByText(n).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agregar otra tarjeta' })).toBeVisible();
});
