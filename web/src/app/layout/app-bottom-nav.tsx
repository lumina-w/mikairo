import { BottomNav, Dialog, NavItem, Stack } from '@mikairo/ui';
import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { bottomNav, moreNav } from '@/shared/ui/organisms/nav-items';

/** The same match as a NavLink: the page itself or one below it. */
function isCurrent(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** Mobile navigation below 768 px; "More" opens a dialog with the secondary destinations. */
export function AppBottomNav() {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreNav.some((item) => pathname.startsWith(item.to));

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
        <Stack as="ul" gap={1} aria-label={t('a11y.moreNav')}>
          {moreNav.map((item) => (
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
          ))}
        </Stack>
      </Dialog>
    </>
  );
}
