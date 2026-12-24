import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TimeList, type TimeListProps, type TimeListRange } from '@/components/molecules/time-list';

const labels = { hours: 'Hours', minutes: 'Minutes', period: 'AM or PM' };
const reason = 'Pick a time between 06:00 and 21:30';

function renderList(props: Partial<Omit<TimeListProps, keyof TimeListRange>> & TimeListRange = {}) {
  const onSelect = vi.fn();
  render(<TimeList labels={labels} locale="en" onSelect={onSelect} {...props} />);
  return onSelect;
}

describe('TimeList', () => {
  it('shows twelve hours and a period column on a 12-hour clock, each a named group (WCAG 1.3.1, 4.1.2)', () => {
    renderList({ value: '20:30' });
    const hours = screen.getByRole('group', { name: 'Hours' });
    expect(within(hours).getAllByRole('button')).toHaveLength(12);
    expect(within(hours).getByRole('button', { name: '8' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const period = screen.getByRole('group', { name: 'AM or PM' });
    expect(within(period).getByRole('button', { name: 'PM' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('shows 24 hours and no period on a 24-hour clock', () => {
    renderList({ hourCycle: 24 });
    expect(
      within(screen.getByRole('group', { name: 'Hours' })).getAllByRole('button'),
    ).toHaveLength(24);
    expect(screen.queryByRole('group', { name: 'AM or PM' })).toBeNull();
  });

  it('returns HH:MM and the column that changed it', async () => {
    const onSelect = renderList({ hourCycle: 24, value: '08:30' });
    const minutes = screen.getByRole('group', { name: 'Minutes' });
    await userEvent.click(within(minutes).getByRole('button', { name: '45' }));
    expect(onSelect).toHaveBeenCalledWith('08:45', 'minute');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Hours' })).getByRole('button', { name: '17' }),
    );
    expect(onSelect).toHaveBeenLastCalledWith('17:30', 'hour');
  });

  it('lists minutes by minuteStep', () => {
    renderList({ minuteStep: 15 });
    const minutes = within(screen.getByRole('group', { name: 'Minutes' })).getAllByRole('button');
    expect(minutes.map((button) => button.textContent)).toEqual(['00', '15', '30', '45']);
  });

  it('never picks a time out of min and max', async () => {
    const onSelect = renderList({
      hourCycle: 24,
      value: '06:00',
      min: '06:00',
      max: '21:30',
      outOfRangeReason: reason,
    });
    const hours = screen.getByRole('group', { name: 'Hours' });
    const early = within(hours).getByRole('button', { name: '05' });
    expect(early).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(early);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('moves an hour or a period that would leave min or max to the nearest time inside', async () => {
    const user = userEvent.setup();
    const late = renderList({
      hourCycle: 24,
      value: '20:45',
      max: '21:30',
      outOfRangeReason: reason,
    });
    await user.click(
      within(screen.getByRole('group', { name: 'Hours' })).getByRole('button', { name: '21' }),
    );
    expect(late).toHaveBeenLastCalledWith('21:30', 'hour');
    document.body.innerHTML = '';
    const early = renderList({ hourCycle: 12, min: '13:07', outOfRangeReason: reason });
    await user.click(
      within(screen.getByRole('group', { name: 'AM or PM' })).getByRole('button', { name: 'PM' }),
    );
    expect(early).toHaveBeenLastCalledWith('13:10', 'period');
  });

  it('moves inside a column with the arrows and focuses the chosen hour first', async () => {
    renderList({ hourCycle: 24, value: '08:00', initialFocus: true });
    const hours = screen.getByRole('group', { name: 'Hours' });
    expect(within(hours).getByRole('button', { name: '08' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(within(hours).getByRole('button', { name: '09' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(within(hours).getByRole('button', { name: '23' })).toHaveFocus();
  });

  it('moves between columns with Tab and chooses with Enter (WCAG 2.1.1)', async () => {
    const onSelect = renderList({ hourCycle: 24, value: '08:30' });
    await userEvent.tab();
    expect(
      within(screen.getByRole('group', { name: 'Hours' })).getByRole('button', { name: '08' }),
    ).toHaveFocus();
    await userEvent.tab();
    const minutes = screen.getByRole('group', { name: 'Minutes' });
    expect(within(minutes).getByRole('button', { name: '30' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith('08:35', 'minute');
  });

  it('keeps every option 36 px high and every column at least 64 px wide (WCAG 2.5.8)', () => {
    renderList({ value: '08:30' });
    for (const column of screen.getAllByRole('group')) {
      expect(column).toHaveClass('min-w-16');
      for (const option of within(column).getAllByRole('button'))
        expect(option).toHaveClass('h-(--mk-size-control-sm)', 'w-full');
    }
  });

  it('names why an out-of-range time cannot be chosen, in a tooltip (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    renderList({
      hourCycle: 24,
      value: '06:00',
      min: '06:00',
      max: '21:30',
      outOfRangeReason: reason,
    });
    const hours = screen.getByRole('group', { name: 'Hours' });
    const early = within(hours).getByRole('button', { name: '05' });
    expect(early).toHaveAccessibleDescription(reason);
    expect(within(hours).getByRole('button', { name: '06' })).not.toHaveAccessibleDescription();
    await user.hover(early);
    expect(await screen.findByText(reason, { selector: '[data-side]' })).toBeVisible();
  });

  it('requires the reason exactly when a range is set', () => {
    const base = { labels, onSelect: () => {} };
    render(<TimeList {...base} />);
    render(<TimeList {...base} min="06:00" outOfRangeReason={reason} />);
    // @ts-expect-error A min without its reason would fade options with no reason.
    render(<TimeList {...base} min="06:00" />);
    // @ts-expect-error A max without its reason would fade options with no reason.
    render(<TimeList {...base} max="21:30" />);
  });
});
