import {
  ACCOUNT_TYPE_LABELS,
  LIABILITY_TYPES,
  COLLECTIONS,
  formatLongDate,
  formatMonthKey,
  toCsv,
  type MonthGrid,
  type Report,
  type Transaction,
} from '@fina/core';
import { useData } from '@/stores/data';
import { isCapacitor } from './pwa';

/**
 * Guarda un archivo. En el navegador se descarga; en el APK (donde las
 * descargas normales no funcionan) se guarda y se abre "Compartir" para
 * mandarlo a Drive, WhatsApp, Archivos o correo.
 */
export async function saveFile(blob: Blob, filename: string): Promise<void> {
  if (isCapacitor()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const data = await blobToBase64(blob);
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data,
      directory: Directory.Cache,
    });
    await Share.share({ title: filename, url: uri, dialogTitle: 'Guardar o enviar' }).catch(
      () => {},
    );
    return;
  }
  downloadBlob(blob, filename);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error ?? new Error('No se pudo leer el archivo'));
    r.readAsDataURL(blob);
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const KIND_LABELS: Record<Transaction['kind'], string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
  debt_payment: 'Pago de tarjeta o deuda',
  loan_given: 'Préstamo que diste',
  loan_received: 'Préstamo que recibiste',
  loan_collected: 'Te pagaron un préstamo',
  loan_repaid: 'Pagaste un préstamo',
  investment: 'Inversión',
  tanda: 'Tanda',
};

function txRows(txs: Transaction[]) {
  const s = useData.getState();
  const acc = new Map(s.data.accounts.map((a) => [a.id, a.name]));
  const cat = new Map(s.data.categories.map((c) => [c.id, c.name]));
  const header = [
    'Fecha',
    'Tipo',
    'Descripción',
    'Comercio',
    'Categoría',
    'Cuenta',
    'Cuenta destino',
    'Monto',
    'Moneda',
    'Monto MXN',
    'Tu parte',
    'Etiquetas',
    'Nota',
    'Conciliado',
    'Origen',
  ];
  const rows = txs.map((t) => [
    t.date,
    KIND_LABELS[t.kind] ?? t.kind,
    t.description,
    t.merchant ?? '',
    t.categoryId ? (cat.get(t.categoryId) ?? t.categoryId) : '',
    t.accountId ? (acc.get(t.accountId) ?? '') : '',
    t.toAccountId ? (acc.get(t.toAccountId) ?? '') : '',
    (t.amountCents / 100).toFixed(2),
    t.currency,
    (t.amountMxnCents / 100).toFixed(2),
    t.myShareCents !== undefined ? (t.myShareCents / 100).toFixed(2) : '',
    t.tags.map((x) => `#${x}`).join(' '),
    t.note ?? '',
    t.reconciled ? 'sí' : 'no',
    t.source,
  ]);
  return { header, rows };
}

export async function exportTransactionsCsv(txs: Transaction[]) {
  const { header, rows } = txRows([...txs].sort((a, b) => a.date.localeCompare(b.date)));
  // BOM para que Excel abra bien los acentos.
  await saveFile(
    new Blob(['﻿' + toCsv([header, ...rows])], { type: 'text/csv;charset=utf-8' }),
    `fina-movimientos-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export async function exportTransactionsXlsx(txs: Transaction[]) {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const { header, rows } = txRows([...txs].sort((a, b) => a.date.localeCompare(b.date)));
  const data = [
    header.map((h) => ({ value: h, fontWeight: 'bold' as const })),
    ...rows.map((r) =>
      r.map((v, i) =>
        i === 7 || i === 9 || (i === 10 && v !== '')
          ? { type: Number, value: Number(v) }
          : { type: String, value: String(v) },
      ),
    ),
  ];
  const blob = (await writeXlsxFile(data as never, { buffer: false } as never)) as unknown as Blob;
  await saveFile(blob, `fina-movimientos-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** La tabla "Mes a mes" tal como se ve, con montos que Excel puede sumar. */
export async function exportMonthGridXlsx(g: MonthGrid, name: (id: string) => string) {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const bold = { fontWeight: 'bold' as const };
  const row = (label: string, cents: number[], total: number, extra = {}) => [
    { type: String, value: label, ...extra },
    ...[...cents, total].map((c) => ({
      type: Number,
      value: c / 100,
      format: '#,##0.00',
      ...extra,
    })),
  ];
  const data = [
    ['Categoría', ...g.months.map((m) => formatMonthKey(m, false)), 'Total'].map((value) => ({
      type: String,
      value,
      ...bold,
    })),
    row('Te entró', g.incomeCents, g.totals.incomeCents, bold),
    ...g.rows.map((r) => row(name(r.categoryId), r.cents, r.totalCents)),
    row('Utilizado', g.spentCents, g.totals.spentCents, bold),
    row('Te quedó', g.leftCents, g.totals.leftCents, bold),
  ];
  const blob = (await writeXlsxFile(data as never, { buffer: false } as never)) as unknown as Blob;
  await saveFile(blob, `fina-mes-a-mes-${g.year}.xlsx`);
}

/** Respaldo completo: todos tus datos en JSON (para llevártelos a donde quieras). */
export async function exportAllJson() {
  const s = useData.getState();
  const data: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'Fina',
    profile: s.profile,
    settings: s.settings,
  };
  for (const col of COLLECTIONS) data[col] = s.data[col].map(({ space: _s, ...rest }) => rest);
  await saveFile(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    `fina-respaldo-${new Date().toISOString().slice(0, 10)}.json`,
  );
  markBackupDone();
}

// ——————————————————— Recordatorio de respaldo ———————————————————

const LAST_BACKUP = 'fina:last-backup';
const SNOOZE = 'fina:backup-snooze';
const DAY = 86_400_000;

export function markBackupDone() {
  try {
    localStorage.setItem(LAST_BACKUP, String(Date.now()));
  } catch {
    /* sin almacenamiento */
  }
}

/** Sin cuenta, los datos solo viven en el teléfono: pedir un respaldo cada 30 días. */
export function backupDue(txCount: number, local: boolean, now = Date.now()): boolean {
  if (!local || txCount < 20) return false;
  try {
    const last = Number(localStorage.getItem(LAST_BACKUP) ?? 0);
    const snooze = Number(localStorage.getItem(SNOOZE) ?? 0);
    return now - last > 30 * DAY && now > snooze;
  } catch {
    return false;
  }
}

export function snoozeBackup(days = 14) {
  try {
    localStorage.setItem(SNOOZE, String(Date.now() + days * DAY));
  } catch {
    /* sin almacenamiento */
  }
}

// ——————————————————— Resumen en Excel ———————————————————

const SCOPE_LABELS: Record<Report['scope'], string> = {
  all: 'Todo (lo que te entró y lo que utilizaste)',
  expenses: 'Solo lo que utilizaste',
  income: 'Solo lo que te entró',
};

type Cell = {
  value: string | number;
  type?: typeof String | typeof Number;
  fontWeight?: 'bold';
  format?: string;
} | null;
const text = (v: string, bold = false): Cell => ({
  value: v,
  type: String,
  ...(bold ? { fontWeight: 'bold' as const } : {}),
});
const money = (cents: number, bold = false): Cell => ({
  value: cents / 100,
  type: Number,
  format: '$#,##0.00',
  ...(bold ? { fontWeight: 'bold' as const } : {}),
});
const num = (n: number, format = '0'): Cell => ({ value: n, type: Number, format });

/**
 * Excel fácil de leer: hoja "Resumen" (totales, en qué se fue, de dónde llegó,
 * comercios y lo más grande), "Por mes", "Movimientos" y "Cuentas".
 */
export async function exportReportXlsx(report: Report, balances: Record<string, number>) {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const s = useData.getState();
  const period = `${formatLongDate(report.from)} al ${formatLongDate(report.to)}`;

  const resumen: Cell[][] = [
    [text('Resumen de tus finanzas (Fina)', true), null, null, null],
    [text('Periodo'), text(period), null, null],
    [text('Incluye'), text(SCOPE_LABELS[report.scope]), null, null],
    [text('Generado'), text(new Date().toLocaleString('es-MX')), null, null],
    [null, null, null, null],
  ];
  if (report.scope !== 'expenses')
    resumen.push([text('Te entró', true), money(report.incomeCents, true), null, null]);
  if (report.scope !== 'income') {
    resumen.push([text('Utilizado', true), money(report.spentCents, true), null, null]);
    resumen.push([text('Gasto diario promedio'), money(report.avgDailySpentCents), null, null]);
  }
  if (report.scope === 'all') {
    resumen.push([text('Te quedó', true), money(report.balanceCents, true), null, null]);
    if (report.savedPct !== null)
      resumen.push([
        text('% de lo que te entró que te quedó'),
        num(report.savedPct / 100, '0%'),
        null,
        null,
      ]);
  }
  const section = (title: string, cols: string[], rows: Cell[][]) => {
    if (!rows.length) return;
    resumen.push([null, null, null, null]);
    resumen.push([text(title, true), null, null, null]);
    resumen.push(cols.map((c) => text(c, true)));
    resumen.push(...rows);
  };
  if (report.scope !== 'income')
    section(
      'En qué se te fue',
      ['Categoría', 'Monto', '% del gasto', 'Movimientos'],
      report.spendingByCategory.map((l) => [
        text(l.name),
        money(l.cents),
        num(l.pct / 100, '0.0%'),
        num(l.count),
      ]),
    );
  if (report.scope !== 'expenses')
    section(
      'De dónde te llegó',
      ['Categoría', 'Monto', '% de lo que entró', 'Movimientos'],
      report.incomeByCategory.map((l) => [
        text(l.name),
        money(l.cents),
        num(l.pct / 100, '0.0%'),
        num(l.count),
      ]),
    );
  if (report.scope !== 'income') {
    section(
      'En qué se va más',
      ['Comercio', 'Monto', '% del gasto', 'Veces'],
      report.topMerchants.map((l) => [
        text(l.name),
        money(l.cents),
        num(l.pct / 100, '0.0%'),
        num(l.count),
      ]),
    );
    section(
      'Tus gastos más grandes',
      ['Fecha', 'Descripción', 'Categoría', 'Monto'],
      report.largestExpenses.map((e) => [
        text(e.date),
        text(e.description),
        text(e.categoryName),
        money(e.cents),
      ]),
    );
  }

  const porMes: Cell[][] = [
    [text('Mes', true), text('Te entró', true), text('Utilizado', true), text('Te quedó', true)],
    ...report.byMonth.map((m) => [
      text(formatMonthKey(m.month)),
      money(m.incomeCents),
      money(m.spentCents),
      money(m.balanceCents),
    ]),
  ];

  const { header, rows } = txRows(report.transactions);
  const movimientos: Cell[][] = [
    header.map((h) => text(h, true)),
    ...rows.map((r) =>
      r.map((v, i) =>
        i === 7 || i === 9 || (i === 10 && v !== '')
          ? { value: Number(v), type: Number, format: '#,##0.00' }
          : text(String(v)),
      ),
    ),
  ];

  const cuentas: Cell[][] = [
    [text('Cuenta', true), text('Tipo', true), text('Tienes', true), text('Debes', true)],
    ...s.data.accounts
      .filter((a) => !a.archived)
      .map((a) => {
        const bal = balances[a.id] ?? 0;
        const owe = LIABILITY_TYPES.has(a.type);
        return [
          text(a.name),
          text(ACCOUNT_TYPE_LABELS[a.type]),
          owe ? null : money(bal),
          owe ? money(Math.max(0, -bal)) : null,
        ];
      }),
  ];

  const blob = (await writeXlsxFile(
    [resumen, porMes, movimientos, cuentas] as never,
    {
      sheets: ['Resumen', 'Por mes', 'Movimientos', 'Cuentas'],
      columns: [
        [{ width: 34 }, { width: 30 }, { width: 18 }, { width: 14 }],
        [{ width: 18 }, { width: 16 }, { width: 16 }, { width: 16 }],
        header.map((_, i) => ({ width: i === 2 ? 34 : i === 1 ? 22 : 14 })),
        [{ width: 28 }, { width: 20 }, { width: 16 }, { width: 16 }],
      ],
      buffer: false,
    } as never,
  )) as unknown as Blob;
  const scope =
    report.scope === 'all' ? 'todo' : report.scope === 'expenses' ? 'gastos' : 'ingresos';
  await saveFile(blob, `fina-resumen-${scope}-${report.from}-a-${report.to}.xlsx`);
}
