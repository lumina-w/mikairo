import { render, screen } from '@testing-library/react';
import { Archive, CircleDot } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill';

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
  ])('paints the %s tone with its subtle fill and its text role', (tone, classes) => {
    render(
      <StatusPill tone={tone} icon={CircleDot}>
        Status
      </StatusPill>,
    );
    for (const name of classes.split(' '))
      expect(screen.getByText('Status').className).toContain(name);
  });

  it('always draws its icon before the words, decorative, so the words alone name the status', () => {
    render(<StatusPill icon={Archive}>Archived</StatusPill>);
    const pill = screen.getByText('Archived');
    const icon = pill.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon?.getAttribute('class')).toContain('size-(--mk-size-icon-xs)');
    expect(pill.firstElementChild).toBe(icon);
    expect(pill).toHaveTextContent(/^Archived$/);
  });
});
