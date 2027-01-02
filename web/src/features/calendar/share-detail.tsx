import { Dialog, PartsProvider, Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { countPeriod } from '@/features/calendar/period-model';
import { type ResultColumn, ResultTable, ShareFigure } from '@/features/calendar/result-table';
import { type ShareOf, type ShareTarget, shareText } from '@/features/calendar/share-text';
import type { LocalDate } from '@/shared/lib/dates';

/** The habits of the period by how much each one met of what it had to, with its figures under it. */
function totalColumns({ t, lines }: ShareOf): ResultColumn[] {
  const rows = lines.map((line) => ({ line, counts: countPeriod([line]) }));
  const of = (keep: (row: (typeof rows)[number]) => boolean) =>
    rows.filter(keep).map(({ line: { habit }, counts }) => ({
      habit,
      note: counts.closed > 0 ? t('calendar:share.result', { ...counts }) : undefined,
    }));
  return [
    {
      id: 'all',
      mark: { status: 'goal-met' },
      name: t('calendar:share.columns.all'),
      habits: of(({ counts }) => counts.closed > 0 && counts.met === counts.closed),
    },
    {
      id: 'part',
      mark: { status: 'in-progress' },
      name: t('calendar:share.columns.part'),
      habits: of(({ counts }) => counts.met > 0 && counts.met < counts.closed),
    },
    {
      id: 'nothing',
      mark: { status: 'missed' },
      name: t('calendar:share.columns.nothing'),
      habits: of(({ counts }) => counts.closed > 0 && counts.met === 0),
    },
    {
      id: 'to-come',
      mark: { status: 'pending' },
      name: t('calendar:share.columns.toCome'),
      habits: of(({ line, counts }) => line.occurs && counts.closed === 0),
    },
  ];
}

/** The habits behind the total of a week, of a month or of an area. */
export function TotalDialog({
  share,
  today,
  onClose,
}: {
  share: ShareTarget;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const of: ShareOf = { ...share, t, today, locale: i18n.language };
  const text = shareText(of);
  if (!text) return null;
  return (
    // One table that scrolls whole, never split in pages.
    <PartsProvider words={undefined}>
      <Dialog
        open
        onClose={onClose}
        title={text.title}
        size="2xl"
        closeLabel={t('calendar:day.close')}
      >
        <Stack gap={3}>
          <ShareFigure
            figure={text.figure}
            how={share.how ?? t('calendar:share.howWeek')}
            provisional={text.provisional}
          />
          <ResultTable caption={text.title} columns={totalColumns(of)} group={share.name} />
        </Stack>
      </Dialog>
    </PartsProvider>
  );
}
