import { ListRow, ListSection, Stack, StatusPill } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { blockProgress, type SessionBlock } from '@/features/sessions/session-blocks';
import { BLOCK_MARKS } from '@/features/sessions/use-block-view';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import type { components } from '@/shared/api/schema.gen';

type FocusSession = components['schemas']['FocusSession'];

export interface WeekGroup {
  id: string;
  title: string;
  /** The habit of the group, for the link to it. */
  habit?: string;
  blocks: readonly SessionBlock[];
}

/** The blocks of the week behind a chart (flow 16), with their state, by habit or by day. */
export function WeekDialog({
  title,
  groups,
  sessions,
  now,
  timeZone,
  onClose,
}: {
  title: string;
  groups: readonly WeekGroup[];
  sessions: readonly FocusSession[];
  now: number;
  timeZone: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['sessions', 'today']);
  const when = (block: SessionBlock, dated: boolean) =>
    new Intl.DateTimeFormat(i18n.language, {
      ...(dated ? { weekday: 'short', day: 'numeric', month: 'short' } : {}),
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }).formatRange(new Date(block.start_at), new Date(block.end_at));
  return (
    <DetailDialog
      title={title}
      path={[]}
      detailTo="/calendar"
      detailLabel={t('today:detail.openCalendar')}
      onClose={onClose}
      tabs={[
        {
          value: 'week',
          label: title,
          panel: (
            <Stack gap={4}>
              {groups.map((group) => (
                <ListSection key={group.id} headingLevel="h3" title={group.title}>
                  {group.blocks.length === 0 ? (
                    <ListRow as="li" title={t('week.noBlocks')} />
                  ) : null}
                  {group.blocks.map((block) => {
                    const { state, focused, planned } = blockProgress(block, sessions, now);
                    const { icon, tone } = BLOCK_MARKS[state];
                    return (
                      <ListRow
                        key={block.instance}
                        as="li"
                        divider
                        title={block.title}
                        description={[
                          when(block, group.habit !== undefined),
                          state === 'pending'
                            ? t('blocks.planned', { count: planned })
                            : t('blocks.focused', { focused, planned }),
                        ].join(' · ')}
                        trailing={
                          <StatusPill icon={icon} tone={tone}>
                            {t(`blocks.state.${state}`)}
                          </StatusPill>
                        }
                      />
                    );
                  })}
                  {group.habit ? (
                    <ListRow as="li" divider control="chevron" title={t('week.openHabit')} asChild>
                      <RouterLink to={`/habits/${group.habit}`} onClick={onClose} />
                    </ListRow>
                  ) : null}
                </ListSection>
              ))}
            </Stack>
          ),
        },
      ]}
    />
  );
}
