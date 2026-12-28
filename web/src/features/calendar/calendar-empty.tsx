import { Button, EmptyState } from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

/** What Calendar says when the week or the month has no scheduled habit. */
export function CalendarEmpty({ period }: { period: 'week' | 'month' }) {
  const { t } = useTranslation('calendar');
  const navigate = useNavigate();
  return (
    <EmptyState
      illustration="empty-today"
      title={t(`empty.${period}`)}
      action={
        <Button type="button" icon={Plus} onClick={() => void navigate('/habits/new')}>
          {t('empty.action')}
        </Button>
      }
    >
      {t('empty.body')}
    </EmptyState>
  );
}
