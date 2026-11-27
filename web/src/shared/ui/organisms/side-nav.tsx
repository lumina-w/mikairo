import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Isotype, Logo } from '@/shared/ui/atoms/logo';
import { env } from '@/app/env/env';
import { sideNavPrimary, sideNavSecondary, type NavItem } from '@/shared/ui/organisms/nav-items';

function SideItem({ item }: { item: NavItem }) {
  const { t } = useTranslation('common');
  const Icon = item.icon;
  const label = t(item.labelKey);
  return (
    <li>
      <NavLink
        to={item.to}
        title={label}
        className={({ isActive }) =>
          cn(
            'flex min-h-tap items-center justify-center gap-3 rounded-control text-sm focus-visible:outline-2 focus-visible:outline-primary lg:justify-start lg:px-3',
            isActive
              ? 'bg-primary-soft font-semibold text-primary-soft-text'
              : 'font-medium text-ink-2 hover:bg-sunken',
          )
        }
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
        {/* Rail (768 to 1023 px): the label stays for screen readers only. */}
        <span className="sr-only lg:not-sr-only">{label}</span>
      </NavLink>
    </li>
  );
}

/** SideRail (768 to 1023 px, icons only) and Sidebar (1024 px and up, with labels). */
export function SideNav() {
  const { t } = useTranslation('common');
  return (
    <nav
      aria-label={t('a11y.mainNav')}
      className="sticky top-0 hidden h-dvh w-rail flex-none flex-col gap-6 border-r border-border bg-surface px-3 py-5 md:flex lg:w-sidebar lg:px-4"
    >
      <div className="flex min-h-tap items-center justify-center lg:justify-start lg:px-2">
        <span className="lg:hidden">
          <Isotype size={26} title={env.appName} />
        </span>
        <span className="hidden lg:block">
          <Logo />
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {sideNavPrimary.map((item) => (
          <SideItem key={item.to} item={item} />
        ))}
      </ul>
      <hr className="border-border" />
      <ul className="flex flex-col gap-1">
        {sideNavSecondary.map((item) => (
          <SideItem key={item.to} item={item} />
        ))}
      </ul>
    </nav>
  );
}
