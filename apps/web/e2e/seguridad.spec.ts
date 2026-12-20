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

test('la web funciona con su política de seguridad (CSP) sin bloqueos', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) blocked.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(`Refused to load (CSP): ${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await startWithDemo(page);
  if (process.env.WEB_CSP === '1')
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);

  for (const hash of ['#/movimientos', '#/mas', '#/ajustes', '#/instalar', '#/reportes']) {
    await page.goto(`./${hash}`);
    await page.waitForLoadState('networkidle');
  }
  await page.goto('./descargar/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(blocked).toEqual([]);
});

test('PIN: tras 5 errores pide esperar y no deja entrar ni con el correcto', async ({ page }) => {
  await startWithDemo(page);
  await page.goto('./#/ajustes');
  await page.getByRole('switch', { name: /Bloqueo con PIN/ }).click();
  await page.getByLabel('PIN de 4 a 6 dígitos').fill('2468');
  await page.getByRole('button', { name: 'Guardar PIN' }).click();
  await expect(page.getByText('PIN activado')).toBeVisible();

  // Al abrir otra vez, pide el PIN. Solo 4 dígitos: se revisa al cuarto.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible();
  for (let i = 0; i < 5; i++) {
    for (const d of '1111') await page.getByRole('button', { name: d, exact: true }).click();
    await page.waitForTimeout(650);
  }
  await expect(page.getByText(/Demasiados intentos\. Espera 0:[0-3]\d/)).toBeVisible();
  for (const d of '2468') await page.getByRole('button', { name: d, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ingresa tu PIN' })).toBeVisible();

  // Quitar el PIN pide el PIN actual (aquí: pasada la espera, simulada).
  await page.evaluate(() => localStorage.removeItem('fina:pin-fails'));
  await page.reload();
  for (const d of '2468') await page.getByRole('button', { name: d, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await page.getByRole('switch', { name: /Bloqueo con PIN/ }).click();
  await expect(page.getByRole('heading', { name: 'Quitar el PIN' })).toBeVisible();
  await page.getByLabel('Escribe tu PIN actual').fill('1357');
  await page.getByRole('button', { name: 'Quitar PIN' }).click();
  await expect(page.getByText('El PIN no es correcto.')).toBeVisible();
  await page.getByLabel('Escribe tu PIN actual').fill('2468');
  await page.getByRole('button', { name: 'Quitar PIN' }).click();
  await expect(page.getByText('PIN quitado')).toBeVisible();
});
