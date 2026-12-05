import { Segmented } from '@/components/ui';
import { usePartner, type Whose } from './usePartner';

/**
 * Modo pareja: ¿de quién es el gasto? y, si es compartido, ¿quién pagó?
 * Se oculta si no tienes hogar.
 */
export function WhoFields({
  whose,
  onWhose,
  paidByPartner,
  onPaidByPartner,
}: {
  whose: Whose;
  onWhose: (w: Whose) => void;
  paidByPartner: boolean;
  onPaidByPartner: (v: boolean) => void;
}) {
  const { household, partner } = usePartner();
  if (!household) return null;
  const partnerName = partner?.name ?? 'Mi pareja';
  return (
    <div className="space-y-3">
      <Segmented
        label="¿De quién es?"
        value={whose}
        onChange={onWhose}
        options={[
          { value: 'mine', label: 'Solo mío' },
          { value: 'both', label: 'De los dos' },
          ...(partner ? [{ value: 'partner' as const, label: `De ${partnerName}` }] : []),
        ]}
      />
      {whose !== 'mine' && partner && (
        <Segmented
          label="¿Quién pagó?"
          value={paidByPartner ? 'partner' : 'me'}
          onChange={(v) => onPaidByPartner(v === 'partner')}
          options={[
            { value: 'me', label: 'Yo' },
            { value: 'partner', label: partnerName },
          ]}
        />
      )}
      <p className="text-xs text-muted">
        {whose === 'mine'
          ? 'Solo lo ves tú y no entra en las cuentas de la pareja.'
          : whose === 'both'
            ? `Se reparte según cómo se organizan en ${household.name}.`
            : `Es solo de ${partnerName}: ${paidByPartner ? 'lo pagó y queda registrado' : 'te lo debe completo'}.`}
      </p>
    </div>
  );
}
