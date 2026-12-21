import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DayDot, type DayDotState } from '@/components/atoms/day-dot';

describe('DayDot', () => {
  it('is an img named by its label, showing the letter hidden from assistive technology', () => {
    render(<DayDot letter="M" label="Monday, done" state="done" />);
    const dot = screen.getByRole('img', { name: 'Monday, done' });
    expect(dot.tagName).toBe('SPAN');
    expect(dot).toHaveTextContent(/^M$/);
    expect(screen.getByText('M')).toHaveAttribute('aria-hidden', 'true');
    expect(dot.className).toContain('rounded-full');
    expect(dot.className).toContain('font-(weight:--mk-font-weight-semibold)');
  });

  it('is never a control: no button, no focus stop', async () => {
    const user = userEvent.setup();
    render(<DayDot letter="F" label="Friday, scheduled" state="scheduled" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('img')).not.toHaveAttribute('tabindex');
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it.each<[DayDotState, string]>([
    ['done', 'bg-success text-on-success border-transparent'],
    ['scheduled', 'border-fg-subtle text-fg'],
    ['not-scheduled', 'border-transparent text-fg-subtle'],
  ])('paints the %s state with its roles', (state, classes) => {
    render(<DayDot letter="W" label="Wednesday" state={state} />);
    const dot = screen.getByRole('img', { name: 'Wednesday' });
    expect(dot).toHaveAttribute('data-state', state);
    for (const name of classes.split(' ')) expect(dot.className).toContain(name);
  });

  it('keeps one ring width, so every state has the same size', () => {
    render(<DayDot letter="W" label="Wednesday" state="not-scheduled" />);
    expect(screen.getByRole('img').className).toContain(
      'border-(length:--mk-border-width-emphasis)',
    );
  });

  it('is 28 px with 11 px letters by default and 36 px with 12 px letters at md', () => {
    const { rerender } = render(<DayDot letter="M" label="Monday" state="done" />);
    const dot = screen.getByRole('img', { name: 'Monday' });
    expect(dot).toHaveClass('size-(--mk-size-day-dot)', 'text-2xs');
    rerender(<DayDot letter="M" label="Monday" state="done" size="md" />);
    expect(dot).toHaveClass('size-(--mk-size-day-dot-lg)', 'text-xs');
  });
});
