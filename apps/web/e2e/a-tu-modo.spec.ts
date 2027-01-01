import { expect, test, type Page } from '@playwright/test';
import writeXlsxFile from 'write-excel-file/node';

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

test('Mis hojas: pagos entre dos, fijar en Inicio y seguir ahí al recargar', async ({ page }) => {
  await start(page, false);
  await page.goto('./#/hojas');
  await page.getByRole('button', { name: /Pagos de algo grande/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('¿Cómo se va a llamar?').fill('Refri nuevo');
  await dialog.getByLabel('¿Cuánto cuesta en total?').fill('9000');
  await dialog.getByLabel('¿Entre quiénes?').fill('Sam');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await dialog.getByRole('button', { name: 'Crear hoja' }).click();

  await expect(page.getByRole('heading', { name: 'Refri nuevo' })).toBeVisible();
  await page.getByRole('button', { name: 'Agregar renglón' }).click();
  await dialog.getByLabel('Monto').fill('2500');
  await dialog.getByRole('button', { name: 'Sam', exact: true }).click();
  await dialog.getByRole('button', { name: 'Guardar y otro' }).click();
  await expect(dialog.getByLabel('Monto')).toHaveValue('');
  await dialog.getByLabel('Monto').fill('1000');
  await dialog.getByRole('button', { name: 'Ale', exact: true }).click();
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByTestId('sheet-total')).toHaveText('$5,500');
  await expect(page.getByText('ha puesto $2,500 de $4,500')).toBeVisible();

  await page.getByRole('button', { name: 'Fijar en Inicio' }).click();
  await expect(page.getByText('Lista: ya sale en Inicio')).toBeVisible();
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByRole('link', { name: /Refri nuevo/ })).toContainText('$5,500');
});

test('Mis hojas: palomitas, cambiar columnas y traer de un Excel sin contraseñas', async ({
  page,
}) => {
  await start(page, false);
  await page.goto('./#/hojas');
  await page.getByRole('button', { name: /Hábitos de la semana/ }).click();
  await page.getByRole('button', { name: 'Crear hoja' }).click();
  await page.getByRole('checkbox', { name: 'L: Anotar mis gastos' }).click();
  await expect(page.getByTestId('sheet-total')).toHaveText('1 de 14');
  // La tabla se desliza por dentro: la pantalla no se sale de lado.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  await page.getByRole('button', { name: 'Editar hoja' }).click();
  await page.getByRole('button', { name: 'Quitar D', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByTestId('sheet-total')).toHaveText('1 de 12');

  const cell = (value: string | number) =>
    typeof value === 'number' ? { type: Number, value } : { type: String, value };
  const buffer = (await writeXlsxFile(
    [
      ['Lugar', 'Contraseña', 'Saldo'].map(cell),
      ['Banco Uno', 'no-debe-salir', 1500].map(cell),
      ['Banco Dos', 'tampoco', 250.5].map(cell),
    ] as never,
    { buffer: true } as never,
  )) as unknown as Buffer;
  await page.goto('./#/hojas');
  await page.getByLabel('Archivo de Excel').setInputFiles({
    name: 'control.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  });
  await expect(page.getByText(/no se traen estas columnas: Contraseña/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Lugar, Saldo/ }).click();
  await page.getByRole('button', { name: 'Traer 1' }).click();
  await page.getByRole('link', { name: /1,750\.50/ }).click();
  await expect(page.getByTestId('sheet-total')).toHaveText('$1,750.50');
  await expect(page.getByText('no-debe-salir')).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toContain('no-debe-salir');
});

test('Fina a tu modo: estilo, barra, nombre propio y deshacer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, true);
  await page.getByRole('link', { name: 'Fina a tu modo' }).click();
  await page.getByRole('radio', { name: /Como mi Excel/ }).click();
  const bar = page.getByRole('navigation', { name: 'Principal' }).last();
  await expect(bar.getByRole('link', { name: 'Mis hojas' })).toBeVisible();

  await page.getByLabel('Segundo').selectOption('/tarjetas');
  await expect(bar.getByRole('link', { name: 'Tarjetas' })).toBeVisible();
  await page.getByLabel('¿Qué quieres renombrar?').selectOption('/tarjetas');
  await page.getByLabel('Tu nombre').fill('Mis plásticos');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await bar.getByRole('link', { name: 'Mis plásticos' }).click();
  await expect(page.getByRole('heading', { name: 'Mis plásticos' })).toBeVisible();

  await bar.getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByRole('region', { name: 'Tus números' })).toContainText('Invertido');
  await expect(page.getByRole('navigation', { name: 'Tus atajos' })).toBeVisible();

  await page.goto('./#/a-tu-modo');
  await page.getByRole('radio', { name: /Solo lo esencial/ }).click();
  await expect(bar.getByRole('link', { name: 'Agenda' })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).last().click();
  await expect(bar.getByRole('link', { name: 'Mis plásticos' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Inversiones mes a mes y calculadora', async ({ page }) => {
  await start(page, true);
  await page.goto('./#/inversiones');
  await page.getByRole('radio', { name: 'Mes a mes' }).click();
  await page.getByRole('button', { name: /Anotar cómo cerró/ }).click();
  await page.getByRole('dialog').getByLabel('CETES 28 días').fill('15300');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/al mes, .* al año/)).toBeVisible();
  await page.goto('./#/herramientas/invertir');
  await expect(page.getByText('Empezar con dinero y subir')).toBeVisible();
});

test('el nivel Diferente acomoda Fina como un Excel y los demás siguen igual', async ({ page }) => {
  await start(page, false);
  const bar = page.getByRole('navigation', { name: 'Principal' });
  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: /^Diferente/ }).click();
  await expect(page.getByRole('link', { name: 'Pagos TDC' }).first()).toBeVisible();
  await page.goto('./#/mas');
  await expect(page.getByText(/Nivel Diferente/)).toBeVisible();
  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: /^Básico/ }).click();
  await expect(page.getByRole('link', { name: 'Pagos TDC' })).toHaveCount(0);
  await expect(bar.getByRole('link', { name: 'Agenda' })).toBeVisible();
});

test('se puede empezar en el nivel Diferente', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /^Diferente/ }).click();
  for (let i = 0; i < 6; i++) {
    const next = page.getByRole('button', { name: 'Continuar' });
    if (!(await next.isVisible().catch(() => false))) break;
    await next.click();
  }
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pagos TDC' }).first()).toBeVisible();
});
