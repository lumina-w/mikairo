import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  StepProgress,
  stepProgressValue,
  type StepProgressProps,
} from '@/components/molecules/step-progress';

const base: StepProgressProps = {
  name: 'Goal steps',
  label: 'Step 2 of 5: Goal',
  step: 2,
  total: 5,
};

describe('StepProgress', () => {
  it('reads the step in words once, as the value of a named bar (WCAG 1.3.1, 4.1.2)', () => {
    render(<StepProgress {...base} />);
    const bar = screen.getByRole('progressbar', { name: 'Goal steps' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 5: Goal');
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(screen.getByText('Step 2 of 5: Goal')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is no tab list: nothing in it opens another step (WCAG 2.1.1)', () => {
    render(<StepProgress {...base} />);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('goes back with a named 44 px button (WCAG 2.1.1, 2.5.8)', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<StepProgress {...base} back={{ label: 'Back', onBack }} />);
    const back = screen.getByRole('button', { name: 'Back' });
    expect(back).toHaveClass('size-tap');
    await user.tab();
    expect(back).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('adds the part of a split step to the words and to the bar', () => {
    render(<StepProgress {...base} subStep={{ current: 1, total: 2, label: 'Part 1 of 2' }} />);
    const bar = screen.getByRole('progressbar', { name: 'Goal steps' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 5: Goal · Part 1 of 2');
    expect(bar).toHaveAttribute('aria-valuenow', '1.5');
  });
});

describe('stepProgressValue', () => {
  it.each([
    [{ step: 3 }, 3],
    [{ step: 3, subStep: { current: 1, total: 1, label: '' } }, 3],
    [{ step: 3, subStep: { current: 1, total: 4, label: '' } }, 2.25],
    [{ step: 3, subStep: { current: 9, total: 4, label: '' } }, 3],
  ])('advances %o to %s', (position, value) => {
    expect(stepProgressValue(position)).toBe(value);
  });
});
