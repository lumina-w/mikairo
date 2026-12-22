import { Toaster } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { useToasterPlacement } from '@/app/layout/toaster-placement';

/** The root of every route: the screen plus the library Toaster, rendered once for the whole app. */
export function AppRoot() {
  const { t } = useTranslation('common');
  const placement = useToasterPlacement((state) => state.placement);
  return (
    <>
      <Outlet />
      <Toaster
        label={t('toaster.label')}
        dismissLabel={t('toaster.dismiss')}
        placement={placement}
      />
    </>
  );
}
