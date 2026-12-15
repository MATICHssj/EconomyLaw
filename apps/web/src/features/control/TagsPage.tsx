import { useMemo } from 'react';
import { tagSummaries } from '@fina/core';
import { useCategoryMap, useToday } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { CatIcon } from '@/components/icons';
import { Button, Card, EmptyState, ListItem, Money, PageHeader, Tip } from '@/components/ui';

/** Gastos por persona o cosa: todo lo que anotas con #etiqueta. */
export default function TagsPage() {
  const txs = useDocs('transactions');
  const today = useToday();
  const catMap = useCategoryMap();
  const openCapture = useUI((s) => s.openCapture);
  const tags = useMemo(() => tagSummaries(txs, today), [txs, today]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Por persona o cosa"
        subtitle="Cuánto te cuesta tu coche, tu perro o tu mamá."
        back
      />
      {tags.length === 0 ? (
        <EmptyState
          emoji="i:tag"
          title="Agrega una etiqueta con #"
          text="Al anotar un gasto escribe, por ejemplo, “gasolina 500 #coche” o “croquetas 300 #firulais”. Aquí verás cuánto llevas de cada uno."
          action={<Button onClick={() => openCapture('gasolina 500 #coche')}>Probar</Button>}
        />
      ) : (
        <Card className="p-2">
          {tags.map((t) => (
            <ListItem
              key={t.tag}
              icon={<CatIcon category={catMap.get(t.topCategoryId ?? '')} />}
              title={`#${t.tag}`}
              subtitle={
                <>
                  Total <Money cents={Math.round(t.totalCents / 100) * 100} /> · {t.count}{' '}
                  {t.count === 1 ? 'gasto' : 'gastos'}
                </>
              }
              to={`/movimientos?q=${encodeURIComponent(`#${t.tag}`)}`}
              right={
                <div>
                  <Money cents={t.monthCents} className="block font-semibold text-ink" />
                  <span className="text-xs text-muted">este mes</span>
                </div>
              }
            />
          ))}
        </Card>
      )}
      <Tip emoji="i:tag">
        Puedes poner varias: “croquetas 300 #firulais #casa”. Para cambiarlas, abre el gasto y edita
        “Etiquetas”.
      </Tip>
    </div>
  );
}
