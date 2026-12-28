import { useState } from 'react';
import { useData, type SpaceFilter } from '@/stores/data';
import { Segmented } from '@/components/ui';

/** Solo aparece en modo pareja/familia: ver todo, solo lo mío o solo lo del hogar. */
export function SpaceSwitcher({ className }: { className?: string }) {
  const household = useData((s) => s.household);
  const value = useData((s) => s.spaceFilter);
  const set = useData((s) => s.setSpaceFilter);
  if (!household) return null;
  return (
    <Segmented<SpaceFilter>
      className={className}
      label="Qué ver"
      value={value}
      onChange={set}
      options={[
        { value: 'all', label: 'Todo' },
        { value: 'personal', label: 'Mío' },
        { value: 'household', label: household.name },
      ]}
    />
  );
}

export type HomePanel = 'personal' | 'couple';
const PANEL_KEY = 'fina:home-panel';

/** Qué panel de Inicio ves. Se recuerda en este teléfono. */
export function useHomePanel(): [HomePanel, (p: HomePanel) => void] {
  const [panel, setPanel] = useState<HomePanel>(() => {
    try {
      return localStorage.getItem(PANEL_KEY) === 'couple' ? 'couple' : 'personal';
    } catch {
      return 'personal';
    }
  });
  return [
    panel,
    (p) => {
      setPanel(p);
      try {
        localStorage.setItem(PANEL_KEY, p);
      } catch {
        /* sin almacenamiento */
      }
    },
  ];
}

export function PanelSwitch({
  value,
  onChange,
}: {
  value: HomePanel;
  onChange: (p: HomePanel) => void;
}) {
  return (
    <Segmented<HomePanel>
      label="Panel"
      value={value}
      onChange={onChange}
      options={[
        { value: 'personal', label: 'Personal' },
        { value: 'couple', label: 'Pareja' },
      ]}
    />
  );
}
