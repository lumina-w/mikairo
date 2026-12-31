import {
  Banner,
  Breadcrumb,
  Button,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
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
import { useGoalsOf, useLabelHabits, useLabelSessions } from '@/features/labels/use-label-page';
import { GroupSummary } from '@/features/reports/group-summary';
import { type ReportHorizon, useReport } from '@/features/reports/use-reports';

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
          { value: 'week', label: t('report:tabs.week') },
          { value: 'month', label: t('report:tabs.month') },
          { value: 'quarter', label: t('report:tabs.quarter') },
        ]}
      />
      {report.isPending ? (
        <SkeletonRegion label={t('labels.loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      ) : report.isError ? (
        <Text tone="muted">{t('labels.complianceFailed')}</Text>
      ) : group?.result ? (
        <GroupSummary group={{ ...group, result: group.result }} title={t('labels.compliance')} />
      ) : (
        <Text tone="muted">{t('report:summary.nothingDue')}</Text>
      )}
    </Stack>
  );
}

function LabelContent({ label }: { label: Label }) {
  const { t, i18n } = useTranslation(['categories', 'goals', 'sessions']);
  const locale = i18n.language;
  const tree = useLifeTree();
  const me = useMe();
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
        <ListSection title={t('labels.sessions')}>
          {sessions.data.map((session, index) => (
            <SessionRow
              key={session.id}
              as="li"
              divider={index > 0}
              habit={rows.find((habit) => habit.id === session.habit)?.title ?? ''}
              startedAt={session.started_at}
              endedAt={session.ended_at}
              focusedSeconds={session.focused_seconds}
              status={session.status}
              statusLabel={t(`sessions:list.status.${session.status}`)}
              planProgress={session.plan_progress_pct}
              planLabel={(percent) => t('sessions:list.planPercent', { percent })}
              noPlanLabel={t('sessions:list.noPlan')}
              locale={locale}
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
