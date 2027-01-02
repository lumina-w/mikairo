import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { newDraft } from '@/features/habits/habit-form/habit-draft';
import { FrequencyStep } from '@/features/habits/habit-form/habit-form-steps';
import type { CalendarSeries } from '@/features/integrations/use-calendar';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { renderUi } from '@/test/render';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Subcategory = components['schemas']['Subcategory'];

const [health] = example<LifeAreaTree[]>('getLifeAreaTree');
const water = health?.categories[0]?.subcategories[0] as Subcategory;
const [focus] = example<{ results: CalendarSeries[] }>('listCalendarSeries').results as [
  CalendarSeries,
];

const renderStep = (linkType: 'free' | 'calendar', series?: CalendarSeries) =>
  renderUi(
    <FrequencyStep
      draft={{ ...newDraft(water, 'cop'), linkType }}
      update={() => undefined}
      show={() => false}
      weekStart={1}
      today="2026-11-09"
      series={series}
    />,
  );

describe('the days of a calendar habit in the form (R14)', () => {
  it('shows the weekdays and next dates of its series instead of asking a frequency', async () => {
    renderStep('calendar', focus);
    expect(await screen.findByText('lun, mié, vie')).toBeInTheDocument();
    expect(screen.getByText(/11 nov.*13 nov.*16 nov/)).toBeInTheDocument();
    expect(screen.queryByText('Semanal')).toBeNull();
  });

  it('says so when the series has no events ahead', async () => {
    renderStep('calendar', { ...focus, weekdays: [], next_days: [] });
    expect(await screen.findByText(/La serie no tiene eventos próximos/)).toBeInTheDocument();
  });

  it('still asks the frequency of a free habit', async () => {
    renderStep('free');
    expect(await screen.findByText('Semanal')).toBeInTheDocument();
    expect(screen.queryByText('Próximas fechas')).toBeNull();
  });
});
