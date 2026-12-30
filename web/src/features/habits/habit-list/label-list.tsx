import { ListRow, ListSection } from '@mikairo/ui';
import { Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Label } from '@/features/habits/habit-form/use-habit-form-data';

/** The person's labels, each opening its page (R23), the ones without habits included. */
export function LabelList({ labels }: { labels: readonly Label[] }) {
  const { t } = useTranslation('categories');
  if (labels.length === 0) return null;
  return (
    <ListSection title={t('labels.title')}>
      {labels.map((label, index) => (
        <ListRow
          key={label.id}
          as="li"
          asChild
          control="chevron"
          divider={index > 0}
          icon={Tag}
          title={label.name}
          value={t('labels.habits', { count: label.habits_count })}
        >
          <Link to={`/labels/${label.id}`} />
        </ListRow>
      ))}
    </ListSection>
  );
}
