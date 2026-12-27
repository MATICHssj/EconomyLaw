import { Link } from 'react-router';
import { Select } from '@/components/ui';
import { useData } from '@/stores/data';

/** En una compra con tarjeta: ¿a quién o a qué le toca? */
export function PotSelect({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (v: string | undefined) => void;
}) {
  const pots = useData((s) => s.data.cardPots);
  const list = pots.filter((p) => !p.archived || p.id === value);
  if (!list.length) return null;
  return (
    <Select
      label="¿Quién lo debe?"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      options={[
        { value: '', label: 'Yo (sin repartir)' },
        ...list.map((p) => ({ value: p.id, label: p.name })),
      ]}
    />
  );
}

/** Enlace corto a la pantalla de reparto. */
export function PotsLink({ children }: { children: string }) {
  return (
    <Link to="/tarjetas/quien-debe" className="text-sm font-semibold text-accent-700">
      {children}
    </Link>
  );
}
