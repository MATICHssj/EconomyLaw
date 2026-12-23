import { hourlyIncome, workTime } from '@fina/core';
import { useData } from '@/stores/data';
import { useMonthlyIncome } from '@/lib/saving';

/** "Te cuesta 6 horas de trabajo": según lo que ganas y las horas que trabajas. */
export function useWorkTime() {
  const income = useMonthlyIncome();
  const hours = useData((s) => s.settings.saving?.workHoursPerWeek ?? 48);
  const hourly = hourlyIncome(income, hours);
  return {
    income,
    hours,
    hourly,
    label: (priceCents: number) => workTime(priceCents, hourly, hours)?.label ?? null,
  };
}
