import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppHeader, type AppHeaderLayout } from '@/components/organisms/app-header';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

/** `header-bg` is translucent: flatten it over the page background behind the bar. */
function over(top: string, below: string) {
  const channel = (hex: string, index: number) =>
    parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  const alpha = top.length === 9 ? channel(top, 3) / 255 : 1;
  const mixed = [0, 1, 2].map((index) =>
    Math.round(channel(top, index) * alpha + channel(below, index) * (1 - alpha))
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`;
}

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
  it('is the banner with the week and its dates (WCAG 1.3.1)', () => {
    renderHeader();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Week 51')).toBeInTheDocument();
    expect(within(header).getByText('15 to 21 December')).toBeInTheDocument();
  });

  it('shows the named mark and stacks the lines on a phone (WCAG 1.1.1)', () => {
    renderHeader('mobile');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('img', { name: 'Mi Kairo' })).toBeVisible();
    expect(header.className).toContain('h-header');
    expect(header.querySelector('[data-part="lines"]')?.className).toContain('flex-col');
  });

  it('drops the mark and adds the border on a desktop', () => {
    renderHeader('desktop');
    const header = screen.getByRole('banner');
    expect(header.className).toContain('h-header-lg');
    expect(header.className).toContain('border-b');
    expect(within(header).getByRole('img', { name: 'Mi Kairo' }).className).toContain('hidden');
    expect(header.querySelector('[data-part="lines"]')?.className).toContain('items-baseline');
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

  it('reaches the timer and the controls in order with Tab (WCAG 1.3.2)', async () => {
    renderHeader('desktop', true);
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Focus 12:05' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveFocus();
  });

  it('never cuts the week below 768 px: the lines show whole or leave together', () => {
    renderHeader('responsive', true);
    const week = screen.getByRole('banner').querySelector('[data-part="week"]');
    expect(week).toHaveClass('h-10', 'flex-wrap', 'overflow-hidden', 'md:flex-nowrap');
    // The strut opens the first line, so lines that do not fit beside it wrap out of the box.
    expect(week?.firstElementChild).toHaveAttribute('data-part', 'week-strut');
    expect(week?.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(week?.firstElementChild).toHaveClass('h-full', 'md:hidden');
    // Both stay in the page for a screen reader.
    expect(screen.getByText('Week 51')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('15 to 21 December')).toHaveClass('w-0', 'min-w-full', 'truncate');
  });

  it('truncates the dates and drops the timer below 1024 px, so the bar fits 320 px (WCAG 1.4.10)', () => {
    renderHeader('responsive', true);
    const header = screen.getByRole('banner');
    expect(header.querySelector('[data-part="week"] p:last-child')).toHaveClass('truncate');
    expect(header.querySelector('[data-part="week"]')).toHaveClass('min-w-0');
    expect(header.querySelector('[data-part="timer"]')).toHaveClass('hidden', 'lg:flex');
  });

  it('keeps the week and the dates at 4.5:1 on header-bg and surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      const backgrounds = {
        'header-bg': over(color['header-bg'], color.bg),
        surface: color.surface,
      };
      for (const text of ['fg', 'fg-muted'] as const)
        for (const [name, background] of Object.entries(backgrounds))
          expect(
            contrastRatio(color[text], background),
            `${text} on ${name} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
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
