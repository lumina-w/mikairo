import type { HabitCardData } from '@/shared/ui/organisms/habit-card';
import type { HeatCell } from '@/shared/ui/organisms/heatmap';
import { heatLevel } from '@/shared/ui/organisms/heat-level';

/** Illustrative data for stories and tests only (the app starts empty). */
export const habitFixtures: Record<string, HabitCardData> = {
  check: {
    id: 'h1',
    title: 'Lectura',
    kind: 'check',
    category: { name: 'Aprendizaje', color: 'violet' },
    min: 1,
    goal: 1,
    value: 0,
    streak: 12,
  },
  quantity: {
    id: 'h2',
    title: 'Agua',
    kind: 'quantity',
    category: { name: 'Salud', color: 'blue' },
    unitLabel: 'L',
    min: 1.5,
    goal: 2,
    value: 1.2,
    streak: 14,
    quickAdds: [0.25, 0.5],
  },
  multi: {
    id: 'h3',
    title: 'Estiramientos',
    kind: 'multi',
    category: { name: 'Salud', color: 'green' },
    unitLabel: 'veces',
    min: 2,
    goal: 3,
    value: 1,
    streak: 3,
    segments: [
      { label: 'Mañana', done: true },
      { label: 'Tarde', done: false },
      { label: 'Noche', done: false },
    ],
  },
  negative: {
    id: 'h4',
    title: 'Dejar de fumar',
    kind: 'negative',
    category: { name: 'Salud', color: 'rose' },
    min: 1,
    goal: 1,
    value: 0,
    streak: 12,
    nextMilestone: 14,
    negativeWhat: 'fumar',
  },
  calendar: {
    id: 'h5',
    title: 'Socia invisible',
    kind: 'calendar',
    category: { name: 'Trabajo', color: 'orange' },
    unitLabel: 'h',
    min: 3,
    goal: 4,
    value: 1.5,
    streak: 8,
    calendarBlock: { label: 'Hoy 8:00–12:00', live: true },
  },
};

export function heatWeeks(count: number, seed = 7): (HeatCell | null)[][] {
  let x = seed;
  const random = () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
  return Array.from({ length: count }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const ratio = random();
      const scheduled = random() > 0.1;
      const pct = Math.round(ratio * 100);
      return {
        date: `w${w}d${d}`,
        level: scheduled ? heatLevel(ratio) : null,
        label: scheduled
          ? `Semana ${w + 1}, día ${d + 1}: ${pct} %`
          : `Semana ${w + 1}, día ${d + 1}: no programado`,
        tooltip: [`Semana ${w + 1}, día ${d + 1}`, `${pct} %`],
      };
    }),
  );
}
