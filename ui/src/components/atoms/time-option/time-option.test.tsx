import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TimeOption } from '@/components/atoms/time-option';

describe('TimeOption', () => {
  it('is a toggle button named by its value, not pressed by default (WCAG 4.1.2)', () => {
    render(<TimeOption>08</TimeOption>);
    const option = screen.getByRole('button', { name: '08' });
    expect(option).toHaveAttribute('type', 'button');
    expect(option).toHaveAttribute('aria-pressed', 'false');
  });

  it('marks the chosen option as pressed, not only with the action fill (WCAG 1.4.1, 4.1.2)', () => {
    render(<TimeOption selected>08</TimeOption>);
    const option = screen.getByRole('button', { name: '08' });
    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(option.className).toContain('bg-action');
  });

  it('stays focusable but marked unavailable when disabled (WCAG 1.4.1, 4.1.2)', () => {
    render(<TimeOption disabled>23</TimeOption>);
    const option = screen.getByRole('button', { name: '23' });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    expect(option).not.toBeDisabled();
  });

  it('stays 36 px high, as wide as its column, with the focus outline inside its edge (WCAG 2.4.7, 2.5.8)', () => {
    render(<TimeOption>08</TimeOption>);
    const option = screen.getByRole('button', { name: '08' });
    expect(option.className).toContain('h-(--mk-size-control-sm)');
    expect(option.className).toContain('w-full');
    expect(option.className).toContain('focus-visible:outline-action');
    expect(option.className).toContain(
      'focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]',
    );
  });

  it('ignores clicks while disabled and runs them otherwise', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <TimeOption disabled onClick={onClick}>
        9
      </TimeOption>,
    );
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(<TimeOption onClick={onClick}>9</TimeOption>);
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
