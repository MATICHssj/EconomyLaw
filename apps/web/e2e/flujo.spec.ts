import { expect, test } from '@playwright/test';

test('bienvenida → datos de ejemplo → anotar "galleta 30" → aparece en Movimientos', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: /Organizado/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText(/Buen[oa]s/)).toBeVisible();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('galleta 30');
  await expect(page.getByText('Tiendita y antojos').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  await page.goto('./#/movimientos');
  await expect(page.getByText('Galleta').first()).toBeVisible();

  // Ver toda la comida y un viaje de ejemplo.
  await page.goto('./#/movimientos?cat=fam:food');
  await expect(page.getByText('Toda la comida · en total')).toBeVisible();
  await page.goto('./#/viajes');
  await expect(page.getByText('Playa del Carmen')).toBeVisible();

  // Resumen fácil de leer y descarga en Excel (solo lo que gasté, últimos 3 meses).
  await page.goto('./#/resumen');
  await page.getByRole('button', { name: 'Últimos 3 meses' }).click();
  await page.getByRole('radio', { name: 'Lo utilizado' }).click();
  await expect(page.getByRole('heading', { name: 'En qué se te fue' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel' }).click();
  expect((await download).suggestedFilename()).toMatch(/^fina-resumen-gastos-.*\.xlsx$/);

  // La luz cambia de monto: se paga con lo que de verdad llegó.
  await page.goto('./#/pagos');
  const luz = page.getByRole('listitem').filter({ hasText: 'Luz (CFE)' });
  await expect(luz).toContainText('aprox.');
  await luz.getByRole('button', { name: 'Ya lo pagué' }).click();
  const sheet = page.getByRole('dialog', { name: 'Pagar Luz (CFE)' });
  await sheet.getByLabel('¿Cuánto llegó esta vez?').fill('615');
  await sheet.getByRole('button', { name: 'Anotar pago' }).click();
  await page.goto('./#/movimientos');
  await expect(page.getByText('$615').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('anotar con formulario: monto, en qué fue y "ayer"', async ({ page }) => {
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
  // Desde Inicio se abre directo el formulario (sin escribir "uber 85").
  await page.getByRole('button', { name: 'Anotar con formulario' }).click();
  await expect(page.getByRole('radio', { name: 'Formulario' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByLabel('¿Cuánto?').fill('350');
  await page.getByLabel('¿En qué fue?').fill('Clase de natación de Mateo');
  await page.getByRole('button', { name: 'Ayer', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.goto('./#/movimientos');
  await expect(page.getByText('Clase de natación de Mateo', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ayer' })).toBeVisible();
  // En la barra, para todos los niveles: la Agenda (Aprende vive en Más).
  await expect(page.getByRole('link', { name: 'Agenda' })).toBeVisible();
});

test('la página de descarga ofrece la web, y el APK solo si ya existe', async ({ page }) => {
  const api = 'https://api.github.com/repos/**';
  const cors = { 'Access-Control-Allow-Origin': '*' };
  await page.route(api, (r) => r.fulfill({ status: 404, headers: cors, json: {} }));
  await page.goto('./descargar/index.html');
  await expect(page.getByRole('heading', { name: 'Cómo instalarla' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir Fina' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Descargar para Android' })).toBeHidden();

  await page.unroute(api);
  await page.route(api, (r) =>
    r.fulfill({
      headers: cors,
      json: { tag_name: 'v0.1.9', assets: [{ name: 'fina.apk', size: 9_000_000 }] },
    }),
  );
  await page.reload();
  await expect(page.getByRole('link', { name: 'Descargar para Android' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir Fina' })).toBeHidden();
  await expect(page.getByText('Permitir de esta fuente')).toBeVisible();
});

test('estudiante: "me dieron 500 de domingo" y "copias 12" con sus categorías', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Sofi');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Estudiante/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  // Sugerimos el nivel Básico y preguntamos como a un estudiante.
  await expect(page.getByRole('radio', { name: /Básico/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: '¿De dónde te llega dinero?' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Ingreso: Lo que me dan' })).toBeVisible();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('button', { name: 'lonche 45' })).toBeVisible();
  await page.getByRole('button', { name: '¡Empezar!' }).click();

  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('me dieron 500 de domingo');
  await expect(page.getByText('Dinero que me dan').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
  await page.getByLabel('¿Qué pagaste o recibiste?').fill('copias 12');
  await expect(page.getByText('Útiles y copias').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  const panel = page.getByRole('region', { name: 'Tu dinero hoy' });
  await expect(panel.getByRole('link', { name: /Te entró/ })).toContainText('$500');
  await expect(page.getByText(/hasta que te vuelvan a dar el lunes/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('estudiante que trabaja y tiene un negocio: varios tipos e ingresos a la vez', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Dani');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: /Estudiante/ }).click();
  await page.getByRole('checkbox', { name: /Trabajo con sueldo/ }).click();
  await page.getByRole('checkbox', { name: /Tengo un negocio/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('radio', { name: /Organizado/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Continuar' }).click();

  const sueldo = page.getByRole('group', { name: 'Ingreso: Sueldo' });
  await sueldo.getByLabel('¿Cuánto cada vez?').fill('4500');
  const negocio = page.getByRole('group', { name: 'Ingreso: Negocio' });
  await negocio.getByLabel('Nombre del ingreso').fill('Tortas');
  await page
    .getByRole('group', { name: 'Ingreso: Tortas' })
    .getByLabel('Etiqueta para los gastos de este negocio')
    .fill('tortas');
  await page
    .getByRole('group', { name: 'Ingreso: Tortas' })
    .getByLabel('En un mes normal')
    .fill('6000');
  await page
    .getByRole('group', { name: 'Ingreso: Tortas' })
    .getByLabel('En un mes flojo')
    .fill('2000');
  await expect(page.getByText(/En un mes normal te caen/)).toContainText('$15,000');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: '¡Empezar!' }).click();

  for (const t of ['+4500 quincena', 'vendí 900', 'pan y jamón 300 #tortas']) {
    await page.getByRole('button', { name: 'Anotar un gasto o ingreso' }).click();
    await page.getByLabel('¿Qué pagaste o recibiste?').fill(t);
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  }
  await page.goto('./#/ingresos');
  await expect(
    page
      .getByRole('region', { name: 'Sueldo' })
      .or(page.getByLabel('Sueldo', { exact: true }))
      .first(),
  ).toContainText('$4,500');
  const tortas = page.getByLabel('Tortas', { exact: true });
  await expect(tortas).toContainText('Ganancia');
  await expect(tortas).toContainText('+$600');
  expect(errors).toEqual([]);
});

test('los datos de ejemplo se quitan desde Inicio con un toque', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await page.getByLabel('Tu nombre').fill('Ale');
  for (let i = 0; i < 7; i++) {
    const next = page.getByRole('button', { name: 'Continuar' });
    if (!(await next.isVisible().catch(() => false))) break;
    await next.click();
  }
  await page.getByRole('button', { name: /datos de ejemplo/ }).click();
  await expect(page.getByText('Estás viendo datos de ejemplo.')).toBeVisible();
  await page.getByRole('button', { name: 'Quitarlos y dejar lo mío' }).click();
  await expect(page.getByText('Estás viendo datos de ejemplo.')).toBeHidden();
  await page.goto('./#/movimientos');
  await expect(page.getByText('Quincena')).toHaveCount(0);
});

test('con un archivo de Fina se entra directo, ya acomodada', async ({ page }) => {
  await page.goto('./');
  const createdAt = '2026-01-01T12:00:00.000Z';
  const backup = {
    app: 'Fina',
    profile: { name: 'Sam', level: 'expert', onboarded: true },
    settings: { nav: ['/movimientos', '/hojas'], labels: { '/hojas': 'Mis tablas' } },
    categories: [{ id: 'cena', name: 'Cena', emoji: 'i:soup', type: 'expense' }],
    rules: [
      {
        id: 'r1',
        match: { contains: 'cena' },
        set: { categoryId: 'cena' },
        createdAt,
      },
    ],
  };
  await page.getByLabel('Elegir respaldo').setInputFiles({
    name: 'fina.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole('button', { name: /^Restaurar 2/ }).click();
  await expect(page.getByRole('heading', { name: /Sam/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mis tablas' }).first()).toBeVisible();
  await page.goto('./#/pegar');
  await page.getByLabel('Pega aquí, un movimiento por renglón').fill('cena 150');
  await page.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByLabel('Categoría de Cena')).toHaveValue('cena');
});

test('una tarjeta sin fecha de corte también dice cuánto se debe', async ({ page }) => {
  await page.goto('./');
  const backup = {
    app: 'Fina',
    profile: { name: 'Sam', level: 'basic', onboarded: true },
    settings: { balanceCheckEvery: 'never' },
    accounts: [
      {
        id: 'tdc',
        name: 'Mi tarjeta',
        type: 'credit',
        openingBalanceCents: -123400,
        createdAt: '2026-01-01T12:00:00.000Z',
      },
    ],
  };
  await page.getByLabel('Elegir respaldo').setInputFiles({
    name: 'fina.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole('button', { name: /^Restaurar 1/ }).click();
  await expect(page.getByRole('heading', { name: /Sam/ })).toBeVisible();
  await page.goto('./#/tarjetas');
  await expect(page.getByRole('link', { name: /Mi tarjeta/ }).last()).toContainText('$1,234');
});
