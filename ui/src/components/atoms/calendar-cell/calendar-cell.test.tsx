import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarCell } from '@/components/atoms/calendar-cell';

describe('CalendarCell', () => {
  it('is a button named by its full date', () => {
    render(<CalendarCell aria-label="Saturday, December 19, 2026">19</CalendarCell>);
    const cell = screen.getByRole('button', { name: 'Saturday, December 19, 2026' });
    expect(cell).toHaveAttribute('type', 'button');
    expect(cell).not.toHaveAttribute('aria-current');
  });

  it('marks today with aria-current and the chosen value with the action fill', () => {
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

  it('stays focusable but marked unavailable when disabled', () => {
    render(
      <CalendarCell aria-label="Out of range" disabled>
        2
      </CalendarCell>,
    );
    const cell = screen.getByRole('button', { name: 'Out of range' });
    expect(cell).toHaveAttribute('aria-disabled', 'true');
    expect(cell).not.toBeDisabled();
  });

  it('keeps every kind 36 px high, above the 24 px target, with a visible focus outline', () => {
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
      <CalendarCell disabled onClick={onClick}>
        9
      </CalendarCell>,
    );
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(<CalendarCell onClick={onClick}>9</CalendarCell>);
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
