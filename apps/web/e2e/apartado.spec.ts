import { expect, test, type Page } from '@playwright/test';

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
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('apartar para la tarjeta, sumar montos y traer cuentas a pagos del Excel', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await page.goto('./#/tarjetas/quien-debe');

  // Elegir dónde se aparta, con un monto escrito como suma.
  await page.getByRole('button', { name: 'Elegir dónde lo aparto' }).click();
  let sheet = page.getByRole('dialog');
  await sheet.getByLabel('¿Cuánto tienes ya apartado?').fill('80');
  await sheet.getByRole('button', { name: 'Sumar otro monto' }).click();
  await page.keyboard.type('40');
  await expect(sheet.getByText('Suma $120')).toBeVisible();
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  const card = page.getByLabel('Dinero apartado en Apartado para tarjetas');
  await expect(card.getByText('Te falta apartar')).toBeVisible();

  // Apartar lo que falta deja la diferencia en $0.
  await card.getByRole('button', { name: 'Apartar ahora' }).click();
  sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Mover', exact: true }).click();
  await expect(card.getByText('Cuadra: $0')).toBeVisible();

  // Una compra nueva con esa tarjeta ofrece apartar el dinero de una vez.
  await page.goto('./#/');
  await page.getByLabel('Anotar gasto o ingreso').fill('tacos 80+40 con tarjeta nu');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Apartar $120' }).click();
  await page.goto('./#/tarjetas/quien-debe');
  await expect(card.getByText('Cuadra: $0')).toBeVisible();

  // Las cuentas a pagos de un Excel llegan con sus abonos.
  await page
    .getByLabel('Excel con cuentas a pagos')
    .setInputFiles('e2e/fixtures/pagos-inventados.xlsx');
  sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Encontré 2 cuentas')).toBeVisible();
  await expect(sheet.getByLabel('En tu Excel, ¿cuál eres tú?')).toHaveValue('Ale');
  await sheet.getByLabel('¿Quién paga Sala inventada?').selectOption('other');
  await sheet.getByRole('button', { name: 'Traer 2 cuentas' }).click();
  await page.getByRole('link', { name: /^Viaje inventado Abonado \$4,000 de \$9,000/ }).click();
  await expect(page.getByText('Abonó $3,000 de $4,500')).toBeVisible();
  await expect(page.getByText('Abonó $1,000 de $4,500')).toBeVisible();
  expect(errors).toEqual([]);
});

test('inversión a plazo con el impuesto descontado', async ({ page }) => {
  await start(page);
  await page.goto('./#/herramientas/plazo');
  await page.getByLabel('¿Cuánto inviertes?').fill('50000');
  await page.getByLabel('Tasa anual (%)').fill('10');
  await page.getByLabel('Plazo (días)').fill('73');
  await page.getByLabel('Impuesto que retienen al año (%)').fill('0.5');
  await expect(page.getByLabel('Resultado').getByText('$950', { exact: true })).toBeVisible();
});

test('fecha meta, mandar la cuenta, completar lo que falta y tu año', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Sin menú de compartir ni ventanas externas: solo guardamos el texto.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (d: { text: string }) => {
        (window as unknown as { shared: string }).shared = d.text;
      },
    });
  });
  await start(page);

  await page.goto('./#/tarjetas/quien-debe');
  await page
    .getByRole('button', { name: /^Mandarle la cuenta a / })
    .first()
    .click();
  const shared = await page.evaluate(() => (window as unknown as { shared: string }).shared);
  expect(shared).toMatch(/^Hola, .+\n• .+: faltan \$/);

  await page
    .getByRole('link', { name: /Abonado \$/ })
    .first()
    .click();
  await page
    .getByRole('button', { name: /Editar/ })
    .first()
    .click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel(/¿Para cuándo lo quieren terminar\?/).fill('2035-06-15');
  await sheet.getByRole('button', { name: /Guardar/ }).click();
  await expect(page.getByLabel('Para terminar a tiempo')).toContainText('al mes');

  await page.goto('./#/tu-anio');
  await expect(page.getByText('Mes por mes')).toBeVisible();
  await expect(page.getByText('En qué se fue')).toBeVisible();

  // Dos gastos iguales que Fina no reconoce se completan con un solo toque.
  await page.goto('./#/');
  for (const text of ['zorbito 77', 'zorbito 88']) {
    await page.getByLabel('Anotar gasto o ingreso').fill(text);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Guardado: Zorbito').first()).toBeVisible();
    await expect(page.getByLabel('Anotar gasto o ingreso')).toHaveValue('');
  }
  await page.goto('./#/completar');
  await expect(page.getByText('Faltan 2', { exact: true })).toBeVisible();
  await expect(page.getByText('Hay 2 iguales: van todos juntos.')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Categoría' }).getByRole('radio').first().click();
  await expect(page.getByText('No falta nada')).toBeVisible();
  expect(errors).toEqual([]);
});

test('una cuenta para el dinero que te guarda otra persona', async ({ page }) => {
  await start(page);
  await page.goto('./#/cuentas');
  await page
    .getByRole('button', { name: /^Nueva/ })
    .first()
    .click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Buscar tarjeta o banco').fill('pareja');
  await sheet.getByRole('button', { name: /Lo tiene mi pareja/ }).click();
  await sheet.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Lo tiene mi pareja').first()).toBeVisible();
});
