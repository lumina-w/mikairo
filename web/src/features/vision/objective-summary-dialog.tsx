import { ListRow, Stack, Text, VisionCover } from '@mikairo/ui';
import { CircleCheck, CircleX, Hourglass, Lock, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import { isOpen } from '@/features/vision/objective-status';
import { type Checkpoint, type Objective, useObjective } from '@/features/vision/use-vision';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, formatLocalDate, todayIn } from '@/shared/lib/dates';

const STATE_ICON = {
  locked: Lock,
  missed: CircleX,
  open: Hourglass,
  reached: CircleCheck,
} as const;

/** Why it matters and how it goes: the cover of its page, in short. */
function Overview({ objective }: { objective: Objective }) {
  const { t, i18n } = useTranslation('vision');
  const { figure, pace } = useVisionText();
  const [image] = objective.images;
  const until = t('detail.until', {
    date: formatLocalDate(objective.deadline, i18n.language, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  });
  return (
    <Stack gap={3}>
      {objective.status === 'active' ? null : (
        <Text tone="muted">{t(`status.${objective.status}`)}</Text>
      )}
      <VisionCover
        layout="split"
        headingLevel={3}
        title={t('form.why')}
        phrase={objective.why}
        detail={[figure(objective), until].filter(Boolean).join(' · ')}
        {...(image ? { image: image.url } : {})}
        progress={objective.progress_pct}
        progressLabel={t('detail.progressLabel')}
        progressText={pace(objective)}
      />
    </Stack>
  );
}

/** What each period expects and how it stands. */
function Checkpoints({ objective }: { objective: Objective }) {
  const { t } = useTranslation('vision');
  const { amount, checkpointName } = useVisionText();
  const expected = (checkpoint: Checkpoint) =>
    checkpoint.expected_text ??
    (checkpoint.expected_value === null
      ? undefined
      : t('summary.expected', { value: amount(objective, checkpoint.expected_value) }));
  return (
    <Stack as="ul" gap={1} aria-label={t('checkpoint.title')}>
      {objective.checkpoints.map((checkpoint, index) => {
        const description = expected(checkpoint);
        return (
          <ListRow
            key={checkpoint.id}
            as="li"
            divider={index > 0}
            icon={STATE_ICON[checkpoint.state]}
            title={checkpointName(checkpoint)}
            {...(description ? { description } : {})}
            value={t(`checkpoint.state.${checkpoint.state}`)}
          />
        );
      })}
    </Stack>
  );
}

/**
 * The summary of an objective over the page (flow 28): why it matters, how it goes and its
 * checkpoints, with a link to its page. Opened by id from any page; render it only while it is open.
 */
export function ObjectiveSummaryDialog({
  objectiveId,
  title,
  editable = false,
  onClose,
}: {
  objectiveId: string;
  /** What the page already shows, used while it loads. */
  title?: string;
  /** Offers Edit: only from Vision, its main page. */
  editable?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const me = useMe();
  const online = useOnline();
  const openForm = useOpenForm();
  const { areaOf } = useVisionAreas();
  const today = todayIn(me.data?.timezone ?? deviceTimeZone());
  const query = useObjective(objectiveId, today, online);
  const objective = query.data;
  const area = objective ? areaOf(objective.area) : undefined;
  return (
    <DetailDialog
      title={objective?.title ?? title ?? t('summary.title')}
      path={[
        { label: t('title'), to: '/vision' },
        ...(objective && area
          ? [
              { label: String(objective.year), to: `/vision?year=${objective.year}` },
              { label: area.name, to: `${visionAreaPath(area.key)}&year=${objective.year}` },
            ]
          : []),
      ]}
      detailTo={`/vision/objectives/${objectiveId}`}
      onClose={onClose}
      action={
        editable && objective && isOpen(objective.status)
          ? {
              label: t('edit'),
              icon: Pencil,
              onSelect: () => openForm(`/vision/objectives/${objectiveId}/edit`),
              disabledReason: online ? undefined : t('offlineReason'),
            }
          : undefined
      }
      tabs={[
        {
          value: 'summary',
          label: t('summary.tab'),
          panel: (
            <DetailPanel
              loading={!objective && !query.error && online}
              error={query.error}
              onRetry={() => void query.refetch()}
            >
              {objective ? (
                <Overview objective={objective} />
              ) : online ? null : (
                <Text tone="muted">{t('offlineReason')}</Text>
              )}
            </DetailPanel>
          ),
        },
        {
          value: 'checkpoints',
          label: t('summary.checkpoints'),
          empty: !objective?.checkpoints.length,
          panel: objective ? <Checkpoints objective={objective} /> : null,
        },
      ]}
    />
  );
}
