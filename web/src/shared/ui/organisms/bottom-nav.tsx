import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { bottomNav, moreNav, type NavItem } from '@/shared/ui/organisms/nav-items';

function itemClass(active: boolean) {
  return cn(
    'flex min-h-tap flex-1 flex-col items-center justify-center gap-1 rounded-control text-2xs focus-visible:outline-2 focus-visible:outline-primary',
    active ? 'font-semibold text-primary-soft-text' : 'font-medium text-ink-2',
  );
}

function Pill({ item, active }: { item: Pick<NavItem, 'icon'>; active: boolean }) {
  const Icon = item.icon;
  return (
    <span
      className={cn(
        'flex h-7.5 w-14 items-center justify-center rounded-full',
        active && 'bg-primary-soft',
      )}
    >
      <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

/** Mobile navigation below 768 px; "More" opens a sheet with the secondary destinations. */
export function BottomNav() {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreNav.some((item) => pathname.startsWith(item.to));

  return (
    <nav
      aria-label={t('a11y.mainNav')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-2 pt-1.5 pb-[max(1.375rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="flex items-stretch gap-1">
        {bottomNav.map((item) => (
          <li key={item.to} className="flex flex-1">
            <NavLink to={item.to} className={({ isActive }) => itemClass(isActive)}>
              {({ isActive }) => (
                <>
                  <Pill item={item} active={isActive} />
                  {t(item.labelKey)}
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button
            type="button"
            className={itemClass(moreActive)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <Pill item={{ icon: MoreHorizontal }} active={moreActive} />
            {t('nav.more')}
          </button>
        </li>
      </ul>
      <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title={t('more.title')}>
        <nav aria-label={t('a11y.moreNav')}>
          <ul className="flex flex-col gap-1">
            {moreNav.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-tap items-center gap-3 rounded-control px-3 text-md focus-visible:outline-2 focus-visible:outline-primary',
                        isActive
                          ? 'bg-primary-soft font-semibold text-primary-soft-text'
                          : 'font-medium text-ink hover:bg-sunken',
                      )
                    }
                  >
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    {t(item.labelKey)}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </Dialog>
    </nav>
  );
}
