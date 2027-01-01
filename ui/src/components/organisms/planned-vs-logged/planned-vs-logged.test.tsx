import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  PlannedVsLogged,
  type PlannedVsLoggedProps,
} from '@/components/organisms/planned-vs-logged';

const base: PlannedVsLoggedProps = {
  label: 'Focused against scheduled time',
  locale: 'en-US',
  nameHeader: 'Habit',
  focusedLabel: 'Focused',
  scheduledLabel: 'Scheduled',
  valueText: (focused, scheduled) => `${focused} of ${scheduled}`,
  items: [
    { id: 'work', label: 'Deep work', focusedMinutes: 1020, scheduledMinutes: 1200, color: 'blue' },
    { id: 'gym', label: 'Gym', focusedMinutes: 45, scheduledMinutes: 30 },
  ],
};

const rowOf = (name: string) => screen.getByText(name, { selector: 'li span' }).closest('li')!;

describe('PlannedVsLogged', () => {
  it('names a data table with the same data and hides the drawing (WCAG 1.1.1, 1.3.1)', () => {
    const { container } = render(<PlannedVsLogged {...base} />);
    const table = screen.getByRole('table', { name: 'Focused against scheduled time' });
    expect(table.parentElement).toHaveClass('sr-only');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Habit', 'Scheduled', 'Focused']);
    const work = within(table).getByRole('rowheader', { name: 'Deep work' }).closest('tr')!;
    expect(
      within(work)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['20 hr', '17 hr']);
    expect(container.firstElementChild?.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('says both times beside the name with valueText', () => {
    render(<PlannedVsLogged {...base} />);
    expect(within(rowOf('Deep work')).getByText('17 hr of 20 hr')).toBeInTheDocument();
    expect(within(rowOf('Gym')).getByText('45 min of 30 min')).toBeInTheDocument();
  });

  it('draws the focused fill and the scheduled mark on one scale per row', () => {
    render(<PlannedVsLogged {...base} />);
    const work = rowOf('Deep work');
    expect(work.querySelector('[data-part="mark"]')).toHaveStyle({ left: '100%' });
    expect(work.querySelector('[data-part="fill"]')).toHaveStyle({ width: '85%' });
    expect(work.querySelector('[data-part="fill"]')).toHaveClass('bg-action');
    const gym = rowOf('Gym');
    expect(gym.querySelector('[data-part="fill"]')).toHaveStyle({ width: '100%' });
    expect(
      Number.parseFloat((gym.querySelector('[data-part="mark"]') as HTMLElement).style.left),
    ).toBeCloseTo(66.67, 1);
  });

  it('leaves the mark out when nothing was scheduled and reads bad values as zero', () => {
    render(
      <PlannedVsLogged
        {...base}
        items={[{ id: 'a', label: 'Walk', focusedMinutes: Number.NaN, scheduledMinutes: -5 }]}
      />,
    );
    const walk = rowOf('Walk');
    expect(walk.querySelector('[data-part="mark"]')).not.toBeInTheDocument();
    expect(walk.querySelector('[data-part="fill"]')).toHaveStyle({ width: '0%' });
    expect(within(walk).getByText('0 min of 0 min')).toBeInTheDocument();
  });

  it('names the fill and the mark in the legend', () => {
    const { container } = render(<PlannedVsLogged {...base} />);
    expect(container.querySelector('[data-part="legend"]')).toHaveTextContent('FocusedScheduled');
  });

  it('draws the category dot', () => {
    render(<PlannedVsLogged {...base} />);
    expect(rowOf('Deep work').querySelector('.bg-category-blue')).toBeInTheDocument();
    expect(rowOf('Gym').querySelector('[class*="bg-category-"]')).not.toBeInTheDocument();
  });

  it('formats in the locale or with formatMinutes', () => {
    const { rerender } = render(<PlannedVsLogged {...base} locale="es-CO" />);
    expect(within(rowOf('Deep work')).getByText(/^17\sh of 20\sh$/)).toBeInTheDocument();
    rerender(
      <PlannedVsLogged {...base} formatMinutes={(minutes) => `${Math.round(minutes)} minutes`} />,
    );
    expect(within(rowOf('Gym')).getByText('45 minutes of 30 minutes')).toBeInTheDocument();
  });

  it('renders nothing with no items', () => {
    const { container } = render(<PlannedVsLogged {...base} items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('tells the two times apart by shape and says both times in words, not by colour alone (WCAG 1.4.1)', () => {
    render(<PlannedVsLogged {...base} />);
    const work = rowOf('Deep work');
    expect(work.querySelector('[data-part="mark"]')).toHaveClass(
      'h-(--mk-size-progress-marker-height)',
    );
    expect(work.querySelectorAll('[data-part="fill"]')).toHaveLength(1);
    expect(within(work).getByText('17 hr of 20 hr')).toBeVisible();
  });
});
