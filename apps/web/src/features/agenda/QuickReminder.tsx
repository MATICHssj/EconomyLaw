import { useMemo, useState } from 'react';
import { CalendarPlus, Mic } from 'lucide-react';
import { addDays, formatLongDate, type ISODate } from '@fina/core';
import { parseReminders } from '@fina/parser';
import { currentSpace, parseContext } from '@/lib/actions';
import { saveReminders } from '@/lib/reminders';
import { useToday } from '@/lib/finance';
import { useSpeech } from '@/lib/speech';
import { Button, Chip, cx } from '@/components/ui';
import { ReminderPreview } from '@/features/capture/ReminderPreview';

const EXAMPLES = [
  'luz 500 el 15',
  'renta 7500 cada día 1',
  'dentista 800 el viernes',
  'predial en 5 días',
];

/** Escribe "luz 500 el 15" y queda en tu agenda. */
export function QuickReminder({ day }: { day: ISODate | null }) {
  const [text, setText] = useState('');
  /** Fecha elegida con un botón (solo si no la escribiste). */
  const [picked, setPicked] = useState<ISODate | null>(null);
  const today = useToday();
  const speech = useSpeech((t) => setText(t));
  const list = useMemo(
    () =>
      parseReminders(text, parseContext(), {
        always: true,
        defaultDate: picked ?? day ?? addDays(today, 1),
      }),
    [text, picked, day, today],
  );
  const undated = list.length > 0 && list.every((r) => !r.dated);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!list.length) return;
        void saveReminders(list, currentSpace());
        setText('');
        setPicked(null);
      }}
      className="space-y-2"
    >
      <div
        className={cx(
          'flex items-center gap-2 rounded-2xl border-2 bg-surface px-3 shadow-sm transition focus-within:border-accent-500',
          text ? 'border-accent-500' : 'border-line',
        )}
      >
        <CalendarPlus className="h-5 w-5 shrink-0 text-muted" aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="¿Qué hay que pagar y cuándo?"
          placeholder={day ? `Para el ${formatLongDate(day)}: luz 500` : 'Escribe: luz 500 el 15'}
          enterKeyHint="done"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-3.5 text-[1.05rem] text-ink outline-none placeholder:text-muted/60 focus-visible:outline-none"
        />
        {speech.supported && !text && (
          <button
            type="button"
            aria-label="Dictar por voz"
            onClick={speech.listening ? speech.stop : speech.start}
            className={cx(
              'rounded-full p-2 text-muted hover:bg-surface-2',
              speech.listening && 'animate-pulse text-rose-600',
            )}
          >
            <Mic className="h-5 w-5" />
          </button>
        )}
        {list.length > 0 && (
          <Button size="sm" type="submit">
            Agendar
          </Button>
        )}
      </div>
      {text ? (
        <div className="space-y-2" aria-live="polite">
          {list.map((r, i) => (
            <ReminderPreview key={i} reminder={r} />
          ))}
          {undated && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">¿Qué día?</span>
              {[
                { label: 'Mañana', date: addDays(today, 1) },
                { label: 'En una semana', date: addDays(today, 7) },
              ].map((o) => (
                <Chip
                  key={o.label}
                  active={list[0]!.date === o.date}
                  onClick={() => setPicked(o.date)}
                >
                  {o.label}
                </Chip>
              ))}
              <input
                type="date"
                aria-label="Elegir día"
                min={today}
                value={list[0]!.date}
                onChange={(e) => e.target.value && setPicked(e.target.value)}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {EXAMPLES.map((x) => (
            <Chip key={x} onClick={() => setText(x)}>
              {x}
            </Chip>
          ))}
        </div>
      )}
    </form>
  );
}
