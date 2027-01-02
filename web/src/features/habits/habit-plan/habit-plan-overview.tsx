import {
  BacklogItemRow,
  BacklogSummaryRow,
  Pagination,
  Stack,
  StageHeading,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { habitPlanPath } from '@/features/habits/habit-plan/habit-plan-path';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import { db } from '@/shared/offline/db';

// eslint-disable-next-line react-refresh/only-export-components -- Today imports it from here
export { habitPlanPath };

/**
 * The plan of a calendar habit to look at outside its page (flow 15): how much is done and its
 * pending items by stage, with a link to edit it in the habit.
 */
export function HabitPlanOverview({
  habit,
  online,
  as = 'div',
  pageSize = Infinity,
  onLeave,
}: {
  habit: { id: string; title: string };
  online: boolean;
  as?: 'div' | 'li';
  /** How many items a page lists, the next ones to do first; all of them at once by default. */
  pageSize?: number;
  /** Runs when the link to the habit is followed, such as to close the dialog it is in. */
  onLeave?: () => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const { data } = useBacklog(habit.id, online);
  const [page, setPage] = useState(1);
  // Items carried from one session's plan to the next (flow 16, step 8).
  const moved =
    useLiveQuery(async () => {
      const sessions = await db.focus_sessions.where('habit').equals(habit.id).primaryKeys();
      const rows = await db.session_plan_items.where('session').anyOf(sessions).toArray();
      return rows.filter((row) => row.moved && !row.is_deleted).length;
    }, [habit.id]) ?? 0;
  if (!data) return null;
  const done = data.items.filter((item) => item.done_at).length;
  const pending = data.items.length - done;
  // A finished plan still shows what was in it.
  const listed = (item: { done_at?: string | null }) =>
    pageSize === Infinity || pending > 0 ? !item.done_at : true;
  const pageCount = Math.ceil(data.items.filter(listed).length / pageSize) || 1;
  const shown = Math.min(page, pageCount);
  let skip = pageSize === Infinity ? 0 : (shown - 1) * pageSize;
  let room = pageSize;
  const groups = [
    { id: null, title: null },
    ...stagesOf(data).map((stage) => ({ id: stage.id, title: stage.title })),
  ]
    .map((group) => {
      const all = itemsOf(data, group.id).filter(listed);
      const items = all.slice(skip, skip + room);
      skip = Math.max(0, skip - all.length);
      room -= items.length;
      return { ...group, items };
    })
    .filter((group) => group.items.length);
  return (
    <Stack as={as} gap={2}>
      <BacklogSummaryRow
        title={habit.title}
        locale={i18n.language}
        done={done}
        pending={pending}
        doneLabel={(n) => t('detail.backlog.done', { count: done, n })}
        pendingLabel={(n) => t('detail.backlog.pending', { count: pending, n })}
        progress={{
          label: t('detail.backlog.progress', { habit: habit.title }),
          valueText: t('detail.backlog.progressText', { done, total: data.items.length }),
        }}
        linkLabel={t('detail.backlog.edit')}
        linkAs={<RouterLink to={habitPlanPath(habit.id)} onClick={onLeave} />}
      />
      {moved && pageSize === Infinity ? (
        <Text variant="bodySm" tone="muted">
          {t('detail.backlog.moved', { count: moved })}
        </Text>
      ) : null}
      {groups.map((group) => (
        <Stack gap={1} key={group.id ?? 'loose'}>
          {group.title ? <StageHeading title={group.title} level={4} /> : null}
          <Stack
            as="ul"
            gap={1}
            aria-label={t('detail.backlog.items', { name: group.title ?? habit.title })}
          >
            {group.items.map((item) => (
              <BacklogItemRow
                key={item.id}
                as="li"
                title={item.title}
                done={Boolean(item.done_at)}
                readOnly
                readOnlyReason={t('detail.backlog.readOnly')}
              />
            ))}
          </Stack>
        </Stack>
      ))}
      <Pagination
        label={t('detail.backlog.pages.name', { habit: habit.title })}
        page={shown}
        pageCount={pageCount}
        onPageChange={setPage}
        pageLabel={(number) => t('detail.backlog.pages.page', { page: number })}
        previousLabel={t('detail.backlog.pages.previous')}
        nextLabel={t('detail.backlog.pages.next')}
        firstPageReason={t('detail.backlog.pages.first')}
        lastPageReason={t('detail.backlog.pages.last')}
        status={t('detail.backlog.pages.status', { page: shown, pages: pageCount })}
      />
    </Stack>
  );
}
