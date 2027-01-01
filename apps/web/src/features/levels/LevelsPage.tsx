import { useState } from 'react';
import { Link } from 'react-router';
import {
  BUDGET_METHOD_INFO,
  DIFFERENT_LEVEL,
  LEVEL_INFO,
  SPLIT_PRESETS,
  presetGroups,
  splitGroupsOf,
} from '@fina/core';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import { Badge, Button, Card, CardTitle, Money, PageHeader } from '@/components/ui';
import { LevelGuide } from './LevelGuide';
import { chooseLevel, useLevelChoice } from './useLevelChoice';
import { FeatureToggles } from './FeatureToggles';
import { SplitEditorSheet, SplitExample, useExampleIncome } from './SplitEditor';
import { useChooseBudgetMethod, useCurrentSplitChoice, useScrollToHash } from './useBudgetMethod';

/**
 * "¿Qué incluye cada nivel?": explica cada nivel con ejemplos, deja prender o
 * apagar funciones sueltas y explica cada forma de repartir el dinero con números.
 */
export default function LevelsPage() {
  useScrollToHash();
  const choiceNow = useLevelChoice();
  const different = choiceNow === 'different';
  const settings = useData((s) => s.settings);
  const income = useExampleIncome();
  const choice = useCurrentSplitChoice();
  const choose = useChooseBudgetMethod();
  const [editing, setEditing] = useState(false);
  const pct = (n: number) => Math.round((income * n) / 100);

  async function use(c: string, label: string) {
    await choose(c);
    toast(`Listo: ahora repartes con ${label}`, 'success');
  }

  const current = (c: string) => (choice === c ? <Badge tone="good">la que usas</Badge> : null);

  return (
    <div className="space-y-4">
      <PageHeader
        title="¿Qué incluye cada nivel?"
        subtitle="El nivel es solo el punto de partida: tú prendes o apagas lo que quieras."
        back
      />

      <Card>
        <LevelGuide
          current={different ? undefined : choiceNow}
          initial={different ? 'expert' : choiceNow}
          onUse={async (l) => {
            await chooseLevel(l);
            toast(`Listo: ahora estás en ${LEVEL_INFO[l].label}. No se borró nada.`, 'success');
          }}
        />
      </Card>

      <Card className="space-y-2">
        <CardTitle>Nivel {DIFFERENT_LEVEL.label}</CardTitle>
        <p className="text-sm font-medium text-ink">“{DIFFERENT_LEVEL.tagline}”</p>
        <p className="text-sm text-muted">{DIFFERENT_LEVEL.description}</p>
        {different ? (
          <Badge tone="good">tu nivel</Badge>
        ) : (
          <Button
            block
            variant="soft"
            onClick={async () => {
              await chooseLevel('different');
              toast('Listo: ahora estás en Diferente. No se borró nada.', 'success');
            }}
          >
            Usar {DIFFERENT_LEVEL.label}
          </Button>
        )}
      </Card>

      <Card id="funciones" className="scroll-mt-4 space-y-3">
        <CardTitle>Funciones a tu gusto</CardTitle>
        <p className="-mt-1 text-sm text-muted">
          ¿Eres Básico pero quieres metas de ahorro? ¿Experto pero no usas tandas? Prende o apaga
          cada cosa aquí.
        </p>
        <FeatureToggles />
      </Card>

      <section id="repartir" className="scroll-mt-4 space-y-3">
        <div className="px-1">
          <h2 className="text-lg font-bold text-ink">Formas de repartir tu dinero</h2>
          <p className="text-sm text-muted">
            No todos se guían por 50/30/20. Cada ejemplo usa{' '}
            <Money cents={income} className="font-semibold text-ink" /> al mes. Elige la que vaya
            contigo o arma la tuya.
          </p>
        </div>

        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-ink">{BUDGET_METHOD_INFO.category.label}</p>
            {current('category')}
          </div>
          <p className="text-sm text-muted">{BUDGET_METHOD_INFO.category.hint}</p>
          <p className="rounded-xl bg-surface-2 p-2.5 text-sm text-ink">
            Ejemplo: comida fuera <Money cents={pct(10)} />, salidas <Money cents={pct(8)} />,
            antojos <Money cents={pct(3)} />. Lo demás no lo vigilas. Si llevas el 80 % de un tope,
            te aviso.
          </p>
          {choice !== 'category' && (
            <Button
              size="sm"
              variant="soft"
              onClick={() => void use('category', 'topes por categoría')}
            >
              Usar esta
            </Button>
          )}
        </Card>

        {SPLIT_PRESETS.map((p) => (
          <Card key={p.id} className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-ink">
                {p.label} · {p.title}
              </p>
              {current(p.id)}
            </div>
            <p className="text-sm text-muted">{p.forWho}</p>
            <SplitExample groups={presetGroups(p.id)} incomeCents={income} />
            {choice !== p.id && (
              <Button size="sm" variant="soft" onClick={() => void use(p.id, p.label)}>
                Usar esta
              </Button>
            )}
          </Card>
        ))}

        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-ink">{BUDGET_METHOD_INFO.zero.label}</p>
            {current('zero')}
          </div>
          <p className="text-sm text-muted">{BUDGET_METHOD_INFO.zero.hint}</p>
          <p className="rounded-xl bg-surface-2 p-2.5 text-sm text-ink">
            Ejemplo: de <Money cents={income} /> le das <Money cents={pct(40)} /> a renta,{' '}
            <Money cents={pct(25)} /> al súper, <Money cents={pct(10)} /> a transporte,{' '}
            <Money cents={pct(15)} /> a ahorro y{' '}
            <Money cents={income - pct(40) - pct(25) - pct(10) - pct(15)} /> a salidas. Por asignar:{' '}
            <b>$0</b>. Lo que no utilices de salidas pasa al otro mes.
          </p>
          {choice !== 'zero' && (
            <Button size="sm" variant="soft" onClick={() => void use('zero', 'base cero')}>
              Usar esta
            </Button>
          )}
        </Card>

        <Card className="space-y-2 border-dashed">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-ink">La tuya</p>
            {current('custom')}
          </div>
          <p className="text-sm text-muted">
            Pon tus propios grupos (por ejemplo “Casa”, “Escuela de los niños”, “Negocio”,
            “Ahorro”), el porcentaje de cada uno y qué categorías van en cada grupo.
          </p>
          {choice === 'custom' && (
            <SplitExample groups={splitGroupsOf(settings.budgetSplit)} incomeCents={income} />
          )}
          <Button size="sm" onClick={() => setEditing(true)}>
            {choice === 'custom' ? 'Editar la mía' : 'Armar la mía'}
          </Button>
        </Card>

        <p className="px-1 text-sm text-muted">
          ¿Quieres entenderlo mejor? Mira la lección{' '}
          <Link to="/aprende/formas-de-repartir" className="font-semibold text-accent-700">
            Elige tu forma de repartir
          </Link>
          . Tu presupuesto lo ves en{' '}
          <Link to="/presupuesto" className="font-semibold text-accent-700">
            Presupuesto
          </Link>
          .
        </p>
      </section>

      <Card className="space-y-1.5 text-sm">
        <CardTitle>Cambiar de nivel</CardTitle>
        <p className="text-ink">
          Cambia cuando quieras aquí arriba o en Ajustes → Nivel. Nunca se borra nada:
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Si subes, aparecen más herramientas en Más.</li>
          <li>Si bajas, se esconden, pero tus datos siguen ahí y regresan al volver a subir.</li>
          <li>Lo que prendiste o apagaste a mano se respeta en cualquier nivel.</li>
        </ul>
      </Card>

      <SplitEditorSheet open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}
