import { expect, test } from '@playwright/test';

test('bienvenida → datos de ejemplo → anotar "galleta 30" → aparece en Movimientos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Organizado/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué gastaste o recibiste?').fill('galleta 30');
  await expect(page.getByText('Tiendita y antojos').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  await page.goto('./#/movimientos');
  await expect(page.getByText('Galleta').first()).toBeVisible();

  // Ver toda la comida y un viaje de ejemplo.
  await page.goto('./#/movimientos?cat=fam:food');
  await expect(page.getByText('Toda la comida · en total')).toBeVisible();
  await page.goto('./#/viajes');
  await expect(page.getByText('Playa del Carmen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('anotar con formulario: monto, en qué fue y "ayer"', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Básico/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText('Últimos movimientos')).toBeVisible();
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByRole('radio', { name: 'Formulario' }).click();
  await page.getByLabel('¿Cuánto?').fill('350');
  await page.getByLabel('¿En qué fue?').fill('Clase de natación de Mateo');
  await page.getByRole('button', { name: 'Ayer', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.goto('./#/movimientos');
  await expect(page.getByText('Clase de natación de Mateo', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ayer' })).toBeVisible();
  // En la barra, para el nivel Básico: Pagos (Aprende vive en Más).
  await expect(page.getByRole('link', { name: 'Pagos' })).toBeVisible();
});

test('la página de descarga muestra el botón de Android', async ({ page }) => {
  await page.goto('./descargar/index.html');
  await expect(page.getByRole('link', { name: 'Descargar para Android' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cómo instalarla' })).toBeVisible();
});

test('estudiante: "me dieron 500 de domingo" y "copias 12" con sus categorías', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Sofi');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Estudiante/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  // Sugerimos el nivel Básico y preguntamos como a un estudiante.
  await expect(page.getByRole('radio', { name: /Básico/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: '¿Cada cuándo te dan tu dinero?' })).toBeVisible();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('button', { name: 'lonche 45' })).toBeVisible();
  await page.getByRole('button', { name: '¡Empezar!' }).click();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué gastaste o recibiste?').fill('me dieron 500 de domingo');
  await expect(page.getByText('Dinero que me dan').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué gastaste o recibiste?').fill('copias 12');
  await expect(page.getByText('Útiles y copias').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  const panel = page.getByRole('region', { name: 'Tu dinero hoy' });
  await expect(panel.getByRole('link', { name: /Te entró/ })).toContainText('$500');
  await expect(page.getByText(/hasta que te vuelvan a dar el lunes/)).toBeVisible();
  expect(errors).toEqual([]);
});
