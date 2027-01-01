import { expect, test } from '@playwright/test';

test('cada quien arma su nivel: explicación, su forma de repartir y funciones sueltas', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Estudiante/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Paso de nivel: la explicación de cada nivel con ejemplos.
  await page.getByRole('button', { name: /Qué incluye cada nivel/ }).click();
  const guide = page.getByRole('dialog', { name: '¿Qué incluye cada nivel?' });
  await expect(guide.getByText('Para quién:')).toBeVisible();
  await guide.getByRole('radio', { name: 'Experto' }).click();
  await expect(guide.getByText(/Sofía, con tres tarjetas/)).toBeVisible();
  await guide.getByRole('radio', { name: 'Básico' }).click();
  await page.keyboard.press('Escape');
  await expect(guide).toBeHidden();

  // No todos usan 50/30/20: elige "págate primero" (es opcional y viene cerrado).
  await page.getByText('¿Cómo quieres repartir tu dinero?').click();
  await page.getByRole('button', { name: /80\/20 · Págate primero/ }).click();
  await expect(page.getByText(/apartas el 20 % en cuanto te cae/)).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  // Aunque es Básico, Presupuesto quedó prendido con su reparto.
  await page.goto('./#/presupuesto');
  await expect(page.getByText('80/20 · Págate primero')).toBeVisible();
  await expect(page.getByText('Ahorro primero')).toBeVisible();

  // Arma el suyo: 70/20/10 con otro nombre y otros porcentajes.
  await page.getByRole('button', { name: 'Cambiar' }).click();
  const sheet = page.getByRole('dialog', { name: 'Tu forma de repartir' });
  await sheet.getByRole('button', { name: /70\/20\/10/ }).click();
  await sheet.getByLabel('Grupo 1').fill('Casa y comida');
  await sheet.getByRole('button', { name: 'Menos a Casa y comida' }).click();
  await expect(sheet.getByRole('button', { name: /Te falta repartir 5 %/ })).toBeDisabled();
  await sheet.getByRole('button', { name: 'Más a Ahorro' }).click();
  await sheet.getByRole('button', { name: 'Usar este reparto' }).click();
  await expect(page.getByText('Tu reparto 65/25/10')).toBeVisible();
  await expect(page.getByText('Casa y comida (65 %)')).toBeVisible();
  await expect(sheet).toBeHidden();

  // Funciones sueltas: prende Tandas sin subir de nivel.
  await page.goto('./#/niveles#funciones');
  await expect(page.getByRole('heading', { name: '¿Qué incluye cada nivel?' })).toBeVisible();
  await page.getByText('De Experto').click();
  await page.getByRole('switch', { name: 'Tandas' }).click();
  await expect(page.getByText(/Vas en Básico y prendiste 2 funciones/)).toBeVisible();
  await page.goto('./#/mas');
  await page.getByRole('button', { name: /^Ahorro, metas y viajes/ }).click();
  await expect(page.getByRole('link', { name: 'Tandas' })).toBeVisible();

  // Volver a lo de su nivel: Tandas se esconde otra vez.
  await page.goto('./#/niveles');
  await page.getByRole('button', { name: 'Volver a lo de mi nivel' }).click();
  await page.goto('./#/mas');
  await expect(page.getByRole('link', { name: 'Tandas' })).toBeHidden();
  expect(errors).toEqual([]);
});
