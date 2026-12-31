import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });

async function start(page: Page) {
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

test('en computadora: anotar con el teclado, corregir en la tabla y ver mes a mes', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  for (const text of ['tacos 120', 'zapatos 800', 'zorbito 77']) {
    await page.getByLabel('Anotar gasto o ingreso').fill(text);
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Anotar gasto o ingreso')).toHaveValue('');
  }

  // "/" lleva a buscar en los movimientos.
  await page.getByRole('heading', { name: /Buen[oa]s/ }).click();
  await page.keyboard.press('/');
  await expect(page.getByLabel('Buscar movimientos')).toBeFocused();
  const row = (name: RegExp) => page.getByRole('row', { name });
  await expect(row(/Tacos/)).toContainText('$120');

  // Cambiar la categoría ahí mismo, y varias juntas con un solo Deshacer.
  await page.getByLabel('Categoría de Tacos').selectOption({ label: 'Café' });
  await expect(page.getByLabel('Categoría de Tacos')).toHaveValue('coffee');
  await page.getByLabel('Elegir Zapatos').check();
  await page.getByLabel('Elegir Zorbito').check();
  await expect(page.getByText('2 elegidos')).toBeVisible();
  await page.getByLabel('Cambiar la categoría de los elegidos').selectOption({ label: 'Café' });
  await expect(page.getByLabel('Categoría de Zapatos')).toHaveValue('coffee');
  await expect(page.getByLabel('Categoría de Zorbito')).toHaveValue('coffee');

  await page.getByRole('button', { name: 'Monto' }).click();
  await expect(page.getByRole('row').nth(1)).toContainText('Zapatos');

  // Mes a mes: todo quedó en Café y el monto lleva a sus movimientos.
  await page
    .getByRole('navigation', { name: 'Tus finanzas' })
    .getByRole('link', { name: 'Mes a mes' })
    .click();
  await expect(row(/^Café/)).toContainText('$997');
  await expect(row(/^Utilizado/)).toContainText('$997');
  await page.getByRole('link', { name: /^Ver Café de/ }).click();
  await expect(row(/Zorbito/)).toBeVisible();
  expect(errors).toEqual([]);
});
