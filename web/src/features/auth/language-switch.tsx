import { SegmentedControl } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';

/** The language of the screens before signing in, before the account's language is known. */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation('auth');
  return (
    <SegmentedControl
      aria-label={t('ui.language')}
      size="sm"
      value={i18n.language === 'en' ? 'en' : 'es'}
      onValueChange={(value) => void i18n.changeLanguage(value)}
      options={[
        { value: 'es', label: 'ES', ariaLabel: 'Español', lang: 'es' },
        { value: 'en', label: 'EN', ariaLabel: 'English', lang: 'en' },
      ]}
    />
  );
}
