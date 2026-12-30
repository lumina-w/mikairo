import { BottomSheet, Stack } from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { HabitDetailDialog } from '@/features/today/detail/habit-detail-dialog';
import { useHabitDay } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { LocalDate } from '@/shared/lib/dates';

/** A habit on one day, as Calendar opens it. */
export interface OpenHabit {
  id: string;
  title: string;
  day: LocalDate;
}

const nothing = () => undefined;

function LoadedDetail({
  item,
  day,
  today,
  onClose,
}: {
  item: TodayHabit;
  day: LocalDate;
  today: LocalDate;
  onClose: () => void;
}) {
  const when = day === today ? 'today' : day < today ? 'past' : 'later';
  const habitDay = useHabitDay({ item, day, when, onServing: nothing, onOpenSheet: nothing });
  return (
    <HabitDetailDialog
      readOnly
      item={item}
      day={day}
      when={when}
      habitDay={habitDay}
      onClose={onClose}
    />
  );
}

/** The detail of Today of a habit on any day, only to look at: Calendar shows, Today logs. */
export function CalendarHabitDetail({
  open: { id, title, day },
  today,
  onClose,
}: {
  open: OpenHabit;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t } = useTranslation('today');
  const line = useQuery({
    queryKey: queryKeys.views.dayHabit(day, id),
    queryFn: () =>
      unwrap(api.GET('/calendar/days/{date}/habits/{id}', { params: { path: { date: day, id } } })),
  });
  if (line.data) return <LoadedDetail item={line.data} day={day} today={today} onClose={onClose} />;
  return (
    <BottomSheet open title={title} closeLabel={t('detail.close')} onClose={onClose}>
      <Stack>
        <DetailPanel
          loading={line.isPending}
          error={line.error}
          onRetry={() => void line.refetch()}
        >
          {null}
        </DetailPanel>
      </Stack>
    </BottomSheet>
  );
}
