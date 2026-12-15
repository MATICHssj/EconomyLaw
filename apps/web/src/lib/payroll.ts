import {
  addDays,
  matchPayslipDeposit,
  newId,
  parsePayslipXml,
  todayISO,
  type Payslip,
  type Transaction,
} from '@fina/core';
import { cleanAny, commitWithUndo, ensureAccountChanges, type Change } from '@/lib/actions';
import { useData } from '@/stores/data';

/** Lee XML sueltos o dentro de un ZIP (así los manda el SAT o el portal de nómina). */
export async function readXmlFiles(files: FileList | File[]): Promise<string[]> {
  const out: string[] = [];
  for (const f of Array.from(files)) {
    if (f.size > 20 * 1024 * 1024) continue;
    if (f.name.toLowerCase().endsWith('.zip')) {
      const { unzipSync, strFromU8 } = await import('fflate');
      const entries = unzipSync(new Uint8Array(await f.arrayBuffer()));
      for (const [name, data] of Object.entries(entries))
        if (name.toLowerCase().endsWith('.xml') && data.length < 2 * 1024 * 1024)
          out.push(strFromU8(data));
    } else if (f.size < 2 * 1024 * 1024) out.push(await f.text());
  }
  return out;
}

export interface PayslipImport {
  added: Payslip[];
  /** Ya los tenías (mismo folio fiscal). */
  repeated: number;
  /** No eran recibo de nómina (p. ej. una factura). */
  notPayroll: number;
  /** Anotaste el depósito con otro monto. */
  mismatched: Array<{ payslip: Payslip; tx: Transaction }>;
  /** No estaba el depósito y lo anotamos. */
  createdDeposits: number;
  /** Recibos viejos: solo cuentan para tu resumen, no cambian tu saldo. */
  oldOnes: number;
}

/** Cuántos días atrás un recibo sin depósito todavía se anota como ingreso. */
const RECENT_DAYS = 10;

export async function importPayslips(xmls: string[]): Promise<PayslipImport> {
  const s = useData.getState();
  const known = new Set(s.data.payslips.map((p) => p.id));
  const taken = new Set(s.data.payslips.map((p) => p.txId).filter((x): x is string => !!x));
  const salary = (s.profile?.incomeSources ?? []).find((x) => x.kind === 'salary');
  const today = todayISO();
  const stamp = new Date().toISOString();
  const out: PayslipImport = {
    added: [],
    repeated: 0,
    notPayroll: 0,
    mismatched: [],
    createdDeposits: 0,
    oldOnes: 0,
  };
  const changes: Change[] = [];
  let accountId: string | null = salary?.accountId ?? null;

  for (const xml of xmls) {
    const r = parsePayslipXml(xml);
    if (!r.ok) {
      out.notPayroll++;
      continue;
    }
    if (known.has(r.payslip.id)) {
      out.repeated++;
      continue;
    }
    known.add(r.payslip.id);
    const p: Payslip = { ...r.payslip, txId: null, createdAt: stamp };
    const match = matchPayslipDeposit(p, s.data.transactions, taken);
    if (match) {
      p.txId = match.tx.id;
      taken.add(match.tx.id);
      if (!match.exact) out.mismatched.push({ payslip: p, tx: match.tx });
    } else if (p.paidOn >= addDays(today, -RECENT_DAYS) && p.paidOn <= today) {
      if (!accountId) {
        const a = ensureAccountChanges();
        accountId = a.accountId;
        changes.push(...a.changes);
      }
      const tx: Transaction = {
        id: newId(),
        kind: 'income',
        amountCents: p.netCents,
        currency: 'MXN',
        amountMxnCents: p.netCents,
        accountId,
        toAccountId: null,
        categoryId: 'salary',
        tags: [],
        description: 'Sueldo',
        merchant: p.employer,
        date: p.paidOn,
        createdAt: stamp,
        updatedAt: stamp,
        source: 'import',
        status: 'cleared',
        reconciled: false,
        attachments: [],
        ...(salary ? { incomeSourceId: salary.id } : {}),
      };
      changes.push({ space: 'personal', col: 'transactions', before: null, after: tx });
      p.txId = tx.id;
      taken.add(tx.id);
      out.createdDeposits++;
    } else out.oldOnes++;
    changes.push({ space: 'personal', col: 'payslips', before: null, after: p });
    out.added.push(p);
  }

  if (out.added.length) {
    const n = out.added.length;
    await commitWithUndo(changes, n === 1 ? 'Recibo guardado' : `${n} recibos guardados`);
  }
  return out;
}

/** Corrige el depósito al monto exacto del recibo. */
export async function fixDepositAmount(
  tx: Transaction & { space?: 'personal' | 'household' },
  netCents: number,
) {
  await commitWithUndo(
    [
      {
        space: tx.space ?? 'personal',
        col: 'transactions',
        before: cleanAny(tx),
        after: cleanAny({
          ...tx,
          amountCents: netCents,
          amountMxnCents: netCents,
          updatedAt: new Date().toISOString(),
        }),
      },
    ],
    'Monto corregido',
  );
}
