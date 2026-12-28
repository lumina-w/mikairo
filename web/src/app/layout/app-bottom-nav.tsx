import { BottomNav, Dialog, Divider, NavItem, Stack, Text } from '@mikairo/ui';
import { MoreHorizontal } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { isCurrent } from '@/app/layout/nav-current';
import {
  bottomNav,
  moreGroups,
  navSecondary,
  type NavItem as NavEntry,
} from '@/app/layout/nav-items';

/** Mobile navigation below 768 px; "More" opens a dialog with the secondary destinations. */
export function AppBottomNav() {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const groupId = useId();
  const moreActive = [...moreGroups.flatMap((group) => group.items), ...navSecondary].some((item) =>
    pathname.startsWith(item.to),
  );
  const row = (item: NavEntry) => (
    <Stack as="li" key={item.to}>
      <NavItem
        asChild
        layout="row"
        icon={item.icon}
        label={t(item.labelKey)}
        current={isCurrent(pathname, item.to)}
      >
        <Link to={item.to} onClick={() => setMoreOpen(false)} />
      </NavItem>
    </Stack>
  );

  return (
    <>
      <BottomNav label={t('a11y.mainNav')}>
        {bottomNav.map((item) => (
          <NavItem
            key={item.to}
            asChild
            icon={item.icon}
            label={t(item.labelKey)}
            current={isCurrent(pathname, item.to)}
          >
            <Link to={item.to} />
          </NavItem>
        ))}
        <NavItem
          icon={MoreHorizontal}
          label={t('nav.more')}
          current={moreActive}
          expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        />
      </BottomNav>
      <Dialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={t('more.title')}
        closeLabel={t('actions.close')}
      >
        <Stack gap={4}>
          {moreGroups.map((group) => (
            <Stack key={group.labelKey} gap={1}>
              <Text as="h3" id={`${groupId}-${group.labelKey}`} variant="eyebrow" tone="muted">
                {t(group.labelKey)}
              </Text>
              <Stack as="ul" gap={1} aria-labelledby={`${groupId}-${group.labelKey}`}>
                {group.items.map(row)}
              </Stack>
            </Stack>
          ))}
          <Divider />
          <Stack as="ul" gap={1} aria-label={t('a11y.moreNav')}>
            {navSecondary.map(row)}
          </Stack>
        </Stack>
      </Dialog>
    </>
  );
}
