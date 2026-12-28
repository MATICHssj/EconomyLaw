import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { FileSpreadsheet, Plus } from 'lucide-react';
import {
  findTables,
  newId,
  TRACKER_MODE_INFO,
  TRACKER_TEMPLATES,
  trackerFromTemplate,
  type FoundTable,
  type TrackerTemplate,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import {
  Badge,
  Button,
  Card,
  Input,
  MoneyInput,
  PageHeader,
  Sheet,
  Tip,
  cx,
} from '@/components/ui';
import { importTables, saveSheet, useSheets } from '@/lib/sheets';
import { readSheets } from '@/lib/spreadsheet';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import { PeopleField } from './SheetForm';
import { SheetRow } from './SheetSummary';

/** Mis hojas: tus tablas a la medida, con las cuentas ya hechas. */
export default function SheetsPage() {
  const sheets = [...useSheets()].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt),
  );
  const nav = useNavigate();
  const [picked, setPicked] = useState<TrackerTemplate | null>(null);
  const [found, setFound] = useState<FoundTable[] | null>(null);
  const [reading, setReading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function read(f: File | undefined) {
    if (!f) return;
    setReading(true);
    try {
      const tables = findTables(await readSheets(f));
      if (tables.length) setFound(tables);
      else toast('No encontré tablas con títulos en ese archivo.', 'error');
    } catch {
      toast('No pude leer ese archivo. Guárdalo como .xlsx y prueba otra vez.', 'error');
    } finally {
      setReading(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mis hojas"
        subtitle="Tus tablas como en Excel, pero las cuentas se hacen solas."
        back
      />
      {sheets.length > 0 && (
        <Card className="!p-2">
          {sheets.map((t) => (
            <SheetRow key={t.id} sheet={t} />
          ))}
        </Card>
      )}
      <section>
        <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
          Hacer una hoja nueva
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {TRACKER_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPicked(t)}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-accent-300"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
                <EmojiIcon emoji={t.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{t.name}</span>
                <span className="block text-sm text-muted">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <Card className="space-y-2">
        <p className="font-semibold text-ink">¿Ya la tienes en Excel?</p>
        <p className="text-sm text-muted">
          Elige tu archivo y trae solo las tablas que quieras. Se lee en tu teléfono; no se manda a
          ningún lado.
        </p>
        <input
          ref={file}
          type="file"
          accept=".xlsx"
          className="sr-only"
          aria-label="Archivo de Excel"
          tabIndex={-1}
          onChange={(e) => void read(e.target.files?.[0])}
        />
        <Button variant="soft" disabled={reading} onClick={() => file.current?.click()}>
          <FileSpreadsheet className="h-4 w-4" /> {reading ? 'Leyendo…' : 'Traer de mi Excel'}
        </Button>
      </Card>
      <Tip emoji="i:shield">
        No guardes aquí contraseñas ni NIP. Si tu Excel trae una columna así, Fina no la importa.
      </Tip>
      {picked && (
        <NewSheet
          tpl={picked}
          onClose={() => setPicked(null)}
          onDone={(id) => {
            setPicked(null);
            nav(`/hojas/${id}`);
          }}
        />
      )}
      {found && <PickTables tables={found} onClose={() => setFound(null)} />}
    </div>
  );
}

function NewSheet({
  tpl,
  onClose,
  onDone,
}: {
  tpl: TrackerTemplate;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const me = (useData((s) => s.profile?.name) || 'Yo').split(' ')[0]!;
  const [name, setName] = useState('');
  const [goal, setGoal] = useState(0);
  const [people, setPeople] = useState<string[]>([me]);
  return (
    <Sheet
      open
      onClose={onClose}
      title={tpl.name}
      footer={
        <Button
          block
          onClick={() => {
            const id = newId();
            void saveSheet(
              trackerFromTemplate(tpl, {
                id,
                now: new Date().toISOString(),
                rowId: newId,
                name,
                goalCents: goal,
                people: tpl.asksPeople ? people : [],
              }),
            ).then(() => onDone(id));
          }}
        >
          <Plus className="h-4 w-4" /> Crear hoja
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">{tpl.hint}</p>
        <Input
          label="¿Cómo se va a llamar?"
          placeholder={tpl.name}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        {tpl.asksGoal && <MoneyInput label={tpl.asksGoal} value={goal} onChange={setGoal} />}
        {tpl.asksPeople && <PeopleField value={people} onChange={setPeople} />}
        <p className="text-sm text-muted">
          Calcula: <b className="text-ink">{TRACKER_MODE_INFO[tpl.mode].label.toLowerCase()}</b>.
          Columnas: {tpl.columns.map((c) => c.name).join(', ')}. Todo se puede cambiar después.
        </p>
      </div>
    </Sheet>
  );
}

function PickTables({ tables, onClose }: { tables: FoundTable[]; onClose: () => void }) {
  const [on, setOn] = useState<Set<string>>(new Set());
  const dropped = [...new Set(tables.flatMap((t) => t.dropped))];
  const toggle = (id: string) => {
    const next = new Set(on);
    if (!next.delete(id)) next.add(id);
    setOn(next);
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={tables.length === 1 ? 'Encontré 1 tabla' : `Encontré ${tables.length} tablas`}
      footer={
        <Button
          block
          disabled={!on.size}
          onClick={() => {
            void importTables(tables.filter((t) => on.has(t.id)));
            onClose();
          }}
        >
          {on.size ? `Traer ${on.size}` : 'Elige las que quieras'}
        </Button>
      }
    >
      <div className="space-y-2">
        {dropped.length > 0 && (
          <Tip emoji="i:shield">
            Por seguridad no se traen estas columnas: {dropped.slice(0, 5).join(', ')}.
          </Tip>
        )}
        {tables.map((t) => (
          <button
            key={t.id}
            type="button"
            role="checkbox"
            aria-checked={on.has(t.id)}
            onClick={() => toggle(t.id)}
            className={cx(
              'block w-full rounded-xl border p-3 text-left transition',
              on.has(t.id) ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40' : 'border-line',
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate font-semibold text-ink">{t.title}</span>
              <Badge>
                {t.rows.length} {t.rows.length === 1 ? 'renglón' : 'renglones'}
              </Badge>
            </span>
            <span className="block text-sm text-muted">
              Hoja “{t.sheet}” · {t.columns.map((c) => c.name).join(', ')}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
