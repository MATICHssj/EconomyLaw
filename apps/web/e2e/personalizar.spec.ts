import { expect, test, type Page } from '@playwright/test';
import { METRICS } from '@fina/core';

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

test('Inicio se acomoda ahí mismo y lo tuyo sale primero', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Personalizar Inicio' }).click();
  const editor = page.getByRole('region', { name: 'Personalizar Inicio' });
  const first = editor.getByRole('listitem').first();
  await expect(first).toContainText('Tu dinero hoy');

  // Elegir un número lo pone hasta arriba.
  await editor
    .getByRole('listitem')
    .filter({ hasText: 'Tus números' })
    .getByRole('button', { name: 'Cambiar' })
    .click();
  const sheet = page.getByRole('dialog', { name: 'Tus números' });
  await sheet.getByRole('button', { name: METRICS.netWorth }).click();
  await sheet.getByRole('button', { name: 'Listo' }).click();
  await expect(first).toContainText('Tus números');

  await editor.getByRole('button', { name: 'Quitar Gastos hormiga' }).click();
  await editor.getByRole('button', { name: 'Poner primero Últimos movimientos' }).click();
  await expect(first).toContainText('Últimos movimientos');
  await editor.getByRole('button', { name: 'Listo' }).first().click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByText('Tus gastos hormiga del mes')).toHaveCount(0);
  const top = async (t: string) =>
    (await page.getByText(t, { exact: true }).first().boundingBox())!.y;
  expect(await top('Últimos movimientos')).toBeLessThan(await top('Actualizar'));

  // Deshacer regresa lo que había al empezar a acomodar.
  await page.getByRole('button', { name: 'Personalizar Inicio' }).click();
  await editor.getByRole('button', { name: 'Quitar Últimos movimientos' }).click();
  await editor.getByRole('button', { name: 'Deshacer' }).click();
  await expect(first).toContainText('Últimos movimientos');
});

test('El lápiz de una pantalla cambia su nombre y hace que Fina abra ahí', async ({ page }) => {
  await start(page);
  await page.goto('./#/tarjetas');
  await page.getByRole('button', { name: 'Personalizar esta pantalla' }).click();
  const sheet = page.getByRole('dialog', { name: 'Personalizar esta pantalla' });
  await sheet.getByLabel('¿Cómo le dices tú?').fill('Mis plásticos');
  await sheet.getByRole('switch', { name: 'Abrir Fina aquí' }).click();
  await sheet.getByRole('switch', { name: 'Ponerla en Inicio' }).click();
  await sheet.getByRole('switch', { name: 'Ponerla en la barra de abajo' }).click();
  await sheet.getByRole('button', { name: 'Listo' }).click();
  const title = page.getByRole('heading', { name: 'Mis plásticos', level: 1 });
  await expect(title).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Mis plásticos' }),
  ).toBeVisible();

  // Al volver a abrir la app, sale esa pantalla; Inicio sigue a un toque.
  await page.goto('about:blank');
  await page.goto('./');
  await expect(title).toBeVisible();
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(
    page
      .getByRole('navigation', { name: 'Tus atajos' })
      .getByRole('link', { name: 'Mis plásticos' }),
  ).toBeVisible();

  // Un atajo del teléfono sí abre lo suyo.
  await page.goto('about:blank');
  await page.goto('./#/movimientos');
  await expect(page.getByRole('heading', { name: 'Movimientos' })).toBeVisible();
});

test('Cambiar nombre y saldo de una cuenta desde la lista', async ({ page }) => {
  await start(page);
  await page.goto('./#/cuentas');
  await page.getByRole('button', { name: 'Cambiar Efectivo' }).click();
  const sheet = page.getByRole('dialog', { name: 'Efectivo' });
  await sheet.getByLabel('¿Cuánto hay hoy?').fill('777');
  await sheet.getByLabel('Nombre').fill('Mi cartera');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  const row = page.getByRole('link', { name: /Mi cartera/ });
  await expect(row).toContainText('$777');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('link', { name: /Efectivo/ }).first()).toBeVisible();
  await expect(page.getByText('$777')).toHaveCount(0);
});
