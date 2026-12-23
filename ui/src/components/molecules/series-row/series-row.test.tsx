import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SeriesRow } from '@/components/molecules/series-row';

const inGroup = (children: ReactNode, onValueChange = vi.fn()) =>
  render(
    <RadioGroup.Root aria-label="Calendar series" onValueChange={onValueChange}>
      {children}
    </RadioGroup.Root>,
  );

const base = {
  calendarColor: '#039be5',
  calendarName: 'Work',
  next: 'Next: Mon 23 Dec, 07:00 to 08:00',
  recurrence: 'Every weekday',
  title: 'Deep work block',
  value: 'series-1',
};

describe('SeriesRow', () => {
  it('is a radio named by the title and described by its calendar, recurrence and next meeting (WCAG 1.3.1)', () => {
    inGroup(<SeriesRow {...base} />);
    const radio = screen.getByRole('radio', { name: 'Deep work block' });
    expect(radio).toHaveAccessibleDescription(
      'Work · Every weekday Next: Mon 23 Dec, 07:00 to 08:00',
    );
  });

  it('paints the calendar colour, and slate without one, always next to the calendar name (WCAG 1.4.1)', () => {
    const { container, rerender } = inGroup(<SeriesRow {...base} />);
    expect(container.querySelector('[data-color]')).toHaveAttribute('data-color', 'external');
    rerender(
      <RadioGroup.Root aria-label="Calendar series">
        <SeriesRow {...base} calendarColor={null} recurrence={undefined} next={undefined} />
      </RadioGroup.Root>,
    );
    expect(container.querySelector('[data-color]')).toHaveAttribute('data-color', 'slate');
    expect(screen.getByRole('radio')).toHaveAccessibleDescription('Work');
    expect(screen.getByText('Work')).toBeVisible();
  });

  it('is reached with Tab and checked with Space (WCAG 2.1.1)', async () => {
    const onValueChange = vi.fn();
    inGroup(<SeriesRow {...base} />, onValueChange);
    await userEvent.tab();
    const radio = screen.getByRole('radio', { name: 'Deep work block' });
    expect(radio).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenCalledWith('series-1');
    expect(radio).toBeChecked();
  });

  it('is checked by a click anywhere on the row, the whole row being the target (WCAG 2.5.8)', async () => {
    const onValueChange = vi.fn();
    inGroup(<SeriesRow {...base} />, onValueChange);
    // jsdom does no hit testing: the title is clicked, and its overlay covering the row is checked.
    await userEvent.click(screen.getByText('Deep work block'));
    expect(screen.getByText('Deep work block').closest('label')?.className).toContain(
      'after:inset-0',
    );
    expect(onValueChange).toHaveBeenCalledWith('series-1');
    expect(screen.getByRole('radio')).toBeChecked();
  });

  it('keeps a taken series focusable, blocked, and says why (WCAG 4.1.2)', async () => {
    const onValueChange = vi.fn();
    inGroup(
      <SeriesRow {...base} disabled disabledReason="Read 20 pages already uses this series." />,
      onValueChange,
    );
    const radio = screen.getByRole('radio', { name: 'Deep work block' });
    expect(radio).toHaveAttribute('aria-disabled', 'true');
    expect(radio).toHaveAccessibleDescription(
      expect.stringContaining('Read 20 pages already uses this series.'),
    );
    await userEvent.tab();
    expect(radio).toHaveFocus();
    await userEvent.click(radio);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio).not.toBeChecked();
  });

  it('rings the row, not the circle, when its radio has keyboard focus (WCAG 2.4.7)', () => {
    const { container } = inGroup(<SeriesRow {...base} />);
    expect(container.querySelector('[data-slot="series-row"]')).toHaveClass(
      'has-[:focus-visible]:outline-action',
    );
  });
});
