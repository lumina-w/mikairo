import {
  Button,
  type ButtonDisabledProps,
  CalendarBlockCard,
  type CalendarBlockCardLiveProps,
} from '@mikairo/ui';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/features/sessions/use-now';
import { BlockDetailDialog } from '@/features/today/detail/block-detail-dialog';
import type { DayOnScreen } from '@/features/today/today-habit-card';
import { useTimerDialog } from '@/features/today/timer-dialog';
import {
  type BlockStart,
  blockInTheWay,
  blockRuns,
  blocksInOrder,
  blockStart,
} from '@/features/today/today-order';
import { TodaySection } from '@/features/today/today-section';
import type { Today } from '@/features/today/use-today';
import { overlappingTitles } from '@/shared/lib/block-overlaps';
import { formatInstant } from '@/shared/lib/dates';

/**
 * The calendar blocks of the day. Every one shows its button to start a session; outside its hour
 * the button is disabled and says why (R15). A block that shares its hour with another names it,
 * and only the first of the two starts. Its title opens its detail, with the plan of its habits.
 * The title of the section counts the ones that ended.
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
  const { t, i18n } = useTranslation(['today', 'common']);
  const showTimer = useTimerDialog((store) => store.show);
  const now = useNow(when === 'today' && blocks.length > 0);
  const [openId, setOpenId] = useState<string>();
  if (blocks.length === 0) return null;
  const running = (block: Today['calendar_blocks'][number]) => blockRuns(block, now, readAt);
  const ended = blocks.filter((block) => !running(block) && now >= Date.parse(block.end_at)).length;

  const titleList = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const reason = (state: Exclude<BlockStart, 'open'>, start: string, title: string | undefined) =>
    t(`blocks.${state}`, {
      title,
      time: formatInstant(start, timeZone, i18n.language, { hour: 'numeric', minute: '2-digit' }),
    });

  const viewOf = (block: Today['calendar_blocks'][number]) => {
    const inProgress = running(block);
    const state =
      when === 'today' ? blockStart({ ...block, in_progress: inProgress }, now, blocks) : when;
    const overlaps = overlappingTitles(block, blocks);
    const linked = habits.filter((item) => block.habits.includes(item.habit.id));
    return {
      inProgress,
      linked,
      closedReason:
        state === 'open'
          ? undefined
          : reason(state, block.start_at, blockInTheWay(block, blocks)?.title),
      notice:
        overlaps.length > 0
          ? t('common:blockOverlap', { titles: titleList.format(overlaps) })
          : undefined,
      start: () => showTimer({ kind: 'session', habits: linked.map((item) => item.habit) }),
    };
  };
  const open = blocks.find((block) => block.instance === openId);
  const openView = open && viewOf(open);

  return (
    <>
      <TodaySection
        id="blocks"
        title={t(when === 'today' ? 'blocks.title' : 'blocks.titleOther')}
        progress={t('blocks.progress', { done: ended, count: blocks.length })}
        groups={[
          {
            key: 'blocks',
            items: blocksInOrder(blocks, readAt).map((block) => {
              const { inProgress, linked, closedReason, notice, start } = viewOf(block);
              const gate: ButtonDisabledProps = closedReason
                ? { disabled: true, disabledReason: closedReason }
                : {};
              const live: CalendarBlockCardLiveProps = inProgress
                ? { live: true, liveLabel: t('blocks.now') }
                : {};
              return (
                <CalendarBlockCard
                  key={block.instance}
                  as="li"
                  title={block.title}
                  start={block.start_at}
                  end={block.end_at}
                  locale={i18n.language}
                  timeZone={timeZone}
                  habits={linked.map((item) => item.habit.title).join(' · ')}
                  notice={notice}
                  onTitleClick={() => setOpenId(block.instance)}
                  titleHint={t('detail.open')}
                  {...live}
                  action={
                    <Button
                      type="button"
                      variant="primary"
                      icon={Play}
                      aria-label={t('blocks.startOf', { title: block.title })}
                      {...gate}
                      onClick={start}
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
      {open && openView ? (
        <BlockDetailDialog
          block={open}
          habits={openView.linked}
          timeZone={timeZone}
          notice={openView.notice}
          action={{
            label: t('card.startSession'),
            icon: Play,
            disabledReason: openView.closedReason,
            onSelect: openView.start,
          }}
          onClose={() => setOpenId(undefined)}
        />
      ) : null}
    </>
  );
}
