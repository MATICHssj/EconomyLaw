import { expect, test } from '@playwright/test';

test('pareja en este teléfono: hoy compartimos todo y luego ese día cada quien lo suyo', async ({
  page,
}) => {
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
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  // Sin cuenta: los dos usan este teléfono.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('pareja');
  await page.getByRole('link', { name: 'Pareja / familia' }).click();
  await page.getByLabel('Nombre de tu pareja').fill('Sam');
  await page.getByRole('button', { name: 'Empezar en pareja' }).click();
  await expect(page.getByRole('heading', { name: 'Ale y Sam' })).toBeVisible();
  await expect(page.getByText('El día a día')).toBeVisible();
  await expect(page.getByText('Cada quien en su teléfono').first()).toBeVisible();

  // Inicio: hoy compartimos todo.
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  const today = page.getByLabel('Hoy en pareja');
  await expect(today).toContainText('Hoy con Sam');
  await today.getByRole('radio', { name: 'Compartimos todo' }).click();
  await expect(today.getByRole('radio', { name: 'Compartimos todo' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Lo que anoto hoy ya viene como "De los dos".
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('super 500');
  await expect(page.getByRole('radio', { name: 'De los dos' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  // Movimientos: ese día al final cada quien pagó lo suyo.
  await page.getByRole('link', { name: 'Movimientos', exact: true }).click();
  await page.getByRole('button', { name: /Cómo pagaron este día: De los dos/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cada quien lo suyo' }).click();
  await expect(page.getByText('Listo: cada quien con lo suyo (1 gasto).')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Cómo pagaron este día: Cada quien/ }),
  ).toBeVisible();

  // Y se puede deshacer.
  await page
    .getByText('Listo: cada quien con lo suyo (1 gasto).')
    .locator('..')
    .getByRole('button', { name: 'Deshacer' })
    .click();
  await expect(
    page.getByRole('button', { name: /Cómo pagaron este día: De los dos/ }),
  ).toBeVisible();

  // Inicio: en Personal cuenta solo mi mitad; en Pareja, todo.
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Personal' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.locator('main')).toContainText('$250');
  await page.getByRole('radio', { name: 'Pareja', exact: true }).click();
  await expect(page.locator('li').filter({ hasText: 'Utilizaron' }).first()).toContainText('$500');
  await expect(page.getByText(/Lo personal de Sam vive en su teléfono/)).toBeVisible();
  // Se recuerda al volver a abrir.
  await page.reload();
  await expect(page.getByText('Utilizaron')).toBeVisible();

  expect(errors).toEqual([]);
});
