import { useTranslation } from 'react-i18next';

/** "Skip to content", visible on focus (accessibility spec: Shell tab order). */
export function SkipLink() {
  const { t } = useTranslation('common');
  return (
    <a
      href="#main"
      className="sr-only z-50 rounded-control bg-primary px-4 py-3 font-semibold text-primary-on focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {t('a11y.skipToContent')}
    </a>
  );
}
