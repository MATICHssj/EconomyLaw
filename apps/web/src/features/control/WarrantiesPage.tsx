import { useMemo, useState } from 'react';
import { formatShortDate, warrantyStatus, type ISODate } from '@fina/core';
import { useToday } from '@/lib/finance';
import { LOCAL_PREFIX } from '@/lib/files';
import { useDocs } from '@/stores/data';
import { useUI } from '@/stores/ui';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge, Card, CardTitle, EmptyState, Money, PageHeader, Tip } from '@/components/ui';
import { LocalPhoto, PhotoViewer } from './TicketFields';

/** "25 dic" o "25 nov 2027" si es de otro año. */
const shortDate = (d: ISODate, today: ISODate) =>
  d.slice(0, 4) === today.slice(0, 4)
    ? formatShortDate(d)
    : `${formatShortDate(d)} ${d.slice(0, 4)}`;

/** Un renglón: la foto (se abre en grande) y el resto abre el gasto. */
function Row({
  attachments,
  title,
  subtitle,
  right,
  onOpen,
  onPhoto,
}: {
  attachments: string[];
  title: string;
  subtitle: string;
  right?: ReactNode;
  onOpen: () => void;
  onPhoto: (ref: string) => void;
}) {
  const photo = attachments.find((a) => a.startsWith(LOCAL_PREFIX));
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-2">
      {photo && (
        <button
          type="button"
          aria-label="Ver foto del ticket"
          onClick={() => onPhoto(photo)}
          className="block shrink-0 overflow-hidden rounded-xl border border-line"
        >
          <LocalPhoto refId={photo} className="h-10 w-10" />
        </button>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left transition hover:bg-surface-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{title}</span>
          <span className="block truncate text-sm text-muted">{subtitle}</span>
        </span>
        {right ? (
          <span className="shrink-0 text-right">{right}</span>
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        )}
      </button>
    </div>
  );
}

/** Tus garantías y tickets: qué compraste, hasta cuándo dura y la foto del ticket. */
export default function WarrantiesPage() {
  const txs = useDocs('transactions');
  const today = useToday();
  const editTx = useUI((s) => s.editTx);
  const [viewing, setViewing] = useState<string | null>(null);

  const { active, expired, tickets } = useMemo(() => {
    const withWarranty = txs
      .filter((t) => t.warrantyUntil)
      .map((t) => ({ t, s: warrantyStatus(t.warrantyUntil!, today) }))
      .sort((a, b) => a.t.warrantyUntil!.localeCompare(b.t.warrantyUntil!));
    return {
      active: withWarranty.filter((x) => !x.s.expired),
      expired: withWarranty
        .filter((x) => x.s.expired)
        .reverse()
        .slice(0, 20),
      tickets: txs
        .filter((t) => !t.warrantyUntil && t.attachments.some((a) => a.startsWith(LOCAL_PREFIX)))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 30),
    };
  }, [txs, today]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Garantías y tickets"
        subtitle="Guarda la foto del ticket y te aviso antes de que se venza la garantía."
        back
      />

      {active.length === 0 && tickets.length === 0 && (
        <EmptyState
          emoji="i:receipt"
          title="Aún no guardas garantías"
          text="Abre un gasto (por ejemplo, una licuadora o un celular), toca “Foto del ticket” y elige cuánto dura la garantía."
        />
      )}

      {active.length > 0 && (
        <Card className="p-2">
          <CardTitle className="px-2 pt-2">Con garantía</CardTitle>
          {active.map(({ t, s }) => (
            <Row
              key={t.id}
              attachments={t.attachments}
              onPhoto={setViewing}
              title={t.description}
              subtitle={`Vence: ${shortDate(t.warrantyUntil!, today)}`}
              onOpen={() => editTx(t.id)}
              right={
                <span className="block space-y-0.5">
                  <Money cents={t.amountMxnCents} className="block text-sm text-ink" />
                  {s.soon ? (
                    <Badge tone="warn">
                      {s.daysLeft === 0 ? 'Vence hoy' : `Quedan ${s.daysLeft} días`}
                    </Badge>
                  ) : (
                    <Badge tone="good">Vigente</Badge>
                  )}
                </span>
              }
            />
          ))}
        </Card>
      )}

      {tickets.length > 0 && (
        <Card className="p-2">
          <CardTitle className="px-2 pt-2">Tickets guardados</CardTitle>
          {tickets.map((t) => (
            <Row
              key={t.id}
              attachments={t.attachments}
              onPhoto={setViewing}
              title={t.description}
              subtitle={shortDate(t.date, today)}
              onOpen={() => editTx(t.id)}
              right={<Money cents={t.amountMxnCents} className="text-sm text-ink" />}
            />
          ))}
        </Card>
      )}

      {expired.length > 0 && (
        <details className="rounded-2xl border border-line bg-surface p-3">
          <summary className="cursor-pointer text-sm font-medium text-muted">
            Garantías vencidas ({expired.length})
          </summary>
          <div className="mt-2">
            {expired.map(({ t }) => (
              <Row
                key={t.id}
                attachments={t.attachments}
                onPhoto={setViewing}
                title={t.description}
                subtitle={`Venció: ${shortDate(t.warrantyUntil!, today)}`}
                onOpen={() => editTx(t.id)}
              />
            ))}
          </div>
        </details>
      )}

      <Tip emoji="i:receipt">
        Las fotos se quedan solo en este teléfono (no se suben a la nube). Si cambias de teléfono,
        guarda también la factura en tu correo.
      </Tip>
      <PhotoViewer refId={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
