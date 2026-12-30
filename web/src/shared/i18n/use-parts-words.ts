import type { PartsWords } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';

/** The words of what the library splits in parts: a long list, or a dialog that does not fit. */
export function usePartsWords(): PartsWords {
  const { t } = useTranslation('common');
  return {
    name: t('parts.name'),
    status: (part, parts) => t('parts.status', { part, parts }),
    pageLabel: (part) => t('parts.page', { part }),
    previousLabel: t('parts.previous'),
    nextLabel: t('parts.next'),
    firstPageReason: t('parts.first'),
    lastPageReason: t('parts.last'),
  };
}
