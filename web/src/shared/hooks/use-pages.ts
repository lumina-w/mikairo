import type { PaginationProps } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * The page on screen of a history that is already whole on the device, with the props of its
 * Pagination, which shows nothing with a single page. A deleted row may take the last page away:
 * the one before it shows then.
 */
export function usePages<T>(rows: readonly T[], size: number, label: string) {
  const { t } = useTranslation('common');
  const [asked, setAsked] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(asked, pageCount);
  const pagination: PaginationProps = {
    label,
    page,
    pageCount,
    onPageChange: setAsked,
    pageLabel: (number) => t('pages.page', { page: number }),
    previousLabel: t('pages.previous'),
    nextLabel: t('pages.next'),
    firstPageReason: t('pages.first'),
    lastPageReason: t('pages.last'),
    status: t('pages.status', { page, pages: pageCount }),
  };
  return { shown: rows.slice((page - 1) * size, page * size), pagination, goTo: setAsked };
}
