import { render, screen } from '@testing-library/react';
import { Archive, CircleDot } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('StatusPill', () => {
  it('is plain text in semibold with a neutral tone by default, on one line', () => {
    render(<StatusPill icon={CircleDot}>Active</StatusPill>);
    const pill = screen.getByText('Active');
    expect(pill.tagName).toBe('SPAN');
    expect(pill).not.toHaveAttribute('role');
    expect(pill).toHaveAttribute('data-tone', 'neutral');
    for (const name of [
      'whitespace-nowrap',
      'h-(--mk-size-status-pill)',
      'font-(weight:--mk-font-weight-semibold)',
    ])
      expect(pill.className).toContain(name);
  });

  it.each<[StatusPillTone, string]>([
    ['neutral', 'bg-surface-sunken text-fg-muted'],
    ['info', 'bg-info-subtle text-info-text'],
    ['success', 'bg-success-subtle text-success-text'],
    ['warning', 'bg-warning-subtle text-warning-text'],
    ['danger', 'bg-danger-subtle text-danger-text'],
    ['gold', 'bg-reward-subtle text-reward-text'],
  ])('paints the %s tone with its subtle fill and its text role (WCAG 1.4.1)', (tone, classes) => {
    render(
      <StatusPill tone={tone} icon={CircleDot}>
        Status
      </StatusPill>,
    );
    for (const name of classes.split(' '))
      expect(screen.getByText('Status').className).toContain(name);
  });

  it('always draws its icon before the words, decorative, so the words alone name the status (WCAG 1.1.1, 1.4.1)', () => {
    render(<StatusPill icon={Archive}>Archived</StatusPill>);
    const pill = screen.getByText('Archived');
    const icon = pill.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon?.getAttribute('class')).toContain('size-(--mk-size-icon-xs)');
    expect(pill.firstElementChild).toBe(icon);
    expect(pill).toHaveTextContent(/^Archived$/);
  });

  it('keeps the words of every tone at 4.5:1 on its fill, in both themes (WCAG 1.4.3)', () => {
    const pairs = [
      ['fg-muted', 'surface-sunken'],
      ['info-text', 'info-subtle'],
      ['success-text', 'success-subtle'],
      ['warning-text', 'warning-subtle'],
      ['danger-text', 'danger-subtle'],
      ['reward-text', 'reward-subtle'],
    ] as const;
    for (const mode of ['light', 'dark'] as const)
      for (const [text, fill] of pairs)
        expect(
          contrastRatio(tokens.color[mode][text], tokens.color[mode][fill]),
          `${text} on ${fill} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  it('has no fixed width, so wider text spacing widens the pill (WCAG 1.4.12)', () => {
    render(<StatusPill icon={CircleDot}>Active</StatusPill>);
    const pill = screen.getByText('Active');
    expect(pill.className).toContain('whitespace-nowrap');
    expect(pill.className).not.toMatch(/(^|\s)(w|max-w)-/);
  });
});
