import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { newDraft } from '@/features/habits/habit-form/habit-draft';
import { LinkStep } from '@/features/habits/habit-form/habit-form-steps';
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
const deepWork = '5b4c3d2e-1f0a-4987-a654-32fedcba9876';
const taken: CalendarSeries = {
  ...focus,
  id: '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
  title: 'Team sync',
  recurrence: 'RRULE:FREQ=DAILY',
  next_instance: null,
  held_by: deepWork,
};
const clash: CalendarSeries = {
  ...focus,
  id: '8d2e3f4a-5b6c-4d7e-9f8a-0b1c2d3e4f5a',
  title: 'Gym class',
  held_by: null,
  overlaps_with: deepWork,
};

function renderStep() {
  return renderUi(
    <LinkStep
      draft={{ ...newDraft(water, 'cop'), linkType: 'calendar' }}
      update={() => undefined}
      show={() => false}
      calendarReason={undefined}
      goals={[]}
      series={[{ ...focus, held_by: null }, taken, clash]}
      seriesLoading={false}
      holders={new Map([[deepWork, 'Deep work']])}
      colors={new Map([['Work', '#3f51b5']])}
      timeZone="America/Bogota"
      linkError={undefined}
    />,
  );
}

describe('the series picker of the habit form (flow 12)', () => {
  it('describes each series by its recurrence and next meeting', async () => {
    renderStep();
    const free = await screen.findByRole('radio', { name: 'Focus block' });
    expect(free).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/Cada semana: lun, mié, vie/)).toBeInTheDocument();
    expect(screen.getByText(/^Próxima: /)).toBeInTheDocument();
  });

  it('leaves out a series at the time of another habit and says so (R14)', async () => {
    renderStep();
    await screen.findByRole('radio', { name: 'Focus block' });
    expect(screen.queryByRole('radio', { name: 'Gym class' })).toBeNull();
    expect(screen.getByText(/1 evento no aparece porque se cruza/)).toBeInTheDocument();
  });

  it('keeps a series another habit holds blocked and names that habit', async () => {
    renderStep();
    const held = await screen.findByRole('radio', { name: 'Team sync' });
    expect(held).toHaveAttribute('aria-disabled', 'true');
    expect(held).toHaveAccessibleDescription(/La usa el hábito Deep work/);
  });
});
