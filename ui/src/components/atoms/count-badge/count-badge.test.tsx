import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CountBadge } from '@/components/atoms/count-badge';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const part = (container: HTMLElement, name: string) =>
  container.querySelector<HTMLElement>(`[data-part="${name}"]`);

describe('CountBadge', () => {
  it('shows the number as text to the eye and the label to assistive technology (WCAG 1.1.1, 1.4.1)', () => {
    const { container } = render(<CountBadge count={3} label="3 unread notifications" />);
    const count = part(container, 'count');
    expect(count).toHaveTextContent(/^3$/);
    expect(count).toHaveAttribute('aria-hidden', 'true');
    const label = screen.getByText('3 unread notifications');
    expect(label.className).toContain('sr-only');
    expect(container.firstElementChild).toHaveTextContent('33 unread notifications');
  });

  it('reads only the label, with the real count, inside a control named by its content (WCAG 1.3.1)', () => {
    render(
      <button type="button">
        Notifications <CountBadge count={12} label="12 unread" />
      </button>,
    );
    expect(screen.getByRole('button', { name: 'Notifications 12 unread' })).toBeInTheDocument();
  });

  it('caps the number at 9 by default with a plus sign', () => {
    const { container, rerender } = render(<CountBadge count={9} label="9 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^9$/);
    rerender(<CountBadge count={10} label="10 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^9\+$/);
    expect(screen.getByText('10 unread')).toBeInTheDocument();
  });

  it('caps the number at the max it is given', () => {
    const { container, rerender } = render(<CountBadge count={99} max={99} label="99 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^99$/);
    rerender(<CountBadge count={240} max={99} label="240 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^99\+$/);
  });

  it('formats the number with Intl in the locale it is given', () => {
    const { container, rerender } = render(
      <CountBadge count={12345} max={99999} locale="de-DE" label="12345 unread" />,
    );
    expect(part(container, 'count')).toHaveTextContent(/^12\.345$/);
    rerender(<CountBadge count={12345} max={99999} locale="en-US" label="12345 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^12,345$/);
    rerender(<CountBadge count={120000} max={99999} locale="en-US" label="120000 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^99,999\+$/);
  });

  it('drops the fraction of a count instead of rounding it', () => {
    const { container, rerender } = render(<CountBadge count={2.4} label="2 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^2$/);
    rerender(<CountBadge count={9.6} label="9 unread" />);
    expect(part(container, 'count')).toHaveTextContent(/^9$/);
  });

  it('renders nothing under one item or for a count that is not a number', () => {
    const { container, rerender } = render(<CountBadge count={0} label="No unread" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CountBadge count={-1} label="No unread" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CountBadge count={0.4} label="No unread" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CountBadge count={Number.NaN} label="No unread" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('requires a label', () => {
    // @ts-expect-error The badge in words is required.
    render(<CountBadge count={3} />);
  });

  it('paints the action fill, the number in on-action and a ring in the surface colour', () => {
    const { container } = render(<CountBadge count={4} label="4 unread" />);
    const count = part(container, 'count');
    for (const name of [
      'bg-action',
      'text-on-action',
      'rounded-full',
      'shadow-(--mk-shadow-marker)',
      'h-(--mk-size-icon-sm)',
      'min-w-(--mk-size-icon-sm)',
      'text-2xs',
      'tabular-nums',
      'whitespace-nowrap',
    ])
      expect(count?.className).toContain(name);
  });

  it('is not focusable and has no role of its own', () => {
    const { container } = render(<CountBadge count={4} label="4 unread" />);
    expect(container.querySelector('[tabindex]')).toBeNull();
    expect(container.querySelector('[role]')).toBeNull();
  });

  it('keeps the number at 4.5:1 on the action fill, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      expect(
        contrastRatio(tokens.color[mode]['on-action'], tokens.color[mode].action),
        mode,
      ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the action pill at 3:1 on the surface it overlaps, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const surface of ['bg', 'surface'] as const)
        expect(
          contrastRatio(tokens.color[mode].action, tokens.color[mode][surface]),
          `${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });
});
