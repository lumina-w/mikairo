import { CollapsibleSection, type CollapsibleSectionProps } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type TodaySectionId, useSectionOpen } from '@/features/today/section-state';

/** How many items a section always shows: four cards, or three rows of any other kind. */
const LIMIT: Record<TodaySectionId, number> = {
  blocks: 4,
  build: 4,
  quit: 4,
  savings: 3,
  tasks: 3,
};

/** A section of Today: it shows its first items and the person opens the rest in place. */
export function TodaySection({
  id,
  showAll = false,
  ...section
}: Pick<CollapsibleSectionProps, 'action' | 'empty' | 'gap' | 'groups' | 'progress' | 'title'> & {
  id: TodaySectionId;
  /** Shows everything with no button, such as the results of a filter. */
  showAll?: boolean;
}) {
  const { t } = useTranslation('today');
  const [open, setOpen] = useSectionOpen(id);
  return (
    <CollapsibleSection
      {...section}
      {...(showAll ? {} : { limit: LIMIT[id] })}
      columns={2}
      open={open}
      onOpenChange={setOpen}
      moreLabel={(count) => t('sections.more', { count })}
      lessLabel={t('sections.less')}
    />
  );
}
