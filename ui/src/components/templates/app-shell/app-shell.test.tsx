import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppShell, type AppShellLayout } from '@/components/templates/app-shell';

function renderShell(layout?: AppShellLayout, withTimer = false) {
  return render(
    <AppShell
      layout={layout}
      sideNav={
        <nav aria-label="Side">
          <a href="/today">Today side</a>
        </nav>
      }
      header={
        <header>
          <a href="/notifications">Notifications</a>
        </header>
      }
      bottomNav={
        <nav aria-label="Bottom">
          <a href="/today">Today bottom</a>
        </nav>
      }
      miniTimer={withTimer ? <a href="/sessions/active">Read 12:05</a> : undefined}
      overlays={<div role="status">Saved</div>}
    >
      <h1>Today</h1>
    </AppShell>,
  );
}

describe('AppShell', () => {
  it('puts the content in the main landmark (WCAG 1.3.1, 2.4.1)', () => {
    renderShell();
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByRole('heading', { name: 'Today' })).toBeInTheDocument();
  });

  it('keeps the tab order: side nav, header, content, bottom nav (WCAG 1.3.2, 2.4.3)', async () => {
    renderShell('responsive');
    const order = ['Today side', 'Notifications', 'Today bottom'];
    for (const name of order) {
      await userEvent.tab();
      expect(document.activeElement).toHaveTextContent(name);
    }
  });

  it('shows the bottom nav and hides the side nav on a phone (WCAG 1.4.10)', () => {
    const { container } = renderShell('mobile');
    expect(container.querySelector('[data-part="side"]')?.className).toContain('hidden');
    expect(container.querySelector('[data-part="bottom"]')?.className).not.toContain('hidden');
  });

  it('shows the side nav and hides the bottom nav on a desktop', () => {
    const { container } = renderShell('desktop');
    expect(container.querySelector('[data-part="side"]')?.className).toContain('flex');
    expect(container.querySelector('[data-part="bottom"]')?.className).toContain('hidden');
  });

  it('floats the mini timer over the bottom nav and leaves room for it below 768 px (WCAG 2.4.11)', () => {
    const { container } = renderShell('responsive', true);
    const timer = container.querySelector('[data-part="mini-timer"]');
    expect(timer?.className).toContain('fixed');
    expect(timer?.className).toContain('bottom-[calc(var(--spacing-nav)');
    expect(screen.getByRole('main').className).toContain('--mk-size-mini-timer');
  });

  it('keeps the mini timer floating beside the rail until the header holds it (WCAG 2.4.11)', () => {
    const { container } = renderShell('responsive', true);
    const timer = container.querySelector('[data-part="mini-timer"]');
    expect(timer?.className).not.toContain('md:hidden');
    expect(timer?.className).toContain('md:start-[calc(var(--spacing-rail)');
    expect(timer?.className).toContain('lg:hidden');
    expect(screen.getByRole('main').className).toContain(
      'md:pb-[calc(var(--mk-size-mini-timer)+var(--mk-space-8))] lg:pb-6',
    );
  });

  it('never floats the mini timer on the desktop layout', () => {
    const { container } = renderShell('desktop', true);
    expect(container.querySelector('[data-part="mini-timer"]')?.className).toContain('hidden');
  });

  it('is as tall as the window from 768 px for a page that scrolls its own content', () => {
    const { container } = renderShell();
    expect(container.querySelector('[data-layout]')).toHaveClass(
      'md:has-data-[scroll=content]:h-dvh',
    );
    expect(screen.getByRole('main')).toHaveClass('md:has-data-[scroll=content]:min-h-0');
  });

  it('takes another id for the main landmark', () => {
    render(
      <AppShell mainId="content" sideNav={null} header={null} bottomNav={null}>
        <p>Body</p>
      </AppShell>,
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'content');
  });
});
