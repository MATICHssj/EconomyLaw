import { useMemo } from 'react';
import { Link } from 'react-router';
import { Coins, Hourglass } from 'lucide-react';
import { roundUpStatus, todayISO, wishSummary } from '@fina/core';
import { hasSaveTarget, moveRoundUp } from '@/lib/saving';
import { useData, useDocs } from '@/stores/data';
import { Button, Card, Money } from '@/components/ui';
import { decideWish } from './wishActions';
import { useWorkTime } from './useWork';

/** Inicio: "Ya pasaron 3 días: ¿todavía quieres los tenis?" */
export function WishReadyCard() {
  const wishes = useDocs('wishes');
  const work = useWorkTime();
  const today = todayISO();
  const ready = useMemo(() => wishSummary(wishes, today).ready, [wishes, today]);
  const wish = ready[0];
  if (!wish) return null;
  const hours = work.label(wish.priceCents);
  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
          <Hourglass className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">¿Todavía quieres {wish.name}?</p>
          <p className="text-sm text-muted">
            Ya esperaste. Cuesta <Money cents={wish.priceCents} className="font-semibold text-ink" />
            {hours && <> ({hours})</>}.
            {ready.length > 1 && (
              <>
                {' '}
                <Link to="/deseos" className="font-semibold text-accent-700">
                  Y {ready.length - 1} más
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void decideWish(wish, 'bought')}>
          Sí, lo compro
        </Button>
        <Button size="sm" variant="soft" onClick={() => void decideWish(wish, 'skipped')}>
          Ya no lo quiero
        </Button>
      </div>
    </Card>
  );
}

/** Inicio: lo que llevas en la alcancía de redondeo (desde $20). */
export function RoundUpCard() {
  const cfg = useData((s) => s.settings.saving?.roundUp);
  const txs = useData((s) => s.data.transactions);
  const st = useMemo(() => (cfg?.enabled ? roundUpStatus(txs, cfg) : null), [txs, cfg]);
  if (!cfg?.enabled || !st || st.pendingCents < 2000 || !hasSaveTarget(cfg)) return null;
  return (
    <Card className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        <Coins className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">Tu alcancía de redondeo</p>
        <p className="text-lg font-bold text-ink">
          <Money cents={st.pendingCents} />
        </p>
      </div>
      <Button size="sm" variant="soft" onClick={() => void moveRoundUp()}>
        Apartar
      </Button>
    </Card>
  );
}
