import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarCheck, Ellipsis, Target } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { NavItem } from '@/components/molecules/nav-item';
import { BottomNav } from '@/components/organisms/bottom-nav';

function renderNav(onMore = () => undefined) {
  return render(
    <BottomNav label="Main">
      <NavItem href="/today" icon={CalendarCheck} label="Today" current />
      <NavItem href="/goals" icon={Target} label="Goals" />
      <NavItem icon={Ellipsis} label="More" expanded={false} onClick={onMore} />
    </BottomNav>,
  );
}

describe('BottomNav', () => {
  it('is a named navigation landmark with a list of its items', () => {
    renderNav();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const list = within(nav).getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });

  it('gives its items the bar layout in equal columns', () => {
    renderNav();
    const today = screen.getByRole('link', { name: 'Today' });
    expect(today).toHaveAttribute('data-layout', 'bar');
    expect(today).toHaveAttribute('aria-current', 'page');
    expect(today.closest('li')?.className).toContain('flex-1');
  });

  it('is 84 px high over the safe area, with a top border', () => {
    renderNav();
    const nav = screen.getByRole('navigation');
    expect(nav.className).toContain('min-h-nav');
    expect(nav.className).toContain('safe-area-inset-bottom');
    expect(nav.className).toContain('border-t');
  });

  it('runs More, which says it opens a dialog', async () => {
    const onMore = vi.fn();
    renderNav(onMore);
    const more = screen.getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(more);
    expect(onMore).toHaveBeenCalledOnce();
  });

  it('reaches its items in order with Tab', async () => {
    renderNav();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Today' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Goals' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus();
  });
});
