import {
  Button,
  CalendarBlockCard,
  type CalendarBlockCardLiveProps,
  CollapsibleSection,
  Stack,
  StatusPill,
  Text,
} from '@mikairo/ui';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { SessionBlock } from '@/features/sessions/session-blocks';
import type { BlockView } from '@/features/sessions/use-block-view';

/**
 * The blocks of a section of Sessions, a card each, in two columns on a computer. A card always has
 * its button, with the reason beside it when it is disabled, and its title opens the block.
 */
export function BlockCards({
  title,
  progress,
  blocks,
  viewOf,
  titleOf,
  timeZone,
  dated = false,
  limit,
  empty,
  onOpen,
}: {
  title: string;
  progress?: string;
  /** In the order they show. */
  blocks: readonly SessionBlock[];
  viewOf: (block: SessionBlock) => BlockView;
  titleOf: (habitId: string) => string;
  timeZone: string;
  /** Shows the day too, for blocks of other days. */
  dated?: boolean;
  /** How many show before "See more"; all of them by default. */
  limit?: number;
  empty?: string;
  onOpen: (block: SessionBlock) => void;
}) {
  const { t, i18n } = useTranslation(['sessions', 'today']);
  const items = blocks.map((block) => {
    const { action, chip, notice, state, time } = viewOf(block);
    const live: CalendarBlockCardLiveProps =
      state === 'live' ? { live: true, liveLabel: t('blocks.state.live') } : {};
    return (
      <CalendarBlockCard
        key={block.instance}
        as="li"
        title={block.title}
        start={block.start_at}
        end={block.end_at}
        locale={i18n.language}
        timeZone={timeZone}
        {...(dated
          ? {
              timeFormat: {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              },
            }
          : {})}
        habits={[
          ...block.habits.map(titleOf),
          time,
          // The pill and the planned minutes already say the other two.
          ...(state === 'done' || state === 'missed' ? [t(`blocks.state.${state}`)] : []),
        ].join(' · ')}
        {...(notice ? { notice } : {})}
        onTitleClick={() => onOpen(block)}
        titleHint={t('today:detail.open')}
        {...live}
        action={
          <Stack gap={2} align="start">
            <Button
              type="button"
              icon={action.icon}
              aria-label={t('blocks.actionOf', { action: action.label, title: block.title })}
              {...blockedBy(action.disabledReason)}
              onClick={action.onSelect}
            >
              {action.label}
            </Button>
            {chip ? <StatusPill icon={Info}>{chip}</StatusPill> : null}
          </Stack>
        }
      />
    );
  });
  return (
    <CollapsibleSection
      title={title}
      {...(progress ? { progress } : {})}
      {...(limit ? { limit } : {})}
      columns={2}
      groups={[{ key: 'blocks', items }]}
      empty={empty ? <Text tone="muted">{empty}</Text> : null}
      moreLabel={(count) => t('today:sections.more', { count })}
      lessLabel={t('today:sections.less')}
    />
  );
}
