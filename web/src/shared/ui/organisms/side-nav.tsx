import { ChevronLeft, ChevronRight, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Isotype, Logo } from '@/shared/ui/atoms/logo';
import { IconButton } from '@/shared/ui/atoms/button';
import { env } from '@/app/env/env';
import { sideNavPrimary, sideNavSecondary, type NavItem } from '@/shared/ui/organisms/nav-items';

interface ProfileSummary {
  displayName: string;
  email: string;
}

function SideItem({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { t } = useTranslation('common');
  const Icon = item.icon;
  const label = t(item.labelKey);
  return (
    <li>
      <NavLink
        to={item.to}
        title={collapsed ? label : undefined}
        aria-label={collapsed ? label : undefined}
        className={({ isActive }) =>
          cn(
            'flex min-h-tap items-center justify-center gap-3 rounded-control text-sm focus-visible:outline-2 focus-visible:outline-primary lg:justify-start lg:px-3',
            collapsed && 'lg:justify-center lg:px-0',
            isActive
              ? 'bg-primary-soft font-semibold text-primary-soft-text'
              : 'font-medium text-ink-2 hover:bg-sunken',
          )
        }
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
        <span
          className={cn(
            'sr-only min-w-0 lg:not-sr-only lg:block lg:max-w-48 lg:overflow-hidden lg:whitespace-nowrap lg:transition-[max-width,opacity] lg:duration-300 lg:ease-kairo',
            collapsed && 'lg:max-w-0 lg:opacity-0',
          )}
        >
          {label}
        </span>
      </NavLink>
    </li>
  );
}

/** SideRail at tablet width and a collapsible Sidebar on desktop. */
export function SideNav({ profile }: { profile?: ProfileSummary }) {
  const { t } = useTranslation('common');
  const [collapsed, setCollapsed] = useState(false);
  const profileName = profile?.displayName || profile?.email.split('@')[0] || '';
  const profileLabel = profile ? `${t('sidebar.profile')}: ${profileName}` : '';

  return (
    <nav
      aria-label={t('a11y.mainNav')}
      className={cn(
        'sticky top-0 z-20 hidden h-dvh w-[4.5rem] flex-none flex-col gap-6 border-r border-border bg-surface px-3 py-5 transition-[width] duration-300 ease-kairo md:flex lg:px-4',
        collapsed ? 'lg:w-[4.5rem]' : 'lg:w-[15rem]',
      )}
      data-collapsed={collapsed}
    >
      {collapsed ? (
        <>
          <div className="flex min-h-tap items-center justify-center">
            <span className="md:inline-flex lg:hidden">
              <Isotype size={26} title={env.appName} />
            </span>
            <span className="hidden lg:inline-flex">
              <Isotype size={26} title={env.appName} />
            </span>
          </div>
          <div className="hidden justify-center lg:flex">
            <IconButton
              label={t('sidebar.expand')}
              title={t('sidebar.expand')}
              className="size-9"
              onClick={() => setCollapsed(false)}
            >
              <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          </div>
        </>
      ) : (
        <div className="flex min-h-tap items-center justify-center lg:justify-between">
          <span className="md:inline-flex lg:hidden">
            <Isotype size={26} title={env.appName} />
          </span>
          <span className="hidden lg:inline-flex">
            <Logo />
          </span>
          <IconButton
            label={t('sidebar.collapse')}
            title={t('sidebar.collapse')}
            className="hidden size-9 lg:inline-flex"
            onClick={() => setCollapsed(true)}
          >
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </div>
      )}
      <ul className="flex flex-col gap-1">
        {sideNavPrimary.map((item) => (
          <SideItem key={item.to} item={item} collapsed={collapsed} />
        ))}
      </ul>
      <hr className="border-border" />
      <ul className="flex flex-col gap-1">
        {sideNavSecondary.map((item) => (
          <SideItem key={item.to} item={item} collapsed={collapsed} />
        ))}
      </ul>
      {profile ? (
        <div className="mt-auto border-t border-border pt-4">
          <Link
            to="/settings"
            aria-label={collapsed ? profileLabel : undefined}
            title={collapsed ? profileLabel : undefined}
            className={cn(
              'flex min-h-tap items-center justify-center gap-3 rounded-control px-2 hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary lg:justify-start',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            <span className="flex size-9 flex-none items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
              <UserRound size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span
              className={cn(
                'sr-only min-w-0 lg:not-sr-only lg:flex lg:max-w-48 lg:flex-col lg:overflow-hidden lg:whitespace-nowrap lg:transition-[max-width,opacity] lg:duration-300 lg:ease-kairo',
                collapsed && 'lg:max-w-0 lg:opacity-0',
              )}
            >
              <span className="text-2xs font-medium text-ink-2">{t('sidebar.profile')}</span>
              <span className="truncate text-sm font-semibold text-ink">{profileName}</span>
              <span className="truncate text-2xs text-ink-2">{profile.email}</span>
            </span>
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
