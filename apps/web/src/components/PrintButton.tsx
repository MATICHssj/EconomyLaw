import { Printer } from 'lucide-react';
import { config } from '@/config';
import { isCapacitor } from '@/lib/pwa';
import { IconButton } from './ui';

/** Imprime la pantalla o la guarda en PDF con el diálogo del navegador (sin menús ni botones). */
export function PrintButton() {
  // En la app de Android y dentro del demo no hay diálogo de impresión.
  if (isCapacitor() || config.isDemoBuild) return null;
  return (
    <IconButton label="Imprimir o guardar en PDF" onClick={() => window.print()}>
      <Printer className="h-5 w-5" />
    </IconButton>
  );
}
