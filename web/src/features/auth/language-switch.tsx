import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';

/** "Idioma: Español. Cambiar" before the account language is known. */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation('auth');
  const current = i18n.language === 'en' ? 'en' : 'es';
  const name = current === 'es' ? 'Español' : 'English';
  return (
    <Button
      variant="ghost"
      size={40}
      lang={current}
      onClick={() => void i18n.changeLanguage(current === 'es' ? 'en' : 'es')}
    >
      {t('login.language', { lang: name })}
    </Button>
  );
}
