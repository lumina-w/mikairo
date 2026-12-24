import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    render(
      <TimeOption disabled disabledReason="Pick a time before 22:00">
        23
      </TimeOption>,
    );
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
      <TimeOption disabled disabledReason="Pick a time after 10:00" onClick={onClick}>
        9
      </TimeOption>,
    );
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(<TimeOption onClick={onClick}>9</TimeOption>);
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('names why an out-of-range option cannot be chosen, in a tooltip (WCAG 4.1.2)', () => {
    render(
      <TimeOption disabled disabledReason="Pick a time after 08:00">
        06
      </TimeOption>,
    );
    const option = screen.getByRole('button', { name: '06' });
    expect(option).toHaveAccessibleDescription('Pick a time after 08:00');
    expect(option.closest('[data-tooltip-trigger]')).toHaveClass('w-full');
  });

  it('shows the reason on focus and closes it with Escape, keeping the focus (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <TimeOption disabled disabledReason="Pick a time after 08:00">
        06
      </TimeOption>,
    );
    await user.tab();
    const option = screen.getByRole('button', { name: '06' });
    expect(option).toHaveFocus();
    expect(
      await screen.findByText('Pick a time after 08:00', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-side]')).toBeNull();
    expect(option).toHaveFocus();
  });

  it('requires a reason when disabled and takes none otherwise', () => {
    // @ts-expect-error A disabled option says why.
    render(<TimeOption disabled>06</TimeOption>);
    // @ts-expect-error The reason belongs to a disabled option.
    render(<TimeOption disabledReason="Why">07</TimeOption>);
    render(<TimeOption>08</TimeOption>);
  });
});
