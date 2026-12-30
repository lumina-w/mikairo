import { Button, CalendarBlockCard, type CalendarBlockCardLiveProps } from '@mikairo/ui';
import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useNow } from '@/features/sessions/use-now';
import type { DayOnScreen } from '@/features/today/today-habit-card';
import { type BlockStart, blockRuns, blocksInOrder, blockStart } from '@/features/today/today-order';
import { TodaySection } from '@/features/today/today-section';
import type { Today } from '@/features/today/use-today';
import { formatInstant } from '@/shared/lib/dates';

/**
 * The calendar blocks of the day. Every one shows its button to start a session; outside its hour
 * the button is disabled and says why (R15). The title counts the ones that ended.
 */
export function TodayBlocks({
  blocks,
  habits,
  when,
  readAt,
  timeZone,
}: {
  blocks: Today['calendar_blocks'];
  habits: Today['habits'];
  when: DayOnScreen;
  /** When the data was read, which also says which block is in progress. */
  readAt: number;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation('today');
  const navigate = useNavigate();
  const now = useNow(when === 'today' && blocks.length > 0);
  if (blocks.length === 0) return null;
  const running = (block: Today['calendar_blocks'][number]) => blockRuns(block, now, readAt);
  const ended = blocks.filter((block) => !running(block) && now >= Date.parse(block.end_at)).length;

  const reason = (state: Exclude<BlockStart, 'open'>, start: string) =>
    t(`blocks.${state}`, {
      time: formatInstant(start, timeZone, i18n.language, { hour: 'numeric', minute: '2-digit' }),
    });

  return (
    <TodaySection
      id="blocks"
      title={t(when === 'today' ? 'blocks.title' : 'blocks.titleOther')}
      progress={t('blocks.progress', { done: ended, count: blocks.length })}
      groups={[
        {
          key: 'blocks',
          items: blocksInOrder(blocks, readAt).map((block) => {
            const inProgress = running(block);
            const live: CalendarBlockCardLiveProps = inProgress
              ? { live: true, liveLabel: t('blocks.now') }
              : {};
            const state = when === 'today' ? blockStart({ ...block, in_progress: inProgress }, now) : 'otherDay';
            const gate: { disabled: true; disabledReason: string } | { disabled?: false } =
              state === 'open'
                ? {}
                : { disabled: true, disabledReason: reason(state, block.start_at) };
            return (
              <CalendarBlockCard
                key={block.instance}
                as="li"
                title={block.title}
                start={block.start_at}
                end={block.end_at}
                locale={i18n.language}
                timeZone={timeZone}
                habits={habits
                  .filter((item) => block.habits.includes(item.habit.id))
                  .map((item) => item.habit.title)
                  .join(' · ')}
                {...live}
                action={
                  <Button
                    type="button"
                    variant="primary"
                    icon={Play}
                    aria-label={t('blocks.startOf', { title: block.title })}
                    {...gate}
                    onClick={() => void navigate('/sessions')}
                  >
                    {t('card.startSession')}
                  </Button>
                }
              />
            );
          }),
        },
      ]}
    />
  );
}
