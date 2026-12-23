import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DayDot, type DayDotState } from '@/components/atoms/day-dot';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('DayDot', () => {
  it('is an img named by its label, showing the letter hidden from assistive technology (WCAG 1.1.1)', () => {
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

  it('tells the three states apart by shape: a fill, a ring and a bare letter (WCAG 1.4.1)', () => {
    const { rerender } = render(<DayDot letter="W" label="Wednesday, done" state="done" />);
    const dot = screen.getByRole('img');
    expect(dot).toHaveClass('bg-success', 'border-transparent');
    rerender(<DayDot letter="W" label="Wednesday, scheduled" state="scheduled" />);
    expect(dot).toHaveClass('border-fg-subtle');
    expect(dot).not.toHaveClass('bg-success');
    rerender(<DayDot letter="W" label="Wednesday, not scheduled" state="not-scheduled" />);
    expect(dot).toHaveClass('border-transparent');
    expect(dot).not.toHaveClass('bg-success');
    expect(dot).toHaveAccessibleName('Wednesday, not scheduled');
  });

  it('is read as one week when the product puts the dots in a named list (WCAG 1.3.1)', () => {
    render(
      <ul aria-label="This week">
        <li>
          <DayDot letter="M" label="Monday, done" state="done" />
        </li>
        <li>
          <DayDot letter="T" label="Tuesday, scheduled" state="scheduled" />
        </li>
      </ul>,
    );
    const week = screen.getByRole('list', { name: 'This week' });
    expect(week.querySelectorAll('li [role="img"]')).toHaveLength(2);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps every letter at 4.5:1 on its fill or the card, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      expect(
        contrastRatio(color['on-success'], color.success),
        `done in ${mode}`,
      ).toBeGreaterThanOrEqual(4.5);
      for (const surface of ['bg', 'surface'] as const)
        for (const letter of ['fg', 'fg-subtle'] as const)
          expect(
            contrastRatio(color[letter], color[surface]),
            `${letter} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
