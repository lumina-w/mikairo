import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TimeOption } from '@/components/atoms/time-option';

describe('TimeOption', () => {
  it('is a toggle button that is not pressed by default', () => {
    render(<TimeOption>08</TimeOption>);
    const option = screen.getByRole('button', { name: '08' });
    expect(option).toHaveAttribute('type', 'button');
    expect(option).toHaveAttribute('aria-pressed', 'false');
  });

  it('marks the chosen option as pressed with the action fill', () => {
    render(<TimeOption selected>08</TimeOption>);
    const option = screen.getByRole('button', { name: '08' });
    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(option.className).toContain('bg-action');
  });

  it('stays focusable but marked unavailable when disabled', () => {
    render(<TimeOption disabled>23</TimeOption>);
    const option = screen.getByRole('button', { name: '23' });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    expect(option).not.toBeDisabled();
  });
});
