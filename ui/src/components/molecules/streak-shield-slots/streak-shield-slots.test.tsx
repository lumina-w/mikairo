import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  StreakShieldSlots,
  type StreakShieldSlotState,
} from '@/components/molecules/streak-shield-slots';

const states = (name: string) =>
  Array.from(
    screen.getByRole('img', { name }).querySelectorAll('[data-state]'),
    (slot) => slot.getAttribute('data-state') as StreakShieldSlotState,
  );

describe('StreakShieldSlots', () => {
  it('renders on the server as an image named by its label', () => {
    const html = renderToStaticMarkup(
      <StreakShieldSlots label="1 of 3 shields" max={3} owned={1} />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="1 of 3 shields"');
  });

  it('is one image named by the label, with one slot per shield the person can hold', () => {
    render(<StreakShieldSlots label="2 of 3 shields" max={3} owned={2} />);
    const row = screen.getByRole('img', { name: '2 of 3 shields' });
    expect(row).not.toHaveAttribute('tabindex');
    expect(row).toHaveTextContent(/^$/);
    expect(states('2 of 3 shields')).toEqual(['filled', 'filled', 'empty']);
  });

  it.each<[number, StreakShieldSlotState[]]>([
    [0, ['empty', 'empty', 'empty']],
    [1, ['filled', 'empty', 'empty']],
    [3, ['filled', 'filled', 'filled']],
  ])('fills %d owned slots first', (owned, expected) => {
    render(<StreakShieldSlots label="Shields" max={3} owned={owned} />);
    expect(states('Shields')).toEqual(expected);
  });

  it('draws used shields after the owned ones and before the empty slots', () => {
    render(<StreakShieldSlots label="Shields" max={4} owned={1} used={2} />);
    expect(states('Shields')).toEqual(['filled', 'used', 'used', 'empty']);
  });

  it('clamps the counts to the slots, so the row never grows past max', () => {
    render(<StreakShieldSlots label="Shields" max={3} owned={5} used={2} />);
    expect(states('Shields')).toEqual(['filled', 'filled', 'filled']);
  });

  it('ignores negative and fractional counts and always draws at least one slot', () => {
    render(<StreakShieldSlots label="Shields" max={0} owned={-1} used={0.7} />);
    expect(states('Shields')).toEqual(['empty']);
  });

  it('paints each state with its own shape, so the state is not told by colour alone', () => {
    render(<StreakShieldSlots label="Shields" max={3} owned={1} used={1} />);
    const [filled, used, empty] = Array.from(
      screen.getByRole('img', { name: 'Shields' }).querySelectorAll('[data-state]'),
    );
    for (const slot of [filled, used, empty])
      expect(slot).toHaveClass('size-(--mk-size-shield-slot)', 'rounded-sm');
    expect(filled).toHaveClass('bg-reward');
    expect(filled?.querySelector('svg')).toBeNull();
    expect(used).toHaveClass('bg-reward-subtle', 'border-reward-border', 'text-reward-text');
    const check = used?.querySelector('svg');
    expect(check).toHaveAttribute('aria-hidden', 'true');
    expect(check?.getAttribute('class')).toContain('lucide-shield-check');
    expect(empty).toHaveClass('border-dashed', 'border-fg-subtle');
    expect(empty?.querySelector('svg')).toBeNull();
  });

  it('draws no used slot by default', () => {
    render(<StreakShieldSlots label="Shields" max={3} owned={2} />);
    expect(states('Shields')).not.toContain('used');
  });
});
