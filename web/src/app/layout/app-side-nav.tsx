import { NavItem, SideNav } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { env } from '@/app/env/env';
import { isCurrent } from '@/app/layout/nav-current';
import {
  sideNavPrimary,
  sideNavSecondary,
  type NavItem as NavEntry,
} from '@/shared/ui/organisms/nav-items';

interface ProfileSummary {
  displayName: string;
  email: string;
}

/** The rail at tablet width and a collapsible sidebar on desktop, with the profile at its foot. */
export function AppSideNav({ profile }: { profile?: ProfileSummary }) {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const item = (entry: NavEntry) => (
    <NavItem
      key={entry.to}
      asChild
      icon={entry.icon}
      label={t(entry.labelKey)}
      current={isCurrent(pathname, entry.to)}
    >
      <Link to={entry.to} />
    </NavItem>
  );

  return (
    <SideNav
      label={t('a11y.mainNav')}
      productName={env.appName}
      collapse={{
        collapsed,
        onCollapsedChange: setCollapsed,
        collapseLabel: t('sidebar.collapse'),
        expandLabel: t('sidebar.expand'),
      }}
      profile={
        profile
          ? {
              link: <Link to="/settings" />,
              label: t('sidebar.profile'),
              name: profile.displayName || profile.email.split('@')[0] || '',
              detail: profile.email,
            }
          : undefined
      }
      secondary={sideNavSecondary.map(item)}
    >
      {sideNavPrimary.map(item)}
    </SideNav>
  );
}
