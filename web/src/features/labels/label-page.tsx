import {
  Banner,
  Breadcrumb,
  Button,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
  Pagination,
  SegmentedControl,
  SessionRow,
  SkeletonRegion,
  Stack,
  Text,
} from '@mikairo/ui';
import { ArrowLeft, RefreshCw, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import {
  type Label,
  useDeleteLabel,
  useLabels,
  useRenameLabel,
} from '@/features/habits/habit-form/use-habit-form-data';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { HabitLinkRow } from '@/features/habits/habit-list/habit-link-row';
import { NameActions } from '@/features/habits/habit-list/name-actions';
import type { FocusSession } from '@/features/habits/use-habit-detail';
import { useGoalsOf, useLabelHabits, useLabelSessions } from '@/features/labels/use-label-page';
import { GroupSummary } from '@/features/reports/group-summary';
import { type ReportHorizon, useReport } from '@/features/reports/use-reports';
import { HistoryFilter } from '@/shared/filters/history-filter';
import { usePages } from '@/shared/hooks/use-pages';

const SESSION_ROWS = 10;

/** How a session can be, as the filter lists them. */
const STATUSES = ['in_progress', 'completed', 'interrupted'] as const;

/** The compliance of the label's habits in the open week, month or quarter (R29). */
function Compliance({ label }: { label: Label }) {
  const { t } = useTranslation(['categories', 'report']);
  const [horizon, setHorizon] = useState<ReportHorizon>('month');
  const report = useReport(horizon, null);
  const group = report.data?.payload.groups.find(
    (item) => item.kind === 'label' && item.key === label.id,
  );
  return (
    <Stack gap={3}>
      <SegmentedControl
        aria-label={t('labels.period')}
        value={horizon}
        onValueChange={(value) => setHorizon(value as ReportHorizon)}
        options={[
          { value: 'week', label: t('report:horizon.week') },
          { value: 'month', label: t('report:horizon.month') },
          { value: 'quarter', label: t('report:horizon.quarter') },
        ]}
      />
      {report.isPending ? (
        <SkeletonRegion label={t('labels.loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      ) : report.isError ? (
        <Text tone="muted">{t('labels.complianceFailed')}</Text>
      ) : group?.result ? (
        <GroupSummary
          group={{ ...group, result: group.result }}
          inProgress={report.data.in_progress}
          title={t('labels.compliance')}
        />
      ) : (
        <Text tone="muted">{t('report:summary.nothingDue')}</Text>
      )}
    </Stack>
  );
}

/** The sessions of the label, as every history of the app: ten a page, with one filter. */
function LabelSessions({
  sessions,
  titleOf,
}: {
  sessions: readonly FocusSession[];
  titleOf: (habit: string) => string;
}) {
  const { t, i18n } = useTranslation(['categories', 'sessions', 'habitDetail']);
  const me = useMe();
  const [picked, setPicked] = useState<FocusSession['status']>();
  const options = STATUSES.filter((value) => sessions.some(({ status }) => status === value));
  // A status that goes away with its last session filters nothing.
  const status = options.find((value) => value === picked);
  const filtered = sessions.filter((session) => !status || session.status === status);
  const { shown, pagination, goTo } = usePages(
    filtered,
    SESSION_ROWS,
    t('habitDetail:history.sessionPages'),
  );
  return (
    <Stack gap={4}>
      {options.length > 1 ? (
        <HistoryFilter
          label={t('habitDetail:history.byStatus')}
          allLabel={t('habitDetail:history.all')}
          options={options.map((value) => ({
            value,
            label: t(`sessions:list.status.${value}`),
          }))}
          value={status}
          onChange={(value) => {
            setPicked(value);
            goTo(1);
          }}
        />
      ) : null}
      <ListSection title={t('labels.sessions')}>
        {shown.map((session, index) => (
          <SessionRow
            key={session.id}
            as="li"
            divider={index > 0}
            habit={titleOf(session.habit)}
            startedAt={session.started_at}
            endedAt={session.ended_at}
            focusedSeconds={session.focused_seconds}
            status={session.status}
            statusLabel={t(`sessions:list.status.${session.status}`)}
            planProgress={session.plan_progress_pct}
            planLabel={(percent) => t('sessions:list.planPercent', { percent })}
            noPlanLabel={t('sessions:list.noPlan')}
            locale={i18n.language}
            timeZone={me.data?.timezone ?? 'UTC'}
            asChild
          >
            <Link
              to={
                session.status === 'in_progress'
                  ? '/sessions/active'
                  : `/sessions/${session.id}/summary`
              }
            />
          </SessionRow>
        ))}
      </ListSection>
      <Pagination {...pagination} />
    </Stack>
  );
}

function LabelContent({ label }: { label: Label }) {
  const { t } = useTranslation(['categories', 'goals']);
  const tree = useLifeTree();
  const habits = useLabelHabits(label.id);
  const sessions = useLabelSessions(label.id);
  const branches = useMemo(() => branchesOf(tree.data ?? []), [tree.data]);
  const rows = habits.data ?? [];
  const feeds = useGoalsOf(rows.flatMap((habit) => (habit.goal ? [habit.goal] : [])));

  if (habits.isPending)
    return (
      <SkeletonRegion label={t('labels.loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );
  if (habits.isError)
    return (
      <Banner
        tone="error"
        title={t('habits.failedTitle')}
        dismissLabel={t('habits.dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void habits.refetch()}
          >
            {t('habits.retry')}
          </Button>
        }
      >
        {t('habits.failed')}
      </Banner>
    );
  if (rows.length === 0) return <Text tone="muted">{t('labels.empty')}</Text>;

  return (
    <Stack gap={6}>
      <Compliance label={label} />
      <ListSection title={t('habits.title')}>
        {rows.map((habit, index) => (
          <HabitLinkRow
            key={habit.id}
            habit={habit}
            branch={branches.get(habit.subcategory)}
            divider={index < rows.length - 1}
          />
        ))}
      </ListSection>
      <Stack gap={2}>
        {feeds.goals.length > 0 ? (
          <ListSection title={t('labels.goals')}>
            {feeds.goals.map((goal, index) => (
              <ListRow
                key={goal.id}
                as="li"
                asChild
                control="chevron"
                divider={index > 0}
                icon={Target}
                title={goal.title}
                description={`${t(`goals:horizonGoal.${goal.horizon}`)} · ${t(`goals:status.${goal.status}`)}`}
              >
                <Link to={`/goals/${goal.id}`} />
              </ListRow>
            ))}
          </ListSection>
        ) : feeds.isPending || feeds.isError ? null : (
          <Text tone="muted">{t('labels.noGoals')}</Text>
        )}
        {feeds.isError ? <Text tone="muted">{t('labels.goalsFailed')}</Text> : null}
      </Stack>
      {sessions.isError ? (
        <Text tone="muted">{t('labels.sessionsFailed')}</Text>
      ) : sessions.data && sessions.data.length > 0 ? (
        <LabelSessions
          sessions={sessions.data}
          titleOf={(habit) => rows.find(({ id }) => id === habit)?.title ?? ''}
        />
      ) : sessions.data ? (
        <Text tone="muted">{t('labels.noSessions')}</Text>
      ) : null}
    </Stack>
  );
}

/**
 * `/labels/:id` (R23, navigation.md): the habits that carry the label, the goals they feed, their
 * sessions and their compliance, with Rename and Delete.
 */
export function LabelPage() {
  const { t } = useTranslation('categories');
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const labels = useLabels();
  const rename = useRenameLabel();
  const remove = useDeleteLabel();
  const label = labels.data?.find((item) => item.id === id);

  if (labels.isPending)
    return (
      <PageTemplate title={t('labels.loading')}>
        <SkeletonRegion label={t('labels.loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );
  if (!label) {
    const title = t(labels.isError ? 'labels.failedTitle' : 'labels.notFoundTitle');
    return (
      <PageTemplate title={title}>
        <Banner
          tone="error"
          title={title}
          dismissLabel={t('habits.dismiss')}
          action={
            labels.isError ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void labels.refetch()}
              >
                {t('habits.retry')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={ArrowLeft}
                onClick={() => void navigate('/habits?view=label')}
              >
                {t('labels.back')}
              </Button>
            )
          }
        >
          {t(labels.isError ? 'habits.failed' : 'labels.notFound')}
        </Banner>
      </PageTemplate>
    );
  }
  return (
    <PageTemplate
      title={label.name}
      sectionMenuLabel={t('common:actions.goToSection')}
      description={t('labels.description')}
      actions={
        <NameActions
          name={label.name}
          maxLength={30}
          copy="labels"
          onRename={(name) => rename.mutateAsync({ id: label.id, name })}
          onDelete={async () => {
            await remove.mutateAsync(label.id);
            void navigate('/habits?view=label', { replace: true });
          }}
        />
      }
      breadcrumb={
        <Breadcrumb
          label={t('labels.breadcrumb')}
          items={[
            { label: t('habits.title'), link: <Link to="/habits" /> },
            { label: t('labels.title'), link: <Link to="/habits?view=label" /> },
            { label: label.name, link: <Link to={`/labels/${label.id}`} />, current: true },
          ]}
        />
      }
    >
      <Stack gap={6}>
        <LabelContent label={label} />
      </Stack>
    </PageTemplate>
  );
}
