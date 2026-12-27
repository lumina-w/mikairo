import { readFileSync } from 'node:fs';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarSync, CalendarX2, RefreshCw, Unlink } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { Banner, type BannerTone } from '@/components/molecules/banner';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const required = {
  title: 'Saved',
  action: <Button icon={RefreshCw}>Retry</Button>,
  dismissLabel: 'Dismiss',
};

describe('Banner', () => {
  it('renders on the server as a polite status with its title and body', () => {
    const html = renderToStaticMarkup(<Banner {...required}>It shows on Today.</Banner>);
    expect(html).toContain('role="status"');
    expect(html).toContain('Saved');
    expect(html).toContain('It shows on Today.');
  });

  it('fills its container up to 400 px, shrinks with it, and is never under 128 px high with an action', () => {
    render(<Banner {...required}>It shows on Today.</Banner>);
    expect(screen.getByRole('status')).toHaveClass(
      'w-full',
      'max-w-(--mk-size-banner)',
      'min-w-0',
      'min-h-32',
      'items-start',
    );
  });

  it('leaves no empty space without an action', () => {
    render(
      <Banner title="You are offline" action={null}>
        It syncs when you connect.
      </Banner>,
    );
    const banner = screen.getByRole('status');
    expect(banner).not.toHaveClass('min-h-32');
    const text = screen.getByText('It syncs when you connect.');
    expect(text.nextElementSibling).toBeNull();
  });

  it.each<[BannerTone, string]>([
    ['info', 'status'],
    ['success', 'status'],
    ['warning', 'status'],
    ['error', 'alert'],
  ])('gives the %s tone the %s role and its own icon', (tone, role) => {
    render(
      <Banner {...required} tone={tone}>
        Message
      </Banner>,
    );
    const banner = screen.getByRole(role);
    expect(banner).toHaveAttribute('data-tone', tone);
    expect(banner.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('announces an error at once and the other tones politely, without moving the focus (WCAG 4.1.3)', () => {
    const { rerender } = render(
      <Banner {...required} tone="error">
        Sync failed.
      </Banner>,
    );
    expect(screen.getByRole('alert')).not.toContainElement(document.activeElement as HTMLElement);
    rerender(
      <Banner {...required} tone="warning">
        Access expires soon.
      </Banner>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Access expires soon.');
    expect(document.body).toHaveFocus();
  });

  it('uses a different icon for each tone, so colour is not the only cue (WCAG 1.4.1)', () => {
    const icons = (['info', 'success', 'warning', 'error'] as const).map((tone) => {
      const { container, unmount } = render(
        <Banner {...required} tone={tone}>
          Message
        </Banner>,
      );
      const icon = container.querySelector('svg')?.getAttribute('class') ?? '';
      unmount();
      return icon.split(' ').find((name) => name.startsWith('lucide-') && name !== 'lucide-icon');
    });
    expect(new Set(icons).size).toBe(4);
  });

  it('renders the action the product passes', () => {
    render(
      <Banner {...required} tone="error" title="Sync failed">
        Try again in a few minutes.
      </Banner>,
    );
    expect(screen.getByRole('alert')).toContainElement(
      screen.getByRole('button', { name: 'Retry' }),
    );
  });

  it('always shows the title, the body, the action and a named close button (WCAG 4.1.2)', () => {
    render(<Banner {...required}>It shows on Today.</Banner>);
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Saved');
    expect(banner).toHaveTextContent('It shows on Today.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeVisible();
  });

  it('fades out when dismissed, then calls onDismiss and renders nothing', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Banner {...required} onDismiss={onDismiss}>
        Early access ends soon.
      </Banner>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByRole('status')).toHaveClass('opacity-0');
    expect(onDismiss).not.toHaveBeenCalled();
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps its text at 4.5:1 on every tone surface, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const surface of [
        'info-subtle',
        'success-subtle',
        'warning-subtle',
        'danger-subtle',
      ] as const)
        expect(
          contrastRatio(tokens.color[mode].fg, tokens.color[mode][surface]),
          `fg on ${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps its close button 44 px square (WCAG 2.5.8)', () => {
    render(<Banner {...required}>Early access ends soon.</Banner>);
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveClass('size-tap');
  });

  it('only fades under reduced motion, and leaves at once (WCAG 2.3.3)', () => {
    render(<Banner {...required}>Early access ends soon.</Banner>);
    expect(screen.getByRole('status')).toHaveClass('animate-fade-in', 'duration-base');
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const reduced = theme.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';
    expect(reduced).toMatch(
      /\.animate-fade-in \{\s*animation: fade-in var\(--mk-motion-reduced-fade\) linear;/,
    );
    const tokenCss = readFileSync('src/styles/tokens.css', 'utf8');
    const reducedTokens = tokenCss.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';
    expect(reducedTokens).toContain('--mk-motion-duration-base: 0ms;');
  });

  it('can be dismissed from the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Banner {...required} onDismiss={onDismiss}>
        Early access ends soon.
      </Banner>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('runs its action with Enter (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <Banner
        {...required}
        action={
          <Button icon={RefreshCw} onClick={onRetry}>
            Retry
          </Button>
        }
      >
        Early access ends soon.
      </Banner>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hands the focus to the control before it when the close button leaves at the end (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Banner {...required}>Early access ends soon.</Banner>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(screen.queryByText('Early access ends soon.')).toBeNull());
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
  });

  it('hands the focus to the next control when the close button leaves, and keeps one fade (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <>
        <Banner {...required} onDismiss={first}>
          Early access ends soon.
        </Banner>
        <button type="button">Next</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    rerender(
      <>
        <Banner {...required} onDismiss={second}>
          Early access ends soon.
        </Banner>
        <button type="button">Next</button>
      </>,
    );
    await waitFor(() => expect(second).toHaveBeenCalledTimes(1));
    expect(first).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });

  it('has no close button without dismissLabel, and stays (WCAG 4.1.2)', () => {
    render(
      <Banner title="You are offline" action={null}>
        It syncs when you connect.
      </Banner>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('You are offline');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('rejects onDismiss without dismissLabel at the type level', () => {
    const props = { title: 'Saved', action: null, children: 'Body', onDismiss: () => undefined };
    // @ts-expect-error A banner that closes needs the name of its close button.
    const banner = <Banner {...props} />;
    expect(banner).toBeTruthy();
  });

  it('leads with the icon the product passes instead of the tone icon (WCAG 1.4.1)', () => {
    const { container } = render(
      <Banner {...required} tone="warning" icon={CalendarX2}>
        The series is gone.
      </Banner>,
    );
    const name = container.querySelector('svg')?.getAttribute('class') ?? '';
    expect(name).toMatch(/lucide-calendar-x/);
    expect(name).not.toMatch(/triangle/);
  });

  it('lays several actions in a row that wraps, each reachable by Tab (WCAG 1.4.10, 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <Banner
        tone="warning"
        icon={CalendarX2}
        title="The block of Reading no longer exists"
        action={
          <>
            <Button size="sm" icon={CalendarSync}>
              Link to another series
            </Button>
            <Button variant="secondary" size="sm" icon={Unlink}>
              Make it free
            </Button>
            <Button variant="ghost" size="sm">
              Archive
            </Button>
          </>
        }
      >
        Choose what to do.
      </Banner>,
    );
    const relink = screen.getByRole('button', { name: 'Link to another series' });
    expect(relink.parentElement).toHaveClass('flex', 'flex-wrap', 'gap-inline');
    await user.tab();
    expect(relink).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Make it free' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Archive' })).toHaveFocus();
  });
});
