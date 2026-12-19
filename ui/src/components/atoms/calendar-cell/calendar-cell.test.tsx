import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
