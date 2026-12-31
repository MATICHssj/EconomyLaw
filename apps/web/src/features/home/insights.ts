import { useMemo } from 'react';
import {
  addDays,
  autoChargeShortfalls,
  daysLeftInMonth,
  daysWithoutAntExpenses,
  formatLongDate,
  formatMoney,
  monthlyEquivalent,
  warrantyStatus,
} from '@fina/core';
import { useCardPots } from '@/lib/cardpots';
import { useChargeAlerts } from '@/lib/charges';
import type { useFinance } from '@/lib/finance';
import { useCategoryMap } from '@/lib/finance';
import { useData } from '@/stores/data';
import { useFeatures } from '@/lib/features';

export interface Insight {
  id: string;
  tone: 'good' | 'warn' | 'bad' | 'info';
  emoji: string;
  title: string;
  text?: string;
  to?: string;
}

/** Alertas y mensajes con personalidad para la pantalla de Inicio. */
export function useInsights(f: ReturnType<typeof useFinance>): Insight[] {
  const catMap = useCategoryMap();
  const on = useFeatures();
  const txs = useData((s) => s.data.transactions);
  const income = useData((s) => s.profile?.monthlyIncomeCents);
  const charges = useChargeAlerts();
  const pots = useCardPots();
  return useMemo(() => {
    const out: Insight[] = [];
    const daysLeft = daysLeftInMonth(f.today);

    // Cobros raros: subió de precio, cobro doble o cargo nuevo.
    if (on('chargeAlerts') && charges.length > 0) {
      const one = charges.length === 1 ? charges[0]! : null;
      out.push({
        id: 'charges',
        tone: charges.some((c) => c.kind !== 'price_up') ? 'bad' : 'warn',
        emoji: 'i:alert',
        title: one ? one.title : `${charges.length} cobros para revisar`,
        text: one
          ? one.text
          : 'Algo subió de precio, se cobró dos veces o es un cargo nuevo. Revísalos.',
        to: '/cobros',
      });
    }

    // Garantías que se vencen en los próximos 30 días.
    if (on('warranties')) {
      const soon = txs
        .filter((t) => t.warrantyUntil && warrantyStatus(t.warrantyUntil, f.today).soon)
        .sort((a, b) => a.warrantyUntil!.localeCompare(b.warrantyUntil!));
      if (soon.length > 0) {
        const t = soon[0]!;
        out.push({
          id: `warranty-${t.id}`,
          tone: 'info',
          emoji: 'i:receipt',
          title:
            soon.length === 1
              ? `Se vence la garantía de ${t.description}`
              : `Se vencen ${soon.length} garantías este mes`,
          text: `${soon.length === 1 ? 'Vence' : 'La primera vence'} el ${formatLongDate(t.warrantyUntil!)}. Si algo falla, hazla válida antes.`,
          to: '/garantias',
        });
      }
    }

    for (const st of f.statements) {
      if (st.remainingToPayCents > 0 && st.daysUntilDue >= 0 && st.daysUntilDue <= 5) {
        out.push({
          id: `card-${st.accountId}`,
          tone: st.daysUntilDue <= 1 ? 'bad' : 'warn',
          emoji: '💳',
          title:
            st.daysUntilDue === 0
              ? `Hoy vence el pago de tu tarjeta`
              : `Tu tarjeta vence en ${st.daysUntilDue} ${st.daysUntilDue === 1 ? 'día' : 'días'}`,
          text: `Paga ${formatMoney(st.remainingToPayCents)} para no generar intereses (mínimo ${formatMoney(st.minimumPaymentCents)}).`,
          to: `/cuentas/${st.accountId}`,
        });
      }
    }

    // Compras con tarjeta sin su dinero apartado (solo si elegiste dónde lo apartas).
    for (const s of pots.setAsides)
      if (s.gapCents > 0)
        out.push({
          id: `set-aside-${s.account.id}`,
          tone: 'warn',
          emoji: 'i:card',
          title: `Te falta apartar ${formatMoney(s.gapCents)} para tu tarjeta`,
          text: `En ${s.account.name} tienes ${formatMoney(s.haveCents)} de ${formatMoney(s.haveCents + s.gapCents)}.`,
          to: '/tarjetas/quien-debe',
        });

    // Cargos que se jalan solos (domiciliados): avisa si la cuenta no alcanza.
    for (const { item, balanceCents } of autoChargeShortfalls(f.upcoming, f.balances, 3)) {
      out.push({
        id: `auto-short-${item.id}`,
        tone: 'bad',
        emoji: 'i:alert',
        title: `${item.daysUntil === 0 ? 'Hoy' : item.daysUntil === 1 ? 'Mañana' : `En ${item.daysUntil} días`} se cobra solo ${item.title}`,
        text: `Son ${formatMoney(item.amountCents)} y en esa cuenta tienes ${formatMoney(Math.max(0, balanceCents))}. Deposita antes para que no te rebote (y no te cobren comisión).`,
        to: '/pagos',
      });
    }

    // Pagar con tarjeta y dejar el dinero ganando: solo si te alcanza para el pago.
    const w = f.work;
    if (w.status === 'move' && w.nextDue && w.nextDue.date <= addDays(f.today, 7))
      out.push({
        id: 'work-move',
        tone: 'warn',
        emoji: 'i:transfer',
        title: `Pasa ${formatMoney(w.moveCents)} de tu ahorro para tu tarjeta`,
        text: `Tu pago es de ${formatMoney(w.nextDue.amountCents)} y en tus cuentas disponibles tienes ${formatMoney(Math.max(0, w.liquidCents))}. Muévelo antes del día de pago para no generar intereses.`,
        to: '/tarjetas',
      });
    if (w.status === 'short')
      out.push({
        id: 'work-short',
        tone: 'bad',
        emoji: 'i:alert',
        title: 'Debes más en tarjetas de lo que tienes',
        text: `Debes ${formatMoney(w.cardOwedCents)} y entre tus cuentas y ahorro tienes ${formatMoney(Math.max(0, w.liquidCents + w.savedCents))}. Evita compras nuevas a crédito y paga primero la de tasa más alta.`,
        to: '/tarjetas',
      });

    if (on('budgets')) {
      for (const l of f.budgetLines) {
        const c = catMap.get(l.categoryId);
        if (!c) continue;
        if (l.status === 'over') {
          out.push({
            id: `over-${l.categoryId}`,
            tone: 'bad',
            emoji: c.emoji,
            title: `Te pasaste en ${c.name}`,
            text: `Llevas ${formatMoney(l.spentCents)} de ${formatMoney(l.assignedCents + l.carriedCents)}.`,
            to: '/presupuesto',
          });
        } else if (l.status === 'warn') {
          out.push({
            id: `warn-${l.categoryId}`,
            tone: 'warn',
            emoji: c.emoji,
            title: `Te quedan ${formatMoney(l.availableCents)} en ${c.name} para ${daysLeft} días`,
            text: `Ya usaste el ${l.pct} % de tu presupuesto.`,
            to: '/presupuesto',
          });
        }
      }
    }

    if (f.reviewCount > 0) {
      out.push({
        id: 'review',
        tone: 'info',
        emoji: '❓',
        title: `${f.reviewCount} ${f.reviewCount === 1 ? 'movimiento' : 'movimientos'} por revisar`,
        text: 'No supe en qué categoría van. Ayúdame una vez y aprendo.',
        to: '/completar',
      });
    }

    if (on('subscriptions') && f.subscriptions.length > 0) {
      const total = f.subscriptions.reduce(
        (s, x) => s + monthlyEquivalent(x.amountCents, x.frequency),
        0,
      );
      out.push({
        id: 'subs',
        tone: 'info',
        emoji: '📺',
        title: `Detecté ${f.subscriptions.length} ${f.subscriptions.length === 1 ? 'cargo que se repite' : 'cargos que se repiten'}`,
        text: `≈ ${formatMoney(total)} al mes. ¿Los sigues usando?`,
        to: '/recurrentes',
      });
    }

    const streak = daysWithoutAntExpenses(txs, f.today);
    if (txs.length > 10 && streak >= 3) {
      out.push({
        id: 'streak',
        tone: 'good',
        emoji: '🎉',
        title: `¡Vas muy bien! Llevas ${streak} días sin gastos hormiga`,
        to: '/aprende/hormiga',
      });
    }

    // Solo alertamos si ya no esperas más ingresos este mes (o si rebasas tu ingreso mensual declarado).
    const monthlyIncome = Math.max(f.monthSummary.incomeCents, income ?? 0);
    const noMorePaydays = !f.nextPayday || f.nextPayday.slice(0, 7) !== f.month;
    if (
      monthlyIncome > 0 &&
      f.monthSummary.spentCents > monthlyIncome &&
      (noMorePaydays || (income ?? 0) > 0)
    ) {
      out.push({
        id: 'over-income',
        tone: 'bad',
        emoji: '🚨',
        title: 'Este mes utilizas más de lo que te entra',
        text: `Vas ${formatMoney(f.monthSummary.spentCents - monthlyIncome)} arriba. Revisa tus categorías más altas.`,
        to: '/reportes',
      });
    }

    const order = { bad: 0, warn: 1, info: 2, good: 3 };
    return out.sort((a, b) => order[a.tone] - order[b.tone]);
  }, [f, catMap, on, txs, income, charges, pots]);
}
