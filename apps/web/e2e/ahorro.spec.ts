import { expect, test } from '@playwright/test';

test('ahorro: lista de deseos, ¿me lo compro?, págate primero y alcancía', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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

  // Inicio: ya pasaron los días de espera de la bocina.
  await expect(page.getByText('¿Todavía quieres Bocina bluetooth?')).toBeVisible();
  await page.getByRole('button', { name: 'Ya no lo quiero' }).click();
  await expect(page.getByText(/que no utilizaste/).first()).toBeVisible();

  // Lista de deseos: se suma a "Lo que no compré" y se agrega algo nuevo.
  await page.goto('./#/deseos');
  await expect(page.getByRole('button', { name: /Mandar \$4,797 a/ })).toBeVisible();
  await page.getByRole('button', { name: 'Agregar algo que quiero' }).click();
  const sheet = page.getByRole('dialog', { name: 'Algo que quiero comprar' });
  await sheet.getByLabel('¿Qué es?').fill('Lentes de sol');
  await sheet.getByLabel('¿Cuánto cuesta?').fill('1500');
  await expect(sheet.getByText(/horas de trabajo/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Agregar a mi lista' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Lentes de sol')).toBeVisible();
  await expect(page.getByText('Faltan 3 días para decidir').first()).toBeVisible();

  // ¿Me lo compro?: algo que no alcanza → "Mejor no".
  await page.goto('./#/herramientas/me-lo-compro');
  await page.getByLabel('¿Qué quieres comprar?').fill('Consola');
  await page.getByLabel('¿Cuánto cuesta?').fill('60000');
  await expect(page.getByText('Hoy no te alcanza')).toBeVisible();
  await page.getByRole('button', { name: 'Mejor no' }).click();
  await expect(page.getByText(/Se suma a “Lo que no compré”/)).toBeVisible();

  // Págate primero automático: al anotar el sueldo, se aparta el 10 % solo.
  await page.goto('./#/ahorro');
  await page.getByRole('switch', { name: 'Apartar en cuanto me entra dinero' }).click();
  await page.getByRole('switch', { name: 'Redondear mis gastos' }).click();
  await expect(page.getByText('Redondear a')).toBeVisible();
  // Mismo documento (sin recargar), como al tocar "Inicio".
  await page.getByRole('link', { name: 'Inicio' }).click();
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('me pagaron 8000');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText(/Te pagaste primero: apartamos \$800/)).toBeVisible();

  // Alcancía: un café de $43 deja $7.
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('café 43');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.goto('./#/ahorro');
  await expect(page.getByText('En tu alcancía (1 gasto redondeado)')).toBeVisible();
  await page.getByRole('button', { name: /Apartar \$7 ahora/ }).click();
  await expect(page.getByText(/Apartaste \$7 de tu alcancía/)).toBeVisible();

  expect(errors).toEqual([]);
});

test('calculadora de retiro (Afore)', async ({ page }) => {
  await page.goto('./');
  // La app pide la bienvenida primero (sin cuenta, en este teléfono).
  {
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
    await page.goto('./#/herramientas/afore');
  }
  await page.getByLabel('Tu edad').fill('30');
  await page.getByLabel('Tu sueldo mensual (bruto)').fill('20000');
  await expect(page.getByText('Tu pensión aproximada, en pesos de hoy')).toBeVisible();
  await expect(page.getByText(/de tu sueldo de hoy/)).toBeVisible();
  await expect(page.getByText(/Necesitas ahorrar unos|ya llegarías/)).toBeVisible();
});
