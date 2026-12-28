import { NavItem, SideNav } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { env } from '@/app/env/env';
import { isCurrent } from '@/app/layout/nav-current';
import { navGroups, navSecondary, type NavItem as NavEntry } from '@/app/layout/nav-items';

/** The rail at tablet width and a collapsible sidebar on desktop. */
export function AppSideNav() {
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
      groups={navGroups.map((group) => ({
        label: t(group.labelKey),
        items: group.items.map(item),
      }))}
      secondary={navSecondary.map(item)}
    />
  );
}
