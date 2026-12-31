import { Button, EmptyState } from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';

interface CalendarEmptyProps {
  period: 'week' | 'month';
  /** How many habits there are with nothing to show in it. */
  hidden?: number;
}

/** What Calendar says when the week or the month has no scheduled habit. */
export function CalendarEmpty({ period, hidden = 0 }: CalendarEmptyProps) {
  const { t } = useTranslation('calendar');
  const openForm = useOpenForm();
  return (
    <EmptyState
      illustration="empty-today"
      title={t(`empty.${period}`)}
      action={
        <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
          {t('empty.action')}
        </Button>
      }
    >
      {hidden > 0 ? t(`empty.hidden.${period}`, { count: hidden }) : t('empty.body')}
    </EmptyState>
  );
}
