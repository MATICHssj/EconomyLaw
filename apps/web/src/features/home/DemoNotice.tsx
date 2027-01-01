import { Eraser } from 'lucide-react';
import { isDemoDoc } from '@fina/core';
import { clearDemoData } from '@/lib/actions';
import { useData } from '@/stores/data';
import { Button, Card } from '@/components/ui';

/** Que nadie confunda los datos de ejemplo con los suyos: se dice y se quitan con un toque. */
export function DemoNotice() {
  const demo = useData((s) => s.data.transactions.some((t) => isDemoDoc(t)));
  if (!demo) return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-2 py-3">
      <p className="text-sm text-muted">
        <b className="text-ink">Estás viendo datos de ejemplo.</b> Son inventados.
      </p>
      <Button size="sm" variant="secondary" onClick={() => void clearDemoData()}>
        <Eraser className="h-4 w-4" /> Quitarlos y dejar lo mío
      </Button>
    </Card>
  );
}
