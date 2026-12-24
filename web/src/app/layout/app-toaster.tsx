import { Toaster } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useToasterPlacement } from '@/app/layout/toaster-placement';

/** The library Toaster, rendered once for the whole app where the layout places it. */
export function AppToaster() {
  const { t } = useTranslation('common');
  const placement = useToasterPlacement((state) => state.placement);
  return (
    <Toaster label={t('toaster.label')} dismissLabel={t('toaster.dismiss')} placement={placement} />
  );
}
