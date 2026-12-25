import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Calendar, type CalendarProps, type CalendarRange } from '@/components/molecules/calendar';

const labels = {
  chooseMonth: 'Choose a month',
  chooseYear: 'Choose a year',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: 'Previous years',
  nextYears: 'Next years',
  today: 'Today',
  clear: 'Clear',
};

function renderCalendar(
  props: Omit<Partial<CalendarProps>, keyof CalendarRange> & CalendarRange = {},
) {
  const onSelect = vi.fn();
  render(
    <Calendar
      labels={labels}
      locale="en"
      today="2026-12-19"
      onSelect={onSelect}
      initialFocus
      {...props}
    />,
  );
  return onSelect;
}

describe('Calendar', () => {
  it('shows six weeks under weekday headers in a named grid and focuses today (WCAG 1.3.1)', () => {
    renderCalendar();
    const grid = screen.getByRole('grid', { name: 'December 2026' });
    const headers = grid.querySelectorAll('th');
    expect(headers[0]).toHaveAttribute('abbr', 'Monday');
    expect(grid.querySelectorAll('tbody tr')).toHaveLength(6);
    const today = screen.getByRole('button', { name: 'Saturday, December 19, 2026' });
    expect(today).toHaveFocus();
    expect(today).toHaveAttribute('aria-current', 'date');
  });

  it('starts the week on Sunday when week_start_day is 6', () => {
    renderCalendar({ weekStartDay: 6 });
    expect(screen.getByRole('grid').querySelector('th')).toHaveAttribute('abbr', 'Sunday');
  });

  it('marks the chosen day and returns a picked day as YYYY-MM-DD', async () => {
    const onSelect = renderCalendar({ value: '2026-12-22' });
    const chosen = screen.getByRole('button', { name: 'Tuesday, December 22, 2026' });
    expect(chosen.closest('td')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Thursday, December 24, 2026' }));
    expect(onSelect).toHaveBeenCalledWith('2026-12-24');
  });

  it('moves by day, week and month with the keyboard and picks with Enter (WCAG 2.1.1)', async () => {
    const onSelect = renderCalendar();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Sunday, December 20, 2026' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: 'Sunday, December 27, 2026' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('button', { name: 'Monday, December 21, 2026' })).toHaveFocus();
    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('grid', { name: 'January 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thursday, January 21, 2027' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('2027-01-21');
  });

  it('moves back, to the week end and by year with the keyboard and picks with Space (WCAG 2.1.1)', async () => {
    const onSelect = renderCalendar();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', { name: 'Friday, December 18, 2026' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Friday, December 11, 2026' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('button', { name: 'Sunday, December 13, 2026' })).toHaveFocus();
    await userEvent.keyboard('{PageUp}');
    expect(screen.getByRole('button', { name: 'Friday, November 13, 2026' })).toHaveFocus();
    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(screen.getByRole('grid', { name: 'November 2027' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saturday, November 13, 2027' })).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onSelect).toHaveBeenCalledWith('2027-11-13');
  });

  it('names the months and years views, marks the chosen month and year as pressed and announces the title (WCAG 4.1.2)', async () => {
    renderCalendar({ value: '2026-12-05' });
    expect(screen.getByText('December 2026')).toHaveAttribute('aria-live', 'polite');
    await userEvent.click(screen.getByRole('button', { name: /December 2026, Choose a month/ }));
    const months = screen.getByRole('group', { name: /2026/ });
    expect(within(months).getByRole('button', { name: 'Dec 2026' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(months).getByRole('button', { name: 'Nov 2026' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    within(months).getByRole('button', { name: 'Dec 2026' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', { name: 'Nov 2026' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: 'Aug 2026' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: /2026, Choose a year/ }));
    const years = screen.getByRole('group');
    expect(within(years).getByRole('button', { name: '2026' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('puts the visible text first in every name (WCAG 2.5.3)', async () => {
    renderCalendar({ value: '2026-12-22' });
    const day = screen.getByRole('button', { name: 'Tuesday, December 22, 2026' });
    expect(day).toHaveTextContent(/^22$/);
    const title = screen.getByRole('button', { name: /December 2026, Choose a month/ });
    expect(title).toHaveAccessibleName(expect.stringMatching(/^December 2026/));
    await userEvent.click(title);
    expect(screen.getByRole('button', { name: 'Dec 2026' })).toHaveTextContent(/^Dec$/);
  });

  it('keeps every day 36 px and the arrows 44 px (WCAG 2.5.8)', () => {
    renderCalendar();
    expect(screen.getByRole('button', { name: 'Saturday, December 19, 2026' })).toHaveClass(
      'size-(--mk-size-control-sm)',
    );
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveClass('size-tap');
  });

  it('never picks a day out of min and max', async () => {
    const onSelect = renderCalendar({
      min: '2026-12-14',
      max: '2026-12-24',
      outOfRangeReason: 'Pick a date between December 14 and 24',
    });
    const early = screen.getByRole('button', { name: 'Thursday, December 10, 2026' });
    expect(early).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(early);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('jumps through the year and month views', async () => {
    const onSelect = renderCalendar({ value: '' });
    await userEvent.click(screen.getByRole('button', { name: /December 2026, Choose a month/ }));
    await userEvent.click(screen.getByRole('button', { name: /2026, Choose a year/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous years' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous years' }));
    await userEvent.click(screen.getByRole('button', { name: '1998' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mar 1998' }));
    expect(screen.getByRole('grid', { name: 'March 1998' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Monday, March 2, 1998' }));
    expect(onSelect).toHaveBeenCalledWith('1998-03-02');
  });

  it('picks today and clears the value from its actions', async () => {
    const onSelect = renderCalendar({ value: '2026-12-22' });
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-19');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onSelect).toHaveBeenLastCalledWith('');
  });

  it('says why a day, month or year out of range cannot be chosen, in a tooltip (WCAG 4.1.2)', async () => {
    renderCalendar({ min: '2026-12-14', outOfRangeReason: 'Pick a date from December 14 on' });
    expect(
      screen.getByRole('button', { name: 'Thursday, December 10, 2026' }),
    ).toHaveAccessibleDescription('Pick a date from December 14 on');
    expect(
      screen.getByRole('button', { name: 'Saturday, December 19, 2026' }),
    ).not.toHaveAccessibleDescription();
    await userEvent.click(screen.getByRole('button', { name: /December 2026, Choose a month/ }));
    expect(screen.getByRole('button', { name: 'Nov 2026' })).toHaveAccessibleDescription(
      'Pick a date from December 14 on',
    );
  });

  it('closes the reason with Escape and keeps the focus on the day (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    renderCalendar({ max: '2026-12-10', outOfRangeReason: 'Pick a date up to December 10' });
    // Today is out of range, so the focus lands on the nearest day in range; one step on is faded.
    await user.keyboard('{ArrowRight}');
    const day = screen.getByRole('button', { name: 'Friday, December 11, 2026' });
    expect(day).toHaveFocus();
    expect(
      await screen.findByText('Pick a date up to December 10', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-side]')).toBeNull();
    expect(day).toHaveFocus();
  });

  it('requires a reason with min or max and needs none without them', () => {
    // @ts-expect-error A range says why the days out of it cannot be chosen.
    render(<Calendar labels={labels} onSelect={() => undefined} min="2026-12-14" />);
    render(<Calendar labels={labels} onSelect={() => undefined} />);
  });
});
