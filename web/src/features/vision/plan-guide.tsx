import { DetailTable, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';

const ROWS = ['main', 'quarter', 'month', 'half', 'progress'] as const;
const NOTES = ['order', 'missing', 'filters'] as const;

/** How to read the Quarter view: what each kind of objective is and the order of the list. */
export function PlanGuide() {
  const { t } = useTranslation('vision');
  return (
    <Stack gap={3}>
      <Text as="p" variant="bodySm">
        {t('plan.guide.intro')}
      </Text>
      <DetailTable
        caption={t('plan.guide.title')}
        columns={[
          { id: 'what', header: t('plan.guide.what'), tone: 'strong', width: 'medium' },
          { id: 'how', header: t('plan.guide.how'), tone: 'muted' },
        ]}
        rows={ROWS.map((id) => ({
          id,
          cells: { what: t(`plan.guide.${id}.title`), how: t(`plan.guide.${id}.body`) },
        }))}
      />
      {NOTES.map((note) => (
        <Text as="p" key={note} tone="muted" variant="caption">
          {t(`plan.guide.notes.${note}`)}
        </Text>
      ))}
    </Stack>
  );
}
