import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ImageOff, X } from 'lucide-react';
import { formatLongDate, WARRANTY_OPTIONS, warrantyEndDate, type ISODate } from '@fina/core';
import { getLocalFile, LOCAL_PREFIX, saveLocalFile } from '@/lib/files';
import { toast } from '@/stores/ui';
import { Button, Chip, Input } from '@/components/ui';

/** Miniatura de una foto guardada en este dispositivo. */
export function LocalPhoto({
  refId,
  className,
  alt = 'Foto del ticket',
}: {
  refId: string;
  className?: string;
  alt?: string;
}) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let u: string | null = null;
    let alive = true;
    void getLocalFile(refId).then((blob) => {
      if (!alive) return;
      u = blob ? URL.createObjectURL(blob) : null;
      setUrl(u);
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [refId]);
  if (url === undefined)
    return <span className={`block animate-pulse bg-surface-2 ${className ?? ''}`} />;
  if (!url)
    return (
      <span
        className={`flex flex-col items-center justify-center gap-1 bg-surface-2 p-1 text-center text-[0.65rem] text-muted ${className ?? ''}`}
        title="Esta foto está en otro dispositivo"
      >
        <ImageOff className="h-4 w-4" aria-hidden />
        En otro teléfono
      </span>
    );
  return <img src={url} alt={alt} className={`object-cover ${className ?? ''}`} />;
}

/** Foto en grande, encima de todo. Se cierra tocándola. */
export function PhotoViewer({ refId, onClose }: { refId: string | null; onClose: () => void }) {
  if (!refId) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foto del ticket"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <LocalPhoto refId={refId} className="max-h-full max-w-full rounded-xl !object-contain" />
      <button
        type="button"
        aria-label="Cerrar foto"
        onClick={onClose}
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 rounded-full bg-white/15 p-2 text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>,
    document.body,
  );
}

/**
 * "Ticket y garantía" dentro de un gasto: foto del ticket (se queda en este
 * teléfono) y hasta cuándo dura la garantía.
 */
export function TicketFields({
  date,
  attachments,
  warrantyUntil,
  onChange,
}: {
  date: ISODate;
  attachments: string[];
  warrantyUntil?: ISODate;
  onChange: (patch: { attachments?: string[]; warrantyUntil?: ISODate | undefined }) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const photos = attachments.filter((a) => a.startsWith(LOCAL_PREFIX));
  const months = WARRANTY_OPTIONS.find(
    (o) => warrantyEndDate(date, o.months) === warrantyUntil,
  )?.months;

  async function add(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const ref = await saveLocalFile(file);
      onChange({ attachments: [...attachments, ref] });
    } catch {
      toast('No pude guardar la foto en este teléfono.', 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line p-3">
      <p className="text-sm font-medium text-ink">Ticket y garantía</p>
      <div className="flex flex-wrap gap-2">
        {photos.map((p) => (
          <div key={p} className="relative">
            <button
              type="button"
              onClick={() => setViewing(p)}
              aria-label="Ver foto del ticket"
              className="block overflow-hidden rounded-xl border border-line"
            >
              <LocalPhoto refId={p} className="h-16 w-16" />
            </button>
            <button
              type="button"
              aria-label="Quitar foto"
              onClick={() => onChange({ attachments: attachments.filter((a) => a !== p) })}
              className="absolute -top-1.5 -right-1.5 rounded-full border border-line bg-surface p-0.5 text-muted"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {photos.length < 5 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Camera className="h-4 w-4" aria-hidden />
            {photos.length ? 'Otra foto' : 'Foto del ticket'}
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label="Elegir foto del ticket"
          onChange={(e) => void add(e.target.files)}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm text-muted">¿Tiene garantía?</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={!warrantyUntil} onClick={() => onChange({ warrantyUntil: undefined })}>
            No
          </Chip>
          {WARRANTY_OPTIONS.map((o) => (
            <Chip
              key={o.months}
              active={months === o.months}
              onClick={() => onChange({ warrantyUntil: warrantyEndDate(date, o.months) })}
            >
              {o.label}
            </Chip>
          ))}
        </div>
        {warrantyUntil && (
          <div className="mt-2">
            <Input
              label="Vence el"
              type="date"
              value={warrantyUntil}
              onChange={(e) => e.target.value && onChange({ warrantyUntil: e.target.value })}
              hint={`Dura hasta el ${formatLongDate(warrantyUntil, true)}. Te avisamos en Inicio un mes antes.`}
            />
          </div>
        )}
      </div>
      <p className="text-xs text-muted">Las fotos se quedan solo en este teléfono.</p>
      <PhotoViewer refId={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
