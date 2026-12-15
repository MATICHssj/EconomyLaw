import { RECURRING_EXAMPLES, type Recurring, type RecurringExample } from '@fina/core';
import { Chip, Input, Segmented } from '@/components/ui';

const HELP: Record<Recurring['payMethod'], string> = {
  auto: 'Domiciliado o cargo a tu tarjeta: el dinero se jala solo. Lo anoto en su fecha y te aviso si tu cuenta no alcanza.',
  manual:
    'Lo pagas tú por transferencia, app o ventanilla. Te recuerdo antes y lo marcas con "Ya lo pagué".',
  informal:
    'En efectivo o a una persona (renta al casero, la señora de la limpieza, el gas…). Sin recibo: te recuerdo y lo marcas.',
};

/** ¿Cómo se paga? Se cobra solo (formal) · Lo pago yo · Informal (efectivo / a una persona). */
export function PayMethodFields({
  value,
  onChange,
}: {
  value: Pick<Recurring, 'payMethod' | 'payee' | 'autoCreate'>;
  onChange: (patch: Partial<Recurring>) => void;
}) {
  const method = value.autoCreate ? 'auto' : value.payMethod;
  return (
    <div className="space-y-2">
      <Segmented
        label="¿Cómo se paga?"
        value={method}
        onChange={(m) => onChange({ payMethod: m, autoCreate: m === 'auto' })}
        options={[
          { value: 'auto', label: 'Se cobra solo' },
          { value: 'manual', label: 'Lo pago yo' },
          { value: 'informal', label: 'Informal' },
        ]}
      />
      <p className="text-xs text-muted">{HELP[method]}</p>
      {method === 'informal' && (
        <Input
          label="¿A quién le pagas? (opcional)"
          value={value.payee ?? ''}
          maxLength={60}
          placeholder="Ej. Don Ramiro (casero)"
          onChange={(e) => onChange({ payee: e.target.value || undefined })}
        />
      )}
    </div>
  );
}

/** Ejemplos para crear un recordatorio con un toque: Netflix, luz, renta, pago del auto… */
export function RecurringExamples({
  onPick,
}: {
  onPick: (patch: (r: Recurring) => Recurring) => void;
}) {
  const groups = [...new Set(RECURRING_EXAMPLES.map((e) => e.group))];
  const apply = (e: RecurringExample) =>
    onPick((r) => ({
      ...r,
      name: e.name,
      frequency: e.frequency,
      payMethod: e.payMethod,
      autoCreate: e.payMethod === 'auto',
      isSubscription: !!e.isSubscription,
      variable: !!e.variable,
      template: { ...r.template, kind: 'expense', categoryId: e.categoryId, description: e.name },
    }));
  return (
    <details className="rounded-2xl bg-surface-2 p-3" open>
      <summary className="cursor-pointer text-sm font-medium text-ink">Ejemplos (toca uno)</summary>
      <div className="mt-2 space-y-2">
        {groups.map((g) => (
          <div key={g}>
            <p className="mb-1 text-xs text-muted">{g}</p>
            <div className="flex flex-wrap gap-1.5">
              {RECURRING_EXAMPLES.filter((e) => e.group === g).map((e) => (
                <Chip key={e.name} onClick={() => apply(e)}>
                  {e.name}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
