import { PageTemplate, type PageTemplateProps } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationType, useNavigationType } from 'react-router';
import { shouldFocusHeading } from '@/app/routing/route-focus';

export interface MainPageProps extends Omit<
  PageTemplateProps,
  'description' | 'documentTitle' | 'focusTitle'
> {
  /** What the page is for, in one sentence; Today shows its date. */
  description: string;
}

/**
 * The frame of every page the navigation opens: PageTemplate with the description required, the
 * browser tab named after the page, the menu of its sections and the focus on the title after a navigation. `main-pages.test.tsx`
 * checks that each of those pages uses it and follows the page rules of PageTemplate.
 */
export function MainPage({ title, ...props }: MainPageProps) {
  const { t } = useTranslation('common');
  const arrival = useNavigationType();
  // Decided once: a tab that changes the address keeps the focus. The shell marks the navigation
  // after this renders, so the first link followed is known by its PUSH.
  const [focusTitle] = useState(() => shouldFocusHeading() || arrival === NavigationType.Push);
  return (
    <PageTemplate
      title={title}
      documentTitle={t('pageTitle', { page: title })}
      focusTitle={focusTitle}
      sectionMenuLabel={t('actions.goToSection')}
      {...props}
    />
  );
}
