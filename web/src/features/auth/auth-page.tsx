import { AuthTemplate } from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';

/**
 * Every screen before signing in: the library's AuthTemplate with the product name, the tagline
 * and the tab title. Toasts go to the one Toaster of the app root.
 */
export function AuthPage({
  banner,
  children,
  footer,
  subtitle,
  title,
}: {
  banner?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  subtitle: string;
  title: string;
}) {
  const { t } = useTranslation(['common', 'auth']);
  return (
    <>
      <AuthTemplate
        banner={banner}
        documentTitle={t('pageTitle', { page: title })}
        footer={footer}
        mainId="main"
        productName={env.appName}
        subtitle={subtitle}
        tagline={t('app.tagline')}
        title={title}
      >
        {children}
      </AuthTemplate>
    </>
  );
}
