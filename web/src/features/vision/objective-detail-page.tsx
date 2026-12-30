import {
  Banner,
  Button,
  ConfirmDialog,
  HabitCardSkeleton,
  ImagesField,
  ListRow,
  ListSection,
  PageTemplate,
  SkeletonRegion,
  Stack,
  StatusPill,
  toast,
  VisionCover,
} from '@mikairo/ui';
import {
  CircleCheck,
  CircleDashed,
  CircleSlash,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { MAX_IMAGES } from '@/features/vision/objective-draft';
import { AchieveDialog, DropDialog } from '@/features/vision/closing-dialogs';
import { ObjectiveCheckpoints } from '@/features/vision/objective-checkpoints';
import { ObjectiveFollow } from '@/features/vision/objective-follow';
import { isOpen } from '@/features/vision/objective-status';
import { ObjectiveValues } from '@/features/vision/objective-values';
import { useImagePicker } from '@/features/vision/use-image-picker';
import {
  type Objective,
  type ObjectiveMove,
  useAddObjectiveImage,
  useDeleteObjective,
  useDeleteVisionImage,
  useMoveObjective,
  useObjective,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn, weekRuleOf } from '@/shared/lib/dates';

/** The images of the objective, each saved as soon as it is added or taken out. */
function ObjectiveImages({ objective }: { objective: Objective }) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const add = useAddObjectiveImage();
  const remove = useDeleteVisionImage();
  const picker = useImagePicker((image) => add.mutate({ id: objective.id, image }));
  const error = picker.unreadable
    ? t('images.unreadable')
    : (add.error ?? remove.error)
      ? explain(add.error ?? remove.error)
      : undefined;
  return (
    <ImagesField
      label={t('images.label')}
      addLabel={t('images.add')}
      help={t('images.formHelp')}
      max={MAX_IMAGES}
      maxReason={t('images.max')}
      images={objective.images.map(({ id, url }, index) => ({
        id,
        src: url,
        removeLabel: t('images.remove', { number: index + 1 }),
      }))}
      onAdd={() => {
        add.reset();
        remove.reset();
        picker.pick();
      }}
      onRemove={(id) => remove.mutate(id)}
      {...(error ? { error } : {})}
      {...(picker.reading || add.isPending || remove.isPending
        ? { loading: true as const, loadingReason: t('images.reading') }
        : { loading: false as const })}
    />
  );
}

/** Achieving, dropping, bringing back or deleting an objective (flow 21, step 10). */
function ObjectiveClosing({ objective, online }: { objective: Objective; online: boolean }) {
  const { t } = useTranslation('vision');
  const navigate = useNavigate();
  const explain = useVisionError();
  const move = useMoveObjective();
  const remove = useDeleteObjective();
  const [asking, setAsking] = useState<'achieve' | 'delete' | 'drop'>();
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const go = (to: ObjectiveMove) =>
    move.mutate(
      { id: objective.id, move: to },
      {
        onSuccess: () => toast(t(`closing.done.${to}`), { tone: 'success' }),
        onError: (error) => toast(explain(error)),
        onSettled: () => setAsking(undefined),
      },
    );
  const open = isOpen(objective.status);
  return (
    <>
      <Stack direction="horizontal" gap={2} wrap justify="end">
        <Button
          type="button"
          variant="dangerGhost"
          {...offline}
          onClick={() => setAsking('delete')}
        >
          {t('delete')}
        </Button>
        {open ? (
          <>
            <Button
              type="button"
              variant="secondary"
              icon={CircleSlash}
              {...offline}
              onClick={() => setAsking('drop')}
            >
              {t('closing.drop')}
            </Button>
            <Button type="button" icon={Trophy} {...offline} onClick={() => setAsking('achieve')}>
              {t('closing.achieve')}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="secondary"
            icon={RotateCcw}
            {...blockedBy(!online ? t('offlineReason') : move.isPending ? t('saving') : undefined)}
            onClick={() => go('reopen')}
          >
            {t('closing.reopen')}
          </Button>
        )}
      </Stack>
      <AchieveDialog
        open={asking === 'achieve'}
        loading={move.isPending}
        onCancel={() => setAsking(undefined)}
        onConfirm={() => go('achieve')}
      />
      {asking === 'drop' ? (
        <DropDialog objective={objective} onClose={() => setAsking(undefined)} />
      ) : null}
      <ConfirmDialog
        open={asking === 'delete'}
        tone="destructive"
        icon={Trash2}
        title={t('closing.deleteTitle')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('delete')}
        confirmIcon={Trash2}
        loading={remove.isPending}
        loadingReason={t('deleting')}
        onCancel={() => setAsking(undefined)}
        onConfirm={() =>
          remove.mutate(objective.id, {
            onSuccess: () => {
              toast(t('closing.deleted'));
              void navigate(`/vision?year=${objective.year}`, { replace: true });
            },
            onError: (error) => {
              setAsking(undefined);
              toast(explain(error));
            },
          })
        }
      >
        {t('closing.deleteBody')}
      </ConfirmDialog>
    </>
  );
}

const STATUS = {
  achieved: { icon: CircleCheck, tone: 'success' },
  dropped: { icon: CircleSlash, tone: 'neutral' },
  planned: { icon: CircleDashed, tone: 'neutral' },
} as const;

/**
 * `/vision/objectives/:id` (flows 21 and 27): an objective with its image and reason, then how it
 * advances in each module, which only reads, its checkpoints and how it ends. Read only offline.
 */
export function ObjectiveDetailPage() {
  const { t, i18n } = useTranslation(['vision', 'common']);
  const { id } = useParams();
  const navigate = useNavigate();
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

  const active = isOpen(data.status);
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

  return (
    <PageTemplate
      title={data.title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: data.title })}
      description={t('detail.place', {
        area: areaOf(data.area).name,
        type: t(`type.${data.type}`),
        year: data.year,
      })}
      wrapActions
      actions={
        <Stack direction="horizontal" gap={2} wrap>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void navigate(`/vision?year=${data.year}`)}
          >
            {t('detail.back')}
          </Button>
          {active ? (
            <Button
              type="button"
              variant="secondary"
              icon={Pencil}
              {...blockedBy(online ? undefined : t('offlineReason'))}
              onClick={() => openForm(`/vision/objectives/${data.id}/edit`)}
            >
              {t('edit')}
            </Button>
          ) : null}
        </Stack>
      }
    >
      <Stack gap={6}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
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
          layout="split"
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
        <ObjectiveValues
          objective={data}
          today={today}
          weekRule={weekRuleOf(user)}
          online={online}
        />
        <ObjectiveFollow objective={data} online={online} />
        <ObjectiveCheckpoints objective={data} today={today} online={online} />
        {online && active ? <ObjectiveImages objective={data} /> : null}
        {facts.length > 0 ? (
          <ListSection title={t('detail.facts')}>
            {facts.map((fact) => (
              <ListRow key={fact.title} as="li" divider {...fact} />
            ))}
          </ListSection>
        ) : null}
        <ObjectiveClosing objective={data} online={online} />
      </Stack>
    </PageTemplate>
  );
}
