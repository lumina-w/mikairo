import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { HabitMeasureInfo } from '@/features/today/habit-measure-info';
import { levelsOf, periodRule } from '@/features/today/habit-measure-rules';
import type { Today } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { i18n } from '@/shared/i18n/i18n';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();
const t = i18n.getFixedT('es');
const rule = {
  currency: null,
  kind: 'positive' as const,
  minimum: 10,
  target: 20,
  unit: 'pages' as const,
};
const levels = (patch: Partial<Parameters<typeof levelsOf>[0]>) =>
  levelsOf({ ...rule, ...patch }, t, 'es').map(({ when, result }) => `${when}: ${result}`);

describe('what each amount of a day means (R3, R4)', () => {
  it('reads a habit to build from its target down', () => {
    expect(levels({})).toEqual([
      '20 págs. o más: Objetivo cumplido',
      'Desde 10 págs., sin llegar a 20 págs.: Mínimo cumplido',
      'Menos de 10 págs.: No cumplido',
    ]);
    expect(levels({ minimum: 20 })).toHaveLength(2);
  });

  it('reads a habit to quit from its ideal up to its limit', () => {
    expect(levels({ kind: 'negative', minimum: 2, target: 0 })).toEqual([
      'Nada en el día: Objetivo cumplido',
      expect.stringMatching(/^Más de 0 .* y hasta 2 .*: Cumplido, dentro del máximo$/),
      expect.stringMatching(/^Más de 2 .*: No cumplido$/),
    ]);
    expect(levels({ kind: 'negative', minimum: 0, target: 0 })).toHaveLength(2);
  });

  it('asks a yes or no habit in its own words', () => {
    expect(levels({ unit: 'yes_no' })[0]).toBe('Sí lo hiciste: Objetivo cumplido');
    expect(levels({ unit: 'yes_no', kind: 'negative' })[1]).toBe('Recaíste: No cumplido');
  });
});

describe('how a period longer than a day is met', () => {
  const period = (patch: Partial<Parameters<typeof periodRule>[0]>) =>
    periodRule({ frequency: 'weekly', kind: 'positive', times_per_period: null, ...patch }, t);

  it('counts the days of the person, or the share of the due ones', () => {
    expect(period({ frequency: 'daily' })).toBeUndefined();
    expect(period({ times_per_period: 3 })).toBe(
      'La semana se cumple con 3 días que lleguen al mínimo.',
    );
    expect(period({ times_per_period: 1, kind: 'negative' })).toBe(
      'La semana se cumple con 1 día dentro del máximo.',
    );
    expect(period({})).toBe('El periodo se cumple si cumples todos los días que tocan.');
    expect(period({ frequency: 'monthly' })).toMatch(/90/);
  });
});

describe('the explanation of a habit', () => {
  beforeEach(async () => {
    await wipeLocalData();
    mockSession.signedIn = true;
  });

  it('lists its levels and how often it is due', async () => {
    renderUi(<HabitMeasureInfo item={example<Today>('getToday').habits[0]!} />);
    const region = await screen.findByRole('region', { name: 'Cómo se mide el día' });
    expect(within(region).getAllByRole('listitem').length).toBeGreaterThan(1);
    expect(screen.getByText(/sin registro/)).toBeInTheDocument();
  });
});
