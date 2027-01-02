import { DetailTable, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { formatPercent } from '@/shared/lib/format';

/** Made-up objectives: what each one has done of what it expected in the quarter. */
const EXAMPLE = {
  number: { value: 600_000, expected: 1_000_000 },
  tasks: { done: 2, total: 5 },
} as const;
const number = (EXAMPLE.number.value / EXAMPLE.number.expected) * 100;
const tasks = (EXAMPLE.tasks.done / EXAMPLE.tasks.total) * 100;
const NOTES = ['colors', 'counts', 'blank', 'filters'] as const;

/** How to read the Year view and how each of its percentages is worked out, with an example. */
export function YearGuide() {
  const { t, i18n } = useTranslation('vision');
  const locale = i18n.language;
  const percent = (value: number) => formatPercent(value / 100, locale);
  const amount = new Intl.NumberFormat(locale);
  const row = (id: 'area' | 'number' | 'tasks' | 'year', example: string) => ({
    id,
    cells: {
      what: t(`yearGrid.guide.${id}.title`),
      how: t(`yearGrid.guide.${id}.body`),
      example,
    },
  });
  return (
    <Stack gap={3}>
      <Text as="p" variant="bodySm">
        {t('yearGrid.guide.intro')}
      </Text>
      <DetailTable
        caption={t('yearGrid.guide.title')}
        columns={[
          { id: 'what', header: t('yearGrid.guide.columns.what'), tone: 'strong', width: 'medium' },
          { id: 'how', header: t('yearGrid.guide.columns.how'), tone: 'muted' },
          {
            id: 'example',
            header: t('yearGrid.guide.columns.example'),
            align: 'end',
            width: 'medium',
          },
        ]}
        rows={[
          row(
            'number',
            t('yearGrid.guide.number.example', {
              value: amount.format(EXAMPLE.number.value),
              expected: amount.format(EXAMPLE.number.expected),
              percent: percent(number),
            }),
          ),
          row(
            'tasks',
            t('yearGrid.guide.tasks.example', { ...EXAMPLE.tasks, percent: percent(tasks) }),
          ),
          row(
            'area',
            t('yearGrid.guide.area.example', {
              one: percent(number),
              other: percent(tasks),
              percent: percent((number + tasks) / 2),
            }),
          ),
          row('year', t('yearGrid.guide.year.example')),
        ]}
      />
      {NOTES.map((note) => (
        <Text as="p" key={note} tone="muted" variant="caption">
          {t(`yearGrid.guide.notes.${note}`)}
        </Text>
      ))}
    </Stack>
  );
}
