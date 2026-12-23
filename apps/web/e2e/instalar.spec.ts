import { expect, test, type Page } from '@playwright/test';

async function startWithDemo(page: Page) {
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

test('instalar en Android: la app de verdad (APK), no la de Chrome', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startWithDemo(page);

  // En el navegador del celular aparece el aviso para instalar.
  const banner = page.getByText(
    'Instala la app de Android: con su ícono y sin depender de Chrome.',
  );
  await expect(banner).toBeVisible();
  await page.getByRole('link', { name: 'Instalar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Instala Fina' })).toBeVisible();
  await expect(banner).toBeHidden();

  // Android viene elegido: un solo botón al APK y los pasos.
  await expect(page.getByRole('radio', { name: 'Android' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  const apk = page.getByRole('link', { name: 'Descargar Fina para Android' });
  await expect(apk).toHaveAttribute('href', /fina\.apk$/);
  await expect(page.getByText(/no depende de Chrome/)).toBeVisible();
  await expect(page.getByText('Permitir de esta fuente')).toBeVisible();
  await expect(page.getByText(/Desde Chrome/)).toHaveCount(0);

  // iPhone: desde Safari, agregar a la pantalla de inicio.
  await page.getByRole('radio', { name: 'iPhone' }).click();
  await expect(page.getByText('Agregar a pantalla de inicio')).toBeVisible();
  await expect(page.getByText('Abrir como app web')).toBeVisible();

  // La X oculta el aviso.
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar aviso de instalar' }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
  await expect(banner).toBeHidden();

  expect(errors).toEqual([]);
});

test('sin internet: abre, anota y guarda', async ({ page, context }) => {
  await startWithDemo(page);
  // La app queda guardada en el teléfono (service worker) desde la primera vez.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué gastaste o recibiste?').fill('elote 25');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('link', { name: 'Movimientos', exact: true }).click();
  await expect(page.getByText('Elote').first()).toBeVisible();

  // Sigue ahí al volver a abrir, todavía sin internet.
  await page.reload();
  await expect(page.getByText('Elote').first()).toBeVisible();
  await context.setOffline(false);
});
