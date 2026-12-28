import {
  Banner,
  Button,
  ConfirmDialog,
  Dialog,
  FormField,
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
import { ObjectiveCheckpoints } from '@/features/vision/objective-checkpoints';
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
import { formatLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';
import { isOpen } from '@/features/vision/objective-status';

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
  const [note, setNote] = useState('');
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const go = (to: ObjectiveMove) =>
    move.mutate(
      { id: objective.id, move: to, note: note.trim() },
      {
        onSuccess: () => toast(t(`closing.done.${to}`), { tone: 'success' }),
        onError: (error) => toast(explain(error)),
        onSettled: () => setAsking(undefined),
      },
    );
  const active = isOpen(objective.status);
  return (
    <>
      <Stack direction="horizontal" gap={2} wrap>
        {active ? (
          <>
            <Button type="button" icon={Trophy} {...offline} onClick={() => setAsking('achieve')}>
              {t('closing.achieve')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              icon={CircleSlash}
              {...offline}
              onClick={() => setAsking('drop')}
            >
              {t('closing.drop')}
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
        <Button
          type="button"
          variant="dangerGhost"
          {...offline}
          onClick={() => setAsking('delete')}
        >
          {t('delete')}
        </Button>
      </Stack>
      <ConfirmDialog
        open={asking === 'achieve'}
        icon={Trophy}
        title={t('closing.achieveTitle')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('closing.achieve')}
        confirmIcon={CircleCheck}
        loading={move.isPending}
        loadingReason={t('saving')}
        onCancel={() => setAsking(undefined)}
        onConfirm={() => go('achieve')}
      >
        {t('closing.achieveBody')}
      </ConfirmDialog>
      <Dialog
        open={asking === 'drop'}
        title={t('closing.dropTitle')}
        description={t('closing.dropBody')}
        closeLabel={t('dismiss')}
        onClose={() => setAsking(undefined)}
        actions={[
          {
            variant: 'primary',
            icon: CircleSlash,
            label: t('closing.drop'),
            ...(move.isPending ? { loadingReason: t('saving') } : {}),
            onSelect: () => go('drop'),
          },
        ]}
      >
        <FormField
          type="multiline"
          rows={2}
          label={t('closing.note')}
          placeholder={t('closing.notePlaceholder')}
          helper={t('optional')}
          maxLength={280}
          counterLabel={(count, max) => t('counter', { count, max })}
          errorMessages={{}}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Dialog>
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

/**
 * `/vision/objectives/:id` (flow 21): an objective with its image and reason, how far it has
 * come, its checkpoints and how it ends. Read only offline.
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
  const date = (value: string) =>
    formatLocalDate(value, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const facts = [
    { title: t('form.deadline'), description: date(data.deadline) },
    ...(data.item_model ? [{ title: t('form.itemModel'), description: data.item_model }] : []),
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
        {active ? null : (
          <Stack direction="horizontal">
            <StatusPill
              icon={data.status === 'achieved' ? CircleCheck : CircleSlash}
              tone={data.status === 'achieved' ? 'success' : 'neutral'}
            >
              {t(`status.${data.status}`)}
            </StatusPill>
          </Stack>
        )}
        <VisionCover
          title={t('form.why')}
          phrase={data.why}
          {...(image ? { image: image.url } : {})}
          progress={data.progress_pct}
          progressLabel={t('detail.progressLabel')}
          progressText={text.pace(data)}
        />
        <ObjectiveValues
          objective={data}
          today={today}
          weekStartDay={user.week_start_day as WeekStartDay}
          online={online}
        />
        <ObjectiveCheckpoints objective={data} today={today} online={online} />
        {online && active ? <ObjectiveImages objective={data} /> : null}
        <ListSection title={t('detail.facts')}>
          {facts.map((fact) => (
            <ListRow key={fact.title} as="li" divider {...fact} />
          ))}
        </ListSection>
        <ObjectiveClosing objective={data} online={online} />
      </Stack>
    </PageTemplate>
  );
}
