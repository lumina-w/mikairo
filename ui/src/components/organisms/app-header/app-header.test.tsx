import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppHeader, type AppHeaderLayout } from '@/components/organisms/app-header';

function renderHeader(layout?: AppHeaderLayout, timer = false) {
  return render(
    <AppHeader
      heading="Week 51"
      subheading="15 to 21 December"
      productName="Mi Kairo"
      layout={layout}
      timer={timer ? <a href="/sessions/active">Focus 12:05</a> : undefined}
    >
      <a href="/notifications">Notifications</a>
      <span>120 coins</span>
    </AppHeader>,
  );
}

describe('AppHeader', () => {
  it('is the banner with the week and its dates', () => {
    renderHeader();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Week 51')).toBeInTheDocument();
    expect(within(header).getByText('15 to 21 December')).toBeInTheDocument();
  });

  it('shows the named mark and stacks the lines on a phone', () => {
    renderHeader('mobile');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('img', { name: 'Mi Kairo' })).toBeVisible();
    expect(header.className).toContain('h-header');
    expect(header.querySelector('[data-part="week"]')?.className).toContain('flex-col');
  });

  it('drops the mark and adds the border on a desktop', () => {
    renderHeader('desktop');
    const header = screen.getByRole('banner');
    expect(header.className).toContain('h-header-lg');
    expect(header.className).toContain('border-b');
    expect(within(header).getByRole('img', { name: 'Mi Kairo' }).className).toContain('hidden');
    expect(header.querySelector('[data-part="week"]')?.className).toContain('items-baseline');
  });

  it('switches by the screen width by default', () => {
    renderHeader();
    const header = screen.getByRole('banner');
    expect(header).toHaveAttribute('data-layout', 'responsive');
    expect(header.className).toContain('md:h-header-lg');
  });

  it('holds the timer from 1024 px only, before the controls', () => {
    renderHeader('responsive', true);
    const timer = screen.getByRole('banner').querySelector('[data-part="timer"]');
    expect(timer?.className).toContain('lg:flex');
    expect(timer?.className).toContain('hidden');
  });

  it('reaches the timer and the controls in order with Tab', async () => {
    renderHeader('desktop', true);
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Focus 12:05' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveFocus();
  });

  it('leaves the second line out without dates', () => {
    render(
      <AppHeader heading="Week 51" productName="Mi Kairo">
        {null}
      </AppHeader>,
    );
    expect(screen.getByRole('banner').querySelectorAll('[data-part="week"] p')).toHaveLength(1);
  });
});
