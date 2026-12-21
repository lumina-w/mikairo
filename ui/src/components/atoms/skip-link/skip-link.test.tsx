import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { SkipLink } from '@/components/atoms/skip-link';

function Shell({ focusable = true }: { focusable?: boolean }) {
  return (
    <>
      <SkipLink targetId="main">Skip to content</SkipLink>
      <button type="button">Sync</button>
      <main id="main" tabIndex={focusable ? -1 : undefined}>
        <button type="button">Start</button>
      </main>
    </>
  );
}

afterEach(() => {
  window.location.hash = '';
});

describe('SkipLink', () => {
  it('is a link named by its text that points at the target id', () => {
    render(<SkipLink targetId="main">Skip to content</SkipLink>);
    const link = screen.getByRole('link', { name: 'Skip to content' });
    expect(link).toHaveAttribute('href', '#main');
    expect(link.tagName).toBe('A');
  });

  it('stays out of sight until it has the focus, then shows over the top corner', () => {
    render(<SkipLink targetId="main">Skip to content</SkipLink>);
    const link = screen.getByRole('link');
    for (const name of [
      'not-focus:sr-only',
      'fixed',
      'top-2',
      'start-2',
      'z-(--mk-z-index-tooltip)',
    ])
      expect(link.className).toContain(name);
    expect(link).not.toHaveAttribute('data-visible');
  });

  it('keeps a 44 px target and the action fill in every mode', () => {
    const { rerender } = render(<SkipLink targetId="main">Skip to content</SkipLink>);
    for (const visible of [false, true]) {
      rerender(
        <SkipLink targetId="main" visible={visible}>
          Skip to content
        </SkipLink>,
      );
      const link = screen.getByRole('link');
      for (const name of ['min-h-tap', 'bg-action', 'text-on-action', 'rounded-control'])
        expect(link.className).toContain(name);
    }
  });

  it('shows at rest in the flow when visible', () => {
    render(
      <SkipLink targetId="main" visible>
        Skip to content
      </SkipLink>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('data-visible', 'true');
    expect(link.className).not.toContain('sr-only');
    expect(link.className).not.toContain('fixed');
  });

  it('is the first stop of the keyboard', async () => {
    const user = userEvent.setup();
    render(<Shell />);
    await user.tab();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
  });

  it('moves the focus into the target on Enter, so the next Tab goes on from there', async () => {
    const user = userEvent.setup();
    render(<Shell />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('main')).toHaveFocus();
    expect(window.location.hash).toBe('');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus();
  });

  it('leaves the jump to the browser when the target cannot take the focus', () => {
    render(<Shell focusable={false} />);
    const link = screen.getByRole('link');
    const allowed = fireEvent.click(link);
    expect(allowed).toBe(true);
    expect(screen.getByRole('main')).not.toHaveFocus();
  });

  it('leaves the jump to the browser when no element has the id', () => {
    render(<SkipLink targetId="missing">Skip to content</SkipLink>);
    expect(fireEvent.click(screen.getByRole('link'))).toBe(true);
  });

  it('cancels the jump once the focus moved', () => {
    render(<Shell />);
    expect(fireEvent.click(screen.getByRole('link'))).toBe(false);
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('darkens the fill on hover with the shared control transition', () => {
    render(<SkipLink targetId="main">Skip to content</SkipLink>);
    const link = screen.getByRole('link');
    expect(link.className).toContain('hover:bg-action-hover');
    expect(link.className).toContain('transition-control');
  });

  it('requires its text and its target', () => {
    // @ts-expect-error The text is the accessible name.
    render(<SkipLink targetId="main" />);
    // @ts-expect-error The target id is required.
    render(<SkipLink>Skip to content</SkipLink>);
  });
});
