import { expect, test, type Page } from '@playwright/test';

/** Simula un dedo deslizando de (x1,y) a (x2,y). */
async function swipe(page: Page, x1: number, x2: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y }] });
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x1 + ((x2 - x1) * i) / steps, y }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(450);
}

test('deslizar a los lados cambia de sección (sin chocar con las filas)', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Básico/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText('Últimos movimientos')).toBeVisible();

  // El aviso de "Instalar" va arriba; lo ocultamos para deslizar sobre el título.
  await page.getByRole('button', { name: 'Ocultar aviso de instalar' }).click();

  // Inicio → Movimientos (deslizando a la izquierda sobre el saludo)
  await swipe(page, 330, 60, 60);
  await expect(page).toHaveURL(/#\/movimientos$/);

  // Sobre una fila, a la izquierda abre editar/borrar y NO cambia de sección
  const row = page.getByRole('button', { name: /Gasolina|Café|Tacos|Súper/ }).first();
  const box = (await row.boundingBox())!;
  await swipe(page, box.x + box.width - 20, box.x + 40, box.y + box.height / 2);
  await expect(page).toHaveURL(/#\/movimientos$/);
  await expect(page.getByRole('button', { name: 'Borrar' }).first()).toBeVisible();

  // Movimientos → Agenda (en el título) y de regreso con swipe a la derecha
  await swipe(page, 330, 60, 40);
  await expect(page).toHaveURL(/#\/calendario$/);
  await swipe(page, 60, 330, 40);
  await expect(page).toHaveURL(/#\/movimientos$/);

  // En la última sección no pasa nada raro
  await page.goto('./#/mas');
  await swipe(page, 330, 60, 40);
  await expect(page).toHaveURL(/#\/mas$/);
});
