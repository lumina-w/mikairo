import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CalendarCell } from '@/components/atoms/calendar-cell';

describe('CalendarCell', () => {
  it('is a button named by its full date, which holds its visible number (WCAG 2.5.3, 4.1.2)', () => {
    render(<CalendarCell aria-label="Saturday, December 19, 2026">19</CalendarCell>);
    const cell = screen.getByRole('button', { name: 'Saturday, December 19, 2026' });
    expect(cell.getAttribute('aria-label')).toContain(cell.textContent);
    expect(cell).toHaveAttribute('type', 'button');
    expect(cell).not.toHaveAttribute('aria-current');
  });

  it('marks today and the chosen value by more than colour: aria-current and a fill (WCAG 1.4.1)', () => {
    render(
      <CalendarCell aria-label="Today" today selected>
        19
      </CalendarCell>,
    );
    const cell = screen.getByRole('button', { name: 'Today' });
    expect(cell).toHaveAttribute('aria-current', 'date');
    expect(cell).toHaveAttribute('data-selected');
    expect(cell.className).toContain('bg-action');
  });

  it('stays focusable but exposes aria-disabled when disabled (WCAG 4.1.2)', () => {
    render(
      <CalendarCell aria-label="Out of range" disabled disabledReason="Pick a date from today on">
        2
      </CalendarCell>,
    );
    const cell = screen.getByRole('button', { name: 'Out of range' });
    expect(cell).toHaveAttribute('aria-disabled', 'true');
    expect(cell).not.toBeDisabled();
  });

  it('keeps every kind 36 px high, above the 24 px target, with a visible focus outline (WCAG 2.4.7, 2.5.8)', () => {
    render(
      <>
        <CalendarCell aria-label="Day">19</CalendarCell>
        <CalendarCell kind="month">Dec</CalendarCell>
        <CalendarCell kind="year">2026</CalendarCell>
      </>,
    );
    const day = screen.getByRole('button', { name: 'Day' });
    expect(day.className).toContain('size-(--mk-size-control-sm)');
    for (const name of ['Dec', '2026']) {
      const cell = screen.getByRole('button', { name });
      expect(cell.className).toContain('h-(--mk-size-control-sm)');
      expect(cell.className).toContain('w-full');
    }
    expect(day.className).toContain('focus-visible:outline-action');
  });

  it('fades a day of another month unless it is the chosen one', () => {
    render(
      <>
        <CalendarCell aria-label="Outside" outside>
          30
        </CalendarCell>
        <CalendarCell aria-label="Outside chosen" outside selected>
          1
        </CalendarCell>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Outside' }).className).toContain('text-fg-subtle');
    expect(screen.getByRole('button', { name: 'Outside chosen' }).className).not.toContain(
      'text-fg-subtle',
    );
  });

  it('ignores clicks while disabled and runs them otherwise', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <CalendarCell disabled disabledReason="Pick a date from today on" onClick={onClick}>
        9
      </CalendarCell>,
    );
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(<CalendarCell onClick={onClick}>9</CalendarCell>);
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('names why an out-of-range cell cannot be chosen, in a tooltip (WCAG 4.1.2)', () => {
    render(
      <>
        <CalendarCell
          aria-label="Friday, December 4, 2026"
          disabled
          disabledReason="Pick a date from today on"
        >
          4
        </CalendarCell>
        <CalendarCell kind="month" disabled disabledReason="Pick a date from today on">
          Nov
        </CalendarCell>
      </>,
    );
    const day = screen.getByRole('button', { name: 'Friday, December 4, 2026' });
    expect(day).toHaveAccessibleDescription('Pick a date from today on');
    // A month or a year keeps the width of its column inside the wrapper; a day keeps its square.
    expect(day.closest('[data-tooltip-trigger]')).not.toHaveClass('w-full');
    const month = screen.getByRole('button', { name: 'Nov' });
    expect(month).toHaveAccessibleDescription('Pick a date from today on');
    expect(month.closest('[data-tooltip-trigger]')).toHaveClass('w-full');
  });

  it('shows the reason on focus and closes it with Escape, keeping the focus (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <CalendarCell
        aria-label="Friday, December 4, 2026"
        disabled
        disabledReason="Pick a date from today on"
      >
        4
      </CalendarCell>,
    );
    await user.tab();
    const cell = screen.getByRole('button', { name: 'Friday, December 4, 2026' });
    expect(cell).toHaveFocus();
    expect(
      await screen.findByText('Pick a date from today on', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-side]')).toBeNull();
    expect(cell).toHaveFocus();
  });

  it('keeps the on-action ink of a chosen value out of range, faded but never subtle (WCAG 1.4.3)', () => {
    render(
      <CalendarCell aria-label="Chosen out of range" selected disabled disabledReason="Too late">
        9
      </CalendarCell>,
    );
    const cell = screen.getByRole('button', { name: /Chosen out of range/ });
    expect(cell).toHaveClass('bg-action', 'text-on-action');
    expect(cell).not.toHaveClass('text-fg-subtle');
  });

  it('requires a reason when disabled and takes none otherwise', () => {
    // @ts-expect-error A disabled cell says why.
    render(<CalendarCell disabled>6</CalendarCell>);
    // @ts-expect-error The reason belongs to a disabled cell.
    render(<CalendarCell disabledReason="Why">7</CalendarCell>);
    render(<CalendarCell>8</CalendarCell>);
  });
});
