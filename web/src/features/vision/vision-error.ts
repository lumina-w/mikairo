import { useTranslation } from 'react-i18next';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';

/** Why a write of the vision was refused, in the words of its rule when it has some. */
export function useVisionError() {
  const { t } = useTranslation('vision');
  return (error: unknown): string => {
    const known = isApiError(error) ? t(`errors.${error.code}`, { defaultValue: '' }) : '';
    return known || describeError(error);
  };
}
