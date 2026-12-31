import { expect, test } from '@playwright/test';

test('ponte al corriente: dices cuánto tienes y el inicio cuadra', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Básico/ }).click();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Mi dinero hoy').fill('1000');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: '¡Empezar!' }).click();

  const panel = page.getByRole('region', { name: 'Tu dinero hoy' });
  await expect(panel).toContainText('$1,000');
  await expect(panel).toContainText('Al corriente hoy');
  // Acaba de decirnos cuánto tiene: no se lo volvemos a preguntar.
  await page.waitForTimeout(1200);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('tacos 120');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(panel).toContainText('$880');

  // En realidad trae $900 y tiene una tarjeta donde debe $1,500.
  await panel.getByRole('button', { name: 'Actualizar' }).click();
  const sheet = page.getByRole('dialog', { name: 'Ponte al corriente' });
  await sheet.getByLabel('Lo que tienes hoy en Mi dinero').fill('900');
  await expect(sheet.getByText('Ajuste +$20')).toBeVisible();
  await sheet.getByRole('button', { name: 'Tarjeta de crédito' }).click();
  await sheet.getByLabel('Lo que debes hoy en Mi tarjeta de crédito').fill('1500');
  await sheet.getByRole('button', { name: 'Guardar y quedar al día' }).click();
  await expect(sheet).toHaveCount(0);

  await expect(panel).toContainText('$900');
  await expect(panel.getByRole('link', { name: /Debes/ })).toContainText('$1,500');
  // El ajuste no cuenta como gasto: sigues llevando $120 utilizados.
  await expect(panel.getByRole('link', { name: /Utilizado/ })).toContainText('$120');
  // "Cuánto utilizaste" ya no aparece dos veces en Inicio.
  await expect(page.getByText('este mes llevas')).toHaveCount(0);
  expect(errors).toEqual([]);
});
