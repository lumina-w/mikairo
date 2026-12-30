import { CoinAmount, Dialog, ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { MovementWords } from '@/features/gamification/movement-words';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { CoinTransaction } from '@/features/gamification/use-gamification';

/** One movement of coins in detail: what happened, why, when, and the balance before and after. */
export function MovementDialog({
  movement,
  words,
  format,
  onClose,
}: {
  movement: CoinTransaction;
  words: MovementWords;
  format: ShopFormat;
  onClose: () => void;
}) {
  const { t } = useTranslation('shop');
  const navigate = useNavigate();
  const { target } = words;
  const number = (value: number) => new Intl.NumberFormat(format.locale).format(value);

  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={t('detail.close')}
      title={words.title}
      description={words.reason}
      {...(target
        ? {
            actions: [
              {
                label: t(`detail.open.${target.kind}`),
                variant: 'secondary',
                icon: ArrowRight,
                onSelect: () => void navigate(target.href),
              },
            ] as const,
          }
        : {})}
    >
      <Stack gap={4}>
        <Text variant="bodySm">{words.why}</Text>
        <ListSection title={t('detail.title')} headingLevel="h3">
          <ListRow
            as="li"
            title={t('detail.coins')}
            trailing={
              <CoinAmount
                amount={movement.amount}
                label={format.amount(movement.amount)}
                locale={format.locale}
              />
            }
          />
          {movement.period_start ? (
            <ListRow
              as="li"
              divider
              title={t('detail.period')}
              value={format.day(movement.period_start)}
            />
          ) : null}
          <ListRow
            as="li"
            divider
            title={t('detail.recorded')}
            value={format.instant(movement.created_at, true)}
          />
          <ListRow
            as="li"
            divider
            title={t('detail.before')}
            value={number(movement.balance_after - movement.amount)}
          />
          <ListRow
            as="li"
            divider
            title={t('detail.after')}
            value={number(movement.balance_after)}
          />
        </ListSection>
      </Stack>
    </Dialog>
  );
}
