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

test('quien empieza: Inicio pregunta cuánto tienes y no repite el primer paso', async ({
  page,
}) => {
  await start(page, false);
  await expect(page.getByText('¿Cuánto dinero tienes?')).toBeVisible();
  await expect(page.getByText(/para gastar/)).toHaveCount(0);
  await expect(page.getByText(/Tu siguiente paso/)).toHaveCount(0);
  await expect(page.getByText('¡Bienvenido a Fina!')).toBeVisible();
});

test('más fácil: buscar ajustes, pantallas que abren arriba, ayuda y lo que más usas', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, true);

  // El buscador de Más encuentra opciones de Ajustes y te lleva directo.
  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('pin');
  await page.getByRole('link', { name: 'Bloqueo con PIN' }).click();
  await expect(page.getByText('Pide un PIN al abrir la app.')).toBeInViewport();

  await page.getByRole('link', { name: 'Más', exact: true }).click();
  await page.getByLabel('Buscar en Más').fill('recibo');
  await expect(page.getByRole('link', { name: 'Cómo leer tu recibo de nómina' })).toBeVisible();
  await page.getByLabel('Buscar en Más').fill('zzzz');
  await expect(page.getByText(/No encontré “zzzz”/)).toBeVisible();
  await page.getByLabel('Buscar en Más').fill('');

  // Una pantalla nueva abre arriba; al regresar, vuelves a donde estabas.
  await page.getByRole('link', { name: 'Categorías e íconos' }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(300);
  await page.getByRole('link', { name: 'Categorías e íconos' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 100);

  // "Prender funciones" lleva directo a esa parte de Ajustes.
  await page.goto('./#/ajustes#funciones');
  await expect(page.getByText('Funciones a tu gusto')).toBeInViewport();

  // Ayuda: cada pantalla con lección tiene su "¿Cómo funciona?".
  await page.goto('./#/nomina');
  await page.getByRole('button', { name: /¿Cómo funciona\?/ }).click();
  await expect(page.getByRole('heading', { name: 'Cómo leer tu recibo de nómina' })).toBeVisible();

  // Lo que más usas aparece arriba de Más.
  for (let i = 0; i < 2; i++) {
    await page.goto('./#/garantias');
    await expect(page.getByRole('heading', { name: 'Garantías y tickets' })).toBeVisible();
    await page.goto('./#/cobros');
    await expect(page.getByRole('heading', { name: 'Cobros raros' })).toBeVisible();
  }
  await page.goto('./#/mas');
  const frequent = page.locator('section').filter({ hasText: 'Lo que más usas' });
  await expect(frequent.getByRole('link', { name: 'Garantías y tickets' })).toBeVisible();
  await expect(frequent.getByRole('link', { name: 'Cobros raros' })).toBeVisible();

  expect(errors).toEqual([]);
});
