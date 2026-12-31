import { expect, test, type Page } from '@playwright/test';

async function start(page: Page) {
  // Lunes 28 de diciembre de 2026.
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00-06:00'));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  for (let i = 0; i < 6; i++) {
    const expert = page.getByRole('radio', { name: /Experto/ });
    if (await expert.isVisible().catch(() => false)) await expert.click();
    const next = page.getByRole('button', { name: 'Continuar' });
    if (!(await next.isVisible().catch(() => false))) break;
    await next.click();
  }
  await page.getByRole('button', { name: '¡Empezar!' }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();
}

test('Agenda: escribir "pagar luz 500 el 15" lo pone en su día y luego se paga', async ({
  page,
}) => {
  await start(page);
  // Desde Inicio, en la misma barra de siempre.
  await page.getByLabel('Anotar gasto o ingreso').fill('pagar luz 500 el 30');
  await expect(page.getByTestId('reminder-preview')).toContainText('miércoles 30 de diciembre');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.getByText('Lo que sigue')).toBeVisible();
  // No se anotó como gasto.
  await expect(page.getByRole('link', { name: /Utilizado \$0/ })).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Principal' })
    .last()
    .getByRole('link', { name: 'Agenda' })
    .click();
  const week = page.getByRole('region', { name: 'Esta semana' });
  await expect(week).toContainText('Luz');

  // En la Agenda no hace falta "pagar", ni el monto; y puede ser lejos.
  const box = page.getByLabel('¿Qué hay que pagar y cuándo?');
  await box.fill('tenencia el 20 de marzo');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.getByRole('region', { name: 'Más adelante' })).toContainText('Sin monto');

  // En el calendario: tocar un día y escribir sin fecha.
  await page.getByRole('radio', { name: 'Calendario' }).click();
  await page.getByRole('button', { name: /^31 de diciembre/ }).click();
  await box.fill('dentista 800');
  await expect(page.getByTestId('reminder-preview')).toContainText('31 de diciembre');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.getByRole('button', { name: /^31 de diciembre, \d evento/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Dentista' })).toBeVisible();

  // Pagar uno lo anota como gasto y lo quita de la agenda.
  await page.getByRole('radio', { name: 'Lista' }).click();
  await week
    .getByRole('listitem')
    .filter({ hasText: 'Luz' })
    .getByRole('button', { name: 'Ya lo pagué' })
    .click();
  await expect(week.getByText('Luz', { exact: true })).toHaveCount(0);
  await page.goto('./#/movimientos');
  await expect(page.getByText('Luz', { exact: true })).toBeVisible();

  // Sin monto: al pagar pregunta cuánto; y se puede cambiar o borrar.
  await page.goto('./#/calendario');
  await page.getByRole('button', { name: 'Cambiar Tenencia' }).click();
  await page.getByRole('button', { name: 'Borrar pendiente' }).click();
  await expect(page.getByRole('region', { name: 'Más adelante' })).toHaveCount(0);
});

test('Agenda: si ya lo pagaste, un toque lo vuelve gasto', async ({ page }) => {
  await start(page);
  await page.getByLabel('Anotar gasto o ingreso').fill('pagar agua 200 hoy');
  await page.getByRole('button', { name: 'Ya lo pagué: anótalo como gasto' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('link', { name: /Utilizado \$200/ })).toBeVisible();
});
