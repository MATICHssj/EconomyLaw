import { BOTH } from '@fina/core';
import { Segmented } from '@/components/ui';
import { usePartner } from './usePartner';

/** Modo pareja: ¿de quién es esta cuenta, tarjeta o inversión? Se oculta si no hay pareja. */
export function OwnerField({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (v: string | undefined) => void;
}) {
  const { partner, household } = usePartner();
  if (!partner) return null;
  // Con cada quien en su teléfono, las cuentas de tu pareja están en el suyo.
  const onePhone = !!household?.local && !household.perPhone;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">¿De quién es?</p>
      <Segmented
        label="¿De quién es la cuenta?"
        value={value === BOTH ? BOTH : value === partner.uid ? 'partner' : 'me'}
        onChange={(v) => onChange(v === 'me' ? undefined : v === BOTH ? BOTH : partner.uid)}
        options={[
          { value: 'me', label: 'Mía' },
          ...(onePhone || value === partner.uid
            ? [{ value: 'partner', label: `De ${partner.name}` }]
            : []),
          { value: BOTH, label: 'De los dos' },
        ]}
      />
    </div>
  );
}

/** " · de Sam" / " · de los dos" junto al nombre. */
export function OwnerLabel({ ownerUid }: { ownerUid: string | undefined }) {
  const { partner } = usePartner();
  if (!partner || !ownerUid) return null;
  if (ownerUid === BOTH) return <> · de los dos</>;
  return ownerUid === partner.uid ? <> · de {partner.name}</> : null;
}
