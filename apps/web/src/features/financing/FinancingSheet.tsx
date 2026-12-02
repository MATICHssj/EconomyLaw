import { useEffect, useMemo, useState } from 'react';
import {
  FINANCING_INFO,
  FINANCING_ITEMS,
  LOAN_FREQUENCIES,
  LOAN_FREQUENCY_LABELS,
  FinancingPlanSchema,
  addMonths,
  affordability,
  financingQuote,
  monthsToSave,
  todayISO,
  type FinancingItem,
  type LoanFrequency,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { createCardInstallments, createFinancing } from '@/lib/financing';
import { useFinance } from '@/lib/finance';
import { useData, useDocs } from '@/stores/data';
import {
  Button,
  Chip,
  Input,
  Money,
  MoneyInput,
  Segmented,
  Select,
  Sheet,
  Toggle,
  cx,
} from '@/components/ui';

const DOWN_PCTS = [0, 10, 20, 30];
const CARD_TERMS = [3, 6, 9, 12, 18, 24];

const termLabel = (m: number) => (m >= 24 && m % 12 === 0 ? `${m / 12} años` : `${m} meses`);

/**
 * Nueva compra a plazos (o solo simularla): auto, casa, compu, celular…
 * Con tarjeta a meses o con crédito (banco, agencia, tienda). Muestra en vivo
 * cuánto pagas cada periodo, cuánto pagas de más y si cabe en tu ingreso.
 */
export function FinancingSheet({
  open,
  onClose,
  initialItem = 'car',
}: {
  open: boolean;
  onClose: () => void;
  /** Con qué empezar: 'computer' para "compré algo a meses". */
  initialItem?: FinancingItem;
}) {
  const accounts = useDocs('accounts');
  const profile = useData((s) => s.profile);
  const debts = useDocs('debts');
  const f = useFinance();
  const today = todayISO();
  const cards = accounts.filter((a) => a.type === 'credit' && !a.archived);
  const payable = accounts.filter((a) => !a.archived && a.type !== 'credit' && a.type !== 'loan');

  const [item, setItem] = useState<FinancingItem>('car');
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [price, setPrice] = useState(0);
  const [down, setDown] = useState(0);
  const [via, setVia] = useState<'loan' | 'card'>('loan');
  const [cardId, setCardId] = useState('');
  const [months, setMonths] = useState(48);
  const [frequency, setFrequency] = useState<LoanFrequency>('monthly');
  const [ratePct, setRatePct] = useState('13.5');
  const [iva, setIva] = useState(true);
  const [insurance, setInsurance] = useState(0);
  const [feePct, setFeePct] = useState('');
  const [first, setFirst] = useState(addMonths(today, 1));
  const [fromId, setFromId] = useState('');
  const [autopay, setAutopay] = useState(false);
  const [paidBefore, setPaidBefore] = useState('');
  const [recordDown, setRecordDown] = useState(true);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const pick = (it: FinancingItem) => {
    const info = FINANCING_INFO[it];
    setItem(it);
    setMonths(info.defaultMonths);
    setRatePct(String(Math.round(info.defaultRate * 1000) / 10));
    setIva(info.ivaOnInterest);
    setFrequency(info.frequency);
    setDown(Math.round((price * info.defaultDownPct) / 100));
    setVia(info.defaultRate === 0 && cards.length ? 'card' : 'loan');
  };

  useEffect(() => {
    if (!open) return;
    setName('');
    setLender('');
    setPrice(0);
    setDown(0);
    setInsurance(0);
    setFeePct('');
    setFirst(addMonths(today, 1));
    setAutopay(false);
    setPaidBefore('');
    setRecordDown(true);
    setMore(false);
    setCardId(cards[0]?.id ?? '');
    setFromId(payable[0]?.id ?? '');
    pick(initialItem);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const info = FINANCING_INFO[item];
  const rate =
    via === 'card' && Number(ratePct) === 0
      ? 0
      : Math.max(0, Number(ratePct.replace(',', '.')) || 0) / 100;
  const quote = useMemo(
    () =>
      price > 0
        ? financingQuote({
            priceCents: price,
            downPaymentCents: down,
            months,
            annualRate: rate,
            ivaOnInterest: via === 'loan' && iva,
            frequency: via === 'card' ? 'monthly' : frequency,
            firstPaymentDate: first,
            insuranceCents: via === 'loan' ? insurance : 0,
            openingFeePct: via === 'loan' ? Number(feePct) || 0 : 0,
          })
        : null,
    [price, down, months, rate, iva, frequency, first, insurance, feePct, via],
  );
  const otherDebts = debts
    .filter((d) => !d.archived && d.plan)
    .reduce((s, d) => s + d.minPaymentCents, 0);
  const fit = quote
    ? affordability(quote.monthlyCents, profile?.monthlyIncomeCents, otherDebts)
    : null;
  const bestYield = Math.max(0, ...accounts.map((a) => a.yieldRate ?? 0));
  const saveMonths =
    quote && quote.extraCostCents > 0
      ? monthsToSave(price, quote.monthlyCents, bestYield, down)
      : null;
  const downPct = price ? Math.round((down / price) * 100) : 0;

  async function save() {
    if (!quote) return;
    setBusy(true);
    try {
      if (via === 'card') {
        await createCardInstallments({
          name,
          item,
          priceCents: price,
          downPaymentCents: down,
          months,
          annualRate: rate,
          cardAccountId: cardId,
          downFromAccountId: fromId || null,
        });
      } else {
        await createFinancing({
          name,
          recordDownPayment: recordDown,
          plan: FinancingPlanSchema.parse({
            item,
            priceCents: price,
            downPaymentCents: down,
            financedCents: quote.financedCents,
            months,
            frequency,
            annualRate: rate,
            ivaOnInterest: iva,
            firstPaymentDate: first,
            insuranceCents: insurance,
            openingFeePct: Number(feePct) || 0,
            paidCount: Math.max(0, Math.floor(Number(paidBefore) || 0)),
            payFromAccountId: fromId || null,
            autopay,
            lender: lender.trim() || undefined,
          }),
        });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const terms = via === 'card' ? CARD_TERMS : info.terms;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Compra a plazos"
      focusFirstField={false}
      footer={
        <div className="space-y-2">
          <Button
            block
            size="lg"
            disabled={!quote || busy || quote.financedCents <= 0 || (via === 'card' && !cardId)}
            onClick={() => void save()}
          >
            Guardar y seguir mis pagos
          </Button>
          <Button block variant="ghost" onClick={onClose}>
            Solo estaba simulando
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <section className="space-y-2">
          <p className="text-sm font-medium text-ink">¿Qué compraste (o quieres comprar)?</p>
          <div className="grid grid-cols-4 gap-2">
            {FINANCING_ITEMS.map((it) => (
              <button
                key={it}
                type="button"
                aria-pressed={item === it}
                onClick={() => pick(it)}
                className={cx(
                  'flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-center text-xs font-medium transition',
                  item === it
                    ? 'border-accent-500 bg-accent-50 text-ink dark:bg-accent-950/40'
                    : 'border-line text-muted hover:border-accent-300',
                )}
              >
                <EmojiIcon emoji={FINANCING_INFO[it].icon} className="h-5 w-5" />
                <span className="leading-tight">{FINANCING_INFO[it].label}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Nombre"
            placeholder={info.label}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
          <MoneyInput
            label="Precio total"
            value={price}
            onChange={(v) => {
              setPrice(v);
              setDown(Math.round(v * (price ? down / price : info.defaultDownPct / 100)));
            }}
          />
        </div>

        <section className="space-y-2">
          <p className="text-sm font-medium text-ink">
            Enganche {price > 0 && <span className="text-muted">· {downPct} %</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {DOWN_PCTS.map((p) => (
              <Chip
                key={p}
                active={downPct === p}
                onClick={() => setDown(Math.round((price * p) / 100))}
              >
                {p === 0 ? 'Sin enganche' : `${p} %`}
              </Chip>
            ))}
          </div>
          <MoneyInput
            label="Enganche en pesos"
            value={down}
            onChange={(v) => setDown(Math.min(v, price))}
          />
        </section>

        <Segmented
          label="¿Cómo lo pagas?"
          value={via}
          onChange={(v) => {
            setVia(v);
            if (v === 'card') {
              setMonths(12);
              setRatePct('0');
            } else pick(item);
          }}
          options={[
            { value: 'loan', label: 'Crédito (banco, agencia, tienda)' },
            { value: 'card', label: 'Tarjeta a meses' },
          ]}
        />

        {via === 'card' &&
          (cards.length ? (
            <Select
              label="¿Con qué tarjeta?"
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              options={cards.map((c) => ({ value: c.id, label: c.name }))}
            />
          ) : (
            <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">
              Primero agrega tu tarjeta de crédito en Más → Cuentas.
            </p>
          ))}

        <section className="space-y-2">
          <p className="text-sm font-medium text-ink">Plazo</p>
          <div className="flex flex-wrap gap-2">
            {terms.map((m) => (
              <Chip key={m} active={months === m} onClick={() => setMonths(m)}>
                {termLabel(m)}
              </Chip>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label={via === 'card' ? 'Tasa anual (0 = sin intereses)' : 'Tasa anual (%)'}
            inputMode="decimal"
            value={ratePct}
            onChange={(e) => setRatePct(e.target.value.replace(/[^\d.,]/g, ''))}
          />
          {via === 'loan' ? (
            <Select
              label="Pagos"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as LoanFrequency)}
              options={LOAN_FREQUENCIES.map((fq) => ({
                value: fq,
                label: LOAN_FREQUENCY_LABELS[fq],
              }))}
            />
          ) : (
            <div />
          )}
        </div>
        {via === 'loan' && <p className="-mt-3 text-xs text-muted">{info.hint}</p>}

        {via === 'loan' && (
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Primer pago"
                type="date"
                value={first}
                onChange={(e) => setFirst(e.target.value)}
              />
              <Select
                label="Lo pago desde"
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                options={[
                  { value: '', label: 'Elegir después' },
                  ...payable.map((a) => ({ value: a.id, label: a.name })),
                ]}
              />
            </div>
            <Toggle
              checked={autopay}
              onChange={setAutopay}
              label="Se cobra solo (domiciliado)"
              description="Lo anoto en su fecha sin que tengas que tocar nada."
            />
            <button
              type="button"
              className="text-sm font-medium text-accent-700"
              onClick={() => setMore((m) => !m)}
            >
              {more
                ? 'Menos opciones'
                : 'Más opciones: seguro, comisión, IVA, pagos que ya hiciste'}
            </button>
            {more && (
              <div className="space-y-3 rounded-2xl bg-surface-2 p-3">
                <Input
                  label="¿Con quién? (agencia, banco o tienda)"
                  value={lender}
                  maxLength={60}
                  onChange={(e) => setLender(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <MoneyInput label="Seguro por pago" value={insurance} onChange={setInsurance} />
                  <Input
                    label="Comisión por apertura (%)"
                    inputMode="decimal"
                    value={feePct}
                    onChange={(e) => setFeePct(e.target.value.replace(/[^\d.]/g, ''))}
                  />
                </div>
                <Toggle
                  checked={iva}
                  onChange={setIva}
                  label="Cobran IVA sobre los intereses"
                  description="En autos, motos, tiendas y préstamos sí (16 %); en hipotecas no."
                />
                <Input
                  label="¿Cuántos pagos ya hiciste?"
                  inputMode="numeric"
                  value={paidBefore}
                  onChange={(e) => setPaidBefore(e.target.value.replace(/\D/g, ''))}
                  hint="Si ya lo estabas pagando antes de usar Fina."
                />
                <Toggle
                  checked={recordDown}
                  onChange={setRecordDown}
                  label="Anotar el enganche como gasto de hoy"
                />
              </div>
            )}
          </section>
        )}

        {quote && (
          <section
            className="space-y-3 rounded-2xl border border-line bg-surface p-4"
            aria-label="Cuánto pagarías"
          >
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-sm text-muted">
                  Pago {via === 'card' ? 'mensual' : LOAN_FREQUENCY_LABELS[frequency].toLowerCase()}
                </p>
                <Money cents={quote.paymentCents} className="text-3xl font-extrabold text-ink" />
              </div>
              <p className="pb-1 text-right text-sm text-muted">
                {quote.count} pagos
                {quote.lastDate && (
                  <>
                    <br />
                    terminas en {quote.lastDate.slice(0, 7).split('-').reverse().join('/')}
                  </>
                )}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-muted">Te prestan</dt>
                <dd className="font-semibold text-ink">
                  <Money cents={quote.financedCents} />
                </dd>
              </div>
              <div>
                <dt className="text-muted">Pagas en total</dt>
                <dd className="font-semibold text-ink">
                  <Money cents={quote.totalPaidCents} />
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted">Pagas de más (intereses, seguro y comisión)</dt>
                <dd
                  className={cx(
                    'font-semibold',
                    quote.extraCostCents > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-income',
                  )}
                >
                  {quote.extraCostCents > 0 ? (
                    <>
                      <Money cents={quote.extraCostCents} /> · {quote.extraPct} % del precio
                    </>
                  ) : (
                    'Nada: sin intereses'
                  )}
                </dd>
              </div>
            </dl>
            {fit && (
              <p
                className={cx(
                  'rounded-xl p-2.5 text-sm',
                  fit.level === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : fit.level === 'warn'
                      ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
                      : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200',
                )}
              >
                {fit.message}
              </p>
            )}
            {!profile?.monthlyIncomeCents && (
              <p className="text-xs text-muted">
                Pon tu ingreso en Ajustes → Perfil y te digo si este pago cabe en tu bolsillo.
              </p>
            )}
            {saveMonths !== null && (
              <p className="text-sm text-muted">
                Si en vez de pagarlo ahorras <Money cents={quote.monthlyCents} /> al mes
                {bestYield > 0
                  ? ` (con el ${Math.round(bestYield * 1000) / 10} % de tu cuenta)`
                  : ''}
                , lo juntas en <b className="text-ink">{termLabel(saveMonths)}</b> y te ahorras{' '}
                <Money cents={quote.extraCostCents} />.
              </p>
            )}
            {f.loansOwed > 0 && (
              <p className="text-xs text-muted">
                Ya debes <Money cents={f.loansOwed} /> en otras compras a plazos.
              </p>
            )}
          </section>
        )}
      </div>
    </Sheet>
  );
}
