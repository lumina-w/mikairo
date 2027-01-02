import { SectionMenu } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';

/**
 * The menu of the sections of an objective. The page gives them by the id of their titles, since
 * the title line has its actions before the menu and the library builds its own only after them.
 */
export function ObjectiveSectionMenu({
  sections,
}: {
  sections: readonly { key: string; label: string }[];
}) {
  const { t } = useTranslation('common');
  const reducedMotion = useReducedMotion();
  return (
    <SectionMenu
      label={t('actions.goToSection')}
      items={sections}
      onSelect={(key) => {
        const title = document.getElementById(key);
        if (!title) return;
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
        title.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' });
      }}
    />
  );
}
