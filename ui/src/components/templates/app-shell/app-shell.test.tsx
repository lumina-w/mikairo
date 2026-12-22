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
  it('puts the content in the main landmark', () => {
    renderShell();
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByRole('heading', { name: 'Today' })).toBeInTheDocument();
  });

  it('keeps the tab order: side nav, header, content, bottom nav', async () => {
    renderShell('responsive');
    const order = ['Today side', 'Notifications', 'Today bottom'];
    for (const name of order) {
      await userEvent.tab();
      expect(document.activeElement).toHaveTextContent(name);
    }
  });

  it('shows the bottom nav and hides the side nav on a phone', () => {
    const { container } = renderShell('mobile');
    expect(container.querySelector('[data-part="side"]')?.className).toContain('hidden');
    expect(container.querySelector('[data-part="bottom"]')?.className).not.toContain('hidden');
  });

  it('shows the side nav and hides the bottom nav on a desktop', () => {
    const { container } = renderShell('desktop');
    expect(container.querySelector('[data-part="side"]')?.className).toContain('flex');
    expect(container.querySelector('[data-part="bottom"]')?.className).toContain('hidden');
  });

  it('floats the mini timer over the bottom nav and leaves room for it below 768 px', () => {
    const { container } = renderShell('responsive', true);
    const timer = container.querySelector('[data-part="mini-timer"]');
    expect(timer?.className).toContain('fixed');
    expect(timer?.className).toContain('md:hidden');
    expect(screen.getByRole('main').className).toContain('--mk-size-mini-timer');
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
