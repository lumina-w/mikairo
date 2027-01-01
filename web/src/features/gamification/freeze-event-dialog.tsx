import { Dialog, ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { FreezeEventWords } from '@/features/gamification/freeze-event-words';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { FreezeEvent } from '@/features/gamification/use-gamification';

/** One event of a freeze in detail: what happened, what it means, when and, if used, the day. */
export function FreezeEventDialog({
  event,
  words,
  format,
  onClose,
}: {
  event: FreezeEvent;
  words: FreezeEventWords;
  format: ShopFormat;
  onClose: () => void;
}) {
  const { t } = useTranslation('shop');
  const navigate = useNavigate();
  const { href } = words;

  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={t('detail.close')}
      title={words.title}
      description={words.result}
      {...(href
        ? {
            actions: [
              {
                label: t('detail.open.habit'),
                variant: 'secondary',
                icon: ArrowRight,
                onSelect: () => void navigate(href),
              },
            ] as const,
          }
        : {})}
    >
      <Stack gap={4}>
        <Text variant="bodySm">{words.why}</Text>
        <ListSection title={t('detail.title')} headingLevel="h3">
          {event.date ? (
            <ListRow as="li" title={t('freezeEvents.day')} value={format.day(event.date)} />
          ) : null}
          <ListRow
            as="li"
            divider
            title={t('detail.recorded')}
            value={format.instant(event.occurred_at, true)}
          />
        </ListSection>
      </Stack>
    </Dialog>
  );
}
