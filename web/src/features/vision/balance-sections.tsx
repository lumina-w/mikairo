import {
  Banner,
  Button,
  CategoryDot,
  FormField,
  ListRow,
  ObjectiveCard,
  ProgressBar,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { ArrowRight, Check } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import {
  type BalanceObjective,
  useSaveBalance,
  type VisionBalance,
} from '@/features/vision/use-balance';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate } from '@/shared/lib/dates';

const LEARNED_MAX = 1000;

type OnOpen = (objective: OpenedObjective) => void;

/** A titled part of the balance. */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={3} aria-labelledby={id}>
      <Text as="h2" id={id} variant="heading3">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/**
 * A titled list of rows. With the whole width of the page (`wide`) its rows go in two columns, so
 * no row leaves its value or its button far from its title.
 */
function RowsSection<Row>({
  id,
  title,
  rows,
  wide,
  children,
}: {
  id: string;
  title: string;
  rows: readonly Row[];
  wide: boolean;
  /** Draws a row, with a line above it where the rows are in one column. */
  children: (row: Row, divider: boolean) => ReactNode;
}) {
  const columns = wide && rows.length > 1 ? 2 : 1;
  return (
    <Section id={id} title={title}>
      <Stack as="ul" gap={2} columns={columns} aria-labelledby={id}>
        {rows.map((row) => children(row, columns === 1))}
      </Stack>
    </Section>
  );
}

/** How the year went: its progress as the big figure, then the checkpoints. */
export function YearFigures({ balance }: { balance: VisionBalance }) {
  const { t } = useTranslation('vision');
  const { percent } = useVisionText();
  const progress = percent(balance.progress_pct);
  const count = (value: number) => t('review.checkpoints', { count: value });
  return (
    <Section id="balance-figures" title={t('balance.howItWent')}>
      <Stack gap={2}>
        <Text tone="muted">{t('cover.progressLabel')}</Text>
        <Text variant="heading1">{progress}</Text>
        <ProgressBar
          label={t('cover.progressLabel')}
          value={balance.progress_pct}
          max={100}
          valueText={progress}
        />
      </Stack>
      <Stack as="ul" gap={1} aria-label={t('checkpoint.title')}>
        <ListRow
          as="li"
          divider
          title={t('review.reached')}
          value={count(balance.checkpoints.reached)}
        />
        <ListRow
          as="li"
          divider
          title={t('review.missed')}
          value={count(balance.checkpoints.missed)}
        />
      </Stack>
    </Section>
  );
}

/** What the user learned from the year: written while the balance is open, then only read. */
export function Learned({ balance, online }: { balance: VisionBalance; online: boolean }) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  const save = useSaveBalance(balance.year);
  const [text, setText] = useState(balance.learned ?? '');
  const changed = text.trim() !== (balance.learned ?? '');
  const reason = !online ? t('offlineReason') : changed ? undefined : t('balance.unchanged');
  return (
    <Section id="balance-learned" title={t('balance.learned')}>
      {balance.editable ? (
        <>
          <FormField
            type="multiline"
            rows={5}
            label={t('balance.learnedLabel')}
            placeholder={t('balance.learnedPlaceholder')}
            helper={t('optional')}
            maxLength={LEARNED_MAX}
            counterLabel={(count, max) => t('counter', { count, max })}
            errorMessages={{}}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {save.error ? (
            <Banner
              tone="error"
              title={t('saveFailed')}
              dismissLabel={t('dismiss')}
              onDismiss={() => save.reset()}
              action={null}
            >
              {explain(save.error)}
            </Banner>
          ) : null}
          <Stack direction="horizontal" justify="end">
            <Button
              type="button"
              icon={Check}
              {...(save.isPending
                ? { loading: true as const, loadingReason: t('saving') }
                : blockedBy(reason))}
              onClick={() =>
                save.mutate(text.trim() || null, {
                  onSuccess: () => toast(t('balance.saved'), { tone: 'success' }),
                })
              }
            >
              {t('save')}
            </Button>
          </Stack>
        </>
      ) : (
        <Text tone={balance.learned ? 'default' : 'muted'}>
          {balance.learned ?? t('balance.nothingLearned')}
        </Text>
      )}
    </Section>
  );
}

/** Each area with objectives: how many of each status, and its progress. */
export function Areas({ areas, wide }: { areas: VisionBalance['areas']; wide: boolean }) {
  const { t } = useTranslation('vision');
  const { percent } = useVisionText();
  const { areaOf } = useVisionAreas();
  return (
    <RowsSection id="balance-areas" title={t('overview.areas')} rows={areas} wide={wide}>
      {(area, divider) => (
        <ListRow
          key={area.area}
          as="li"
          divider={divider}
          leading={<CategoryDot color={areaOf(area.area).color} />}
          title={areaOf(area.area).name}
          description={(['active', 'planned', 'achieved'] as const)
            .filter((status) => area[status] > 0)
            .map((status) => t(`overview.areaCount.${status}`, { count: area[status] }))
            .join(', ')}
          {...(area.progress_pct === null ? {} : { value: percent(area.progress_pct) })}
        />
      )}
    </RowsSection>
  );
}

/** What is still open, with the way to take each one to the next year. */
export function StillOpen({
  balance,
  wide,
  blocked,
  onCarry,
  onOpen,
}: {
  balance: VisionBalance;
  wide: boolean;
  /** Why nothing can be carried now. */
  blocked: string | undefined;
  onCarry: (objective: BalanceObjective) => void;
  onOpen: OnOpen;
}) {
  const { t } = useTranslation('vision');
  const { percent } = useVisionText();
  const { areaOf } = useVisionAreas();
  const next = balance.year + 1;
  return (
    <RowsSection id="balance-open" title={t('balance.stillOpen')} rows={balance.open} wide={wide}>
      {(objective, divider) => {
        const row = {
          as: 'li',
          divider,
          leading: <CategoryDot color={areaOf(objective.area).color} />,
          title: objective.title,
        } as const;
        const progress = t('card.progress', { progress: percent(objective.progress_pct) });
        const went = objective.carried_to;
        if (went)
          return (
            <ListRow
              key={objective.id}
              {...row}
              description={t('balance.carriedTo', { year: went.year })}
              control="chevron"
              asChild
            >
              <ObjectiveLink
                objective={{ id: went.objective, title: objective.title }}
                onOpen={onOpen}
              />
            </ListRow>
          );
        return balance.editable ? (
          <ListRow
            key={objective.id}
            {...row}
            description={progress}
            control="button"
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={ArrowRight}
                aria-label={t('balance.carry.of', { title: objective.title, year: next })}
                {...blockedBy(blocked)}
                onClick={() => onCarry(objective)}
              >
                {t('balance.carry.action', { year: next })}
              </Button>
            }
          />
        ) : (
          <ListRow key={objective.id} {...row} description={progress} control="chevron" asChild>
            <ObjectiveLink objective={objective} onOpen={onOpen} />
          </ListRow>
        );
      }}
    </RowsSection>
  );
}

/** What was achieved, each with its image and its date. */
export function Achieved({
  objectives,
  onOpen,
}: {
  objectives: readonly BalanceObjective[];
  onOpen: OnOpen;
}) {
  const { t, i18n } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  const { percent } = useVisionText();
  return (
    <Section id="balance-achieved" title={t('balance.achieved')}>
      {objectives.length === 0 ? (
        <Text tone="muted">{t('balance.noneAchieved')}</Text>
      ) : (
        <Stack as="ul" columns={2} gap={3} aria-labelledby="balance-achieved">
          {objectives.map((objective) => (
            <ObjectiveCard
              key={objective.id}
              as="li"
              area={areaOf(objective.area)}
              title={objective.title}
              link={<ObjectiveLink objective={objective} onOpen={onOpen} />}
              {...(objective.image_url ? { image: objective.image_url } : {})}
              progress={objective.progress_pct}
              expected={100}
              progressText={t('card.progress', { progress: percent(objective.progress_pct) })}
              status="achieved"
              statusLabel={t('status.achieved')}
              {...(objective.achieved_on
                ? {
                    deadline: t('balance.achievedOn', {
                      date: formatLocalDate(objective.achieved_on, i18n.language, {
                        day: 'numeric',
                        month: 'long',
                      }),
                    }),
                  }
                : {})}
            />
          ))}
        </Stack>
      )}
    </Section>
  );
}

/** What was dropped, each with its reason. */
export function Dropped({
  objectives,
  onOpen,
}: {
  objectives: readonly BalanceObjective[];
  onOpen: OnOpen;
}) {
  const { t } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  return (
    <RowsSection id="balance-dropped" title={t('balance.dropped')} rows={objectives} wide>
      {(objective, divider) => (
        <ListRow
          key={objective.id}
          as="li"
          divider={divider}
          leading={<CategoryDot color={areaOf(objective.area).color} />}
          title={objective.title}
          description={objective.drop_note ?? t('balance.noReason')}
          control="chevron"
          asChild
        >
          <ObjectiveLink objective={objective} onOpen={onOpen} />
        </ListRow>
      )}
    </RowsSection>
  );
}
