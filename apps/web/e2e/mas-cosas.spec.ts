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
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('pegar varios, guardar una vista, buscar en todo y comparar meses', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);

  // Pegar: se revisa, se quita uno y se guardan juntos.
  await page.goto('./#/pegar');
  const box = page.getByLabel('Pega aquí, un movimiento por renglón');
  await box.fill('tacos 120\nsin monto\nzapatos 800\ncafé 45');
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByText('Un renglón sin monto')).toBeVisible();
  await page.getByLabel('Guardar Zapatos').uncheck();
  await page.getByRole('button', { name: 'Guardar 2' }).click();
  await expect(page.getByText('2 movimientos guardados')).toBeVisible();
  // Volver a pegar lo mismo avisa que ya está.
  await box.fill('tacos 120');
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByText('Ya está')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar 0' })).toBeDisabled();

  // Una vista guardada sigue ahí al recargar.
  await page.goto('./#/movimientos');
  await page.getByLabel('Buscar movimientos').fill('tacos');
  await page.getByRole('button', { name: 'Guardar esta vista' }).click();
  await page.getByLabel('¿Cómo se llama?').fill('Mis tacos');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Vista “Mis tacos” guardada')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Café/ })).toBeVisible();
  await page.getByRole('button', { name: 'Mis tacos', exact: true }).click();
  await expect(page.getByLabel('Buscar movimientos')).toHaveValue('tacos');
  await expect(page.getByRole('button', { name: /^Café/ })).toBeHidden();

  // Buscador de todo, desde Inicio en el celular.
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Buscar en Fina' }).click();
  await page.getByLabel('Buscar pantallas, movimientos, cuentas y ajustes').fill('comparar');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Comparar meses' })).toBeVisible();
  await expect(page.getByTestId('compare-summary')).toContainText('$165 más');

  // Desde el teclado: Ctrl+K abre un movimiento.
  await page.keyboard.press('Control+k');
  await page.getByLabel('Buscar pantallas, movimientos, cuentas y ajustes').fill('tacos');
  await page.getByRole('option', { name: /^Tacos/ }).click();
  await expect(page.getByRole('dialog', { name: /Editar/ })).toBeVisible();
  expect(errors).toEqual([]);
});
