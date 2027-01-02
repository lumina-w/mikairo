import {
  Banner,
  Button,
  HabitCardSkeleton,
  ListRow,
  PageTemplate,
  SkeletonRegion,
  Stack,
  StatusPill,
  Text,
  VisionCover,
} from '@mikairo/ui';
import {
  ArrowRight,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { ObjectiveActions, ReopenButton } from '@/features/vision/objective-actions';
import { ObjectiveCheckpoints } from '@/features/vision/objective-checkpoints';
import { ObjectiveFollow } from '@/features/vision/objective-follow';
import { ObjectiveImages } from '@/features/vision/objective-images';
import { ObjectiveSectionMenu } from '@/features/vision/objective-section-menu';
import { isOpen } from '@/features/vision/objective-status';
import { ObjectiveValues } from '@/features/vision/objective-values';
import { type Objective, useObjective, useObjectiveProgress } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { VisionTrail } from '@/features/vision/vision-trail';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn, weekRuleOf } from '@/shared/lib/dates';

/** Where the objective went, once it was taken to the next year (flow 28). */
function CarriedTo({ objective, online }: { objective: Objective; online: boolean }) {
  const { t } = useTranslation('vision');
  const went = useObjectiveProgress(objective.id, online).data?.carried_to;
  if (!went) return null;
  return (
    <ListRow
      icon={ArrowRight}
      title={t('balance.carriedTo', { year: went.year })}
      control="chevron"
      asChild
    >
      <Link to={`/vision/objectives/${went.objective}`} />
    </ListRow>
  );
}

const STATUS = {
  achieved: { icon: CircleCheck, tone: 'success' },
  dropped: { icon: CircleSlash, tone: 'neutral' },
  planned: { icon: CircleDashed, tone: 'neutral' },
} as const;

/**
 * `/vision/objectives/:id` (flows 21 and 27): an objective with its image and reason, how far it has
 * come and where that comes from, how it advances in each module, its checkpoints, what was defined
 * for it and its reference images. What changes the whole objective is in the title line: the three
 * dots, the sections and its main action, in that order. Read only offline.
 */
export function ObjectiveDetailPage() {
  // The summaries use the others: loaded late, they would blank the page as one opens.
  const { t, i18n } = useTranslation([
    'vision',
    'common',
    'goals',
    'habitDetail',
    'habitForm',
    'habitList',
    'onboarding',
    'savings',
    'today',
  ]);
  const { id } = useParams();
  const openForm = useOpenForm();
  const me = useMe();
  const online = useOnline();
  const user = me.data;
  const today = todayIn(user?.timezone ?? 'UTC');
  const objective = useObjective(id, today, online);
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const data = objective.data;

  if (!data && objective.error)
    return (
      <PageTemplate title={t('title')}>
        <Banner
          tone="error"
          title={t('detail.failed')}
          dismissLabel={t('dismiss')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void objective.refetch()}
            >
              {t('retry')}
            </Button>
          }
        >
          {describeError(objective.error)}
        </Banner>
      </PageTemplate>
    );
  if (!user || !data)
    return (
      <PageTemplate title={t('title')}>
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );

  // A year that ended is only read; its review and its balance have their own pages (R32).
  const ended = `${data.year}-12-31` < today;
  const active = isOpen(data.status) && !ended;
  const clock = { today, weekRule: weekRuleOf(user) };
  const [image] = data.images;
  const figure = text.figure(data);
  const date = (value: string) =>
    formatLocalDate(value, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const facts = [
    ...(data.item_model ? [{ title: t('form.itemModel'), description: data.item_model }] : []),
    ...(data.resources ? [{ title: t('form.resources'), description: data.resources }] : []),
    ...(data.verification
      ? [{ title: t('form.verification'), description: data.verification }]
      : []),
    ...(data.achieved_on
      ? [{ title: t('detail.achievedOn'), description: date(data.achieved_on) }]
      : []),
    ...(data.drop_note ? [{ title: t('closing.note'), description: data.drop_note }] : []),
  ];

  const sections = [
    { key: 'objective-values', label: t('values.title') },
    { key: 'objective-follow', label: t('follow.title') },
    { key: 'objective-checkpoints', label: t('checkpoint.title') },
    ...(facts.length > 0 ? [{ key: 'objective-facts', label: t('detail.facts') }] : []),
    ...(online && (active || data.images.length > 0)
      ? [{ key: 'objective-images', label: t('images.reference') }]
      : []),
  ];

  return (
    <PageTemplate
      title={data.title}
      sectionMenu={
        <>
          {ended ? null : <ObjectiveActions objective={data} clock={clock} online={online} />}
          <ObjectiveSectionMenu sections={sections} />
        </>
      }
      documentTitle={t('common:pageTitle', { page: data.title })}
      description={t('detail.place', {
        area: areaOf(data.area).name,
        type: t(`type.${data.type}`),
        year: data.year,
      })}
      wrapActions
      actions={
        ended ? undefined : active ? (
          <Button
            type="button"
            icon={Pencil}
            {...blockedBy(online ? undefined : t('offlineReason'))}
            onClick={() => openForm(`/vision/objectives/${data.id}/edit`)}
          >
            {t('edit')}
          </Button>
        ) : (
          <ReopenButton objective={data} online={online} />
        )
      }
      breadcrumb={
        <VisionTrail
          year={data.year}
          steps={[{ label: data.title, to: `/vision/objectives/${data.id}` }]}
        />
      }
    >
      <Stack gap={6}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : ended ? (
          <Banner
            tone="info"
            title={t('review.readOnly')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {t('errors.vision_year_closed')}
          </Banner>
        ) : null}
        {data.status === 'active' ? null : (
          <Stack direction="horizontal">
            <StatusPill icon={STATUS[data.status].icon} tone={STATUS[data.status].tone}>
              {t(`status.${data.status}`)}
            </StatusPill>
          </Stack>
        )}
        <VisionCover
          layout="overlay"
          areaColor={areaOf(data.area).color}
          title={t('form.why')}
          phrase={data.why}
          detail={[figure, t('detail.until', { date: date(data.deadline) })]
            .filter(Boolean)
            .join(' · ')}
          {...(image ? { image: image.url } : {})}
          progress={data.progress_pct}
          progressLabel={t('detail.progressLabel')}
          progressText={text.pace(data)}
        />
        <CarriedTo objective={data} online={online} />
        {active && data.progress_pct >= 100 ? (
          <Banner
            tone="success"
            title={t('detail.complete')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {t('detail.completeBody')}
          </Banner>
        ) : null}
        <ObjectiveValues objective={data} today={today} weekRule={clock.weekRule} online={online} />
        <ObjectiveFollow objective={data} clock={clock} timeZone={user.timezone} online={online} />
        <ObjectiveCheckpoints objective={data} clock={clock} online={online} />
        {facts.length > 0 ? (
          <Stack as="section" gap={2} aria-labelledby="objective-facts">
            <Text as="h2" id="objective-facts" variant="heading3">
              {t('detail.facts')}
            </Text>
            <Stack as="ul" gap={2} columns={2} aria-label={t('detail.facts')}>
              {facts.map((fact) => (
                <ListRow key={fact.title} as="li" {...fact} />
              ))}
            </Stack>
          </Stack>
        ) : null}
        <ObjectiveImages objective={data} readOnly={!active} online={online} />
      </Stack>
    </PageTemplate>
  );
}
