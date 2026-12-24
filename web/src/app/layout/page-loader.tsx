import { PageLoading } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';

/**
 * The app's one loading state, the library's PageLoading with its label translated. `whole` is
 * for the states shown before the AppShell renders (route hydration, the session check), where
 * the loader is the page's `main`.
 */
export function PageLoader({ whole = false }: { whole?: boolean }) {
  const { t } = useTranslation('common');
  return <PageLoading label={t('a11y.loading')} mainId={whole ? 'main' : undefined} />;
}
