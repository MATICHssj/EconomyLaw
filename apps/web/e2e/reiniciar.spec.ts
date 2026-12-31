import { expect, test, type Page } from '@playwright/test';

async function onboarding(page: Page, name: string) {
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Básico/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: '¡Empezar!' }).click();
}

test('reiniciar desde cero: confirmación, 5 segundos para arrepentirte y copia de rescate', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await onboarding(page, 'Ana');
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('tacos 120');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: 'Reiniciar desde cero' }).click();
  const sheet = page.getByRole('dialog', { name: 'Reiniciar desde cero' });
  await expect(sheet).toContainText('1 cuenta, 1 movimiento');
  const go = sheet.getByRole('button', { name: 'Reiniciar todo' });
  await expect(go).toBeDisabled();
  await sheet.getByLabel('Escribe REINICIAR').fill('reiniciar');
  await expect(go).toBeEnabled();

  // Te arrepientes a tiempo: no pasa nada.
  await go.click();
  await expect(sheet.getByText(/Reiniciando en \d/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Cancelar, no quiero' }).click();
  await page.waitForTimeout(6000);
  await expect(sheet).toBeVisible();

  // Ahora sí.
  await sheet.getByRole('button', { name: 'Reiniciar todo' }).click();
  await expect(page.getByRole('button', { name: 'Comenzar' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/empezaste desde cero/)).toBeVisible();
  await onboarding(page, 'Ana');

  // ¿Te arrepentiste? Lo recuperas.
  await page.goto('./#/ajustes');
  await page.getByRole('button', { name: 'Recuperar lo que borré' }).click();
  await expect(page.getByText(/Listo, recuperé/)).toBeVisible();
  await page.goto('./#/movimientos');
  await expect(page.getByText('Tacos').first()).toBeVisible();
  expect(errors).toEqual([]);
});
