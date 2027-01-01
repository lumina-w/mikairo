import {
  Card,
  CoinAmount,
  CoinTable,
  type CoinTableRow,
  FeatureList,
  ListRow,
  ListSection,
  SplitTemplate,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarCheck, PencilLine, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { Wallet } from '@/features/gamification/use-wallet';

const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;
const HORIZONS = ['weekly', 'monthly', 'quarterly'] as const;

/** How coins are earned and lost (R18): habits by frequency and result, goals, and the rules. */
export function ShopEarn({ wallet, format }: { wallet: Wallet; format: ShopFormat }) {
  const { t } = useTranslation('shop');
  const headingId = useId();
  const rows: CoinTableRow[] = FREQUENCIES.map((frequency) => ({
    id: frequency,
    label: t(`coinTable.${frequency}`),
    coins: wallet.habit_coins[frequency],
  }));

  return (
    <SplitTemplate
      align="start"
      asideWidth="md"
      aside={
        <Card padding="md">
          <Stack gap={3}>
            <Text as="h2" variant="heading3">
              {t('rules.title')}
            </Text>
            <FeatureList
              density="compact"
              items={[
                {
                  icon: CalendarCheck,
                  title: t('rules.close.title'),
                  description: t('rules.close.body'),
                },
                {
                  icon: WalletIcon,
                  title: t('rules.floor.title'),
                  description: t('rules.floor.body'),
                },
                {
                  icon: PencilLine,
                  title: t('rules.edit.title'),
                  description: t('rules.edit.body'),
                },
                {
                  icon: ShieldCheck,
                  title: t('rules.horizon.title'),
                  description: t('rules.horizon.body', {
                    coins: wallet.horizon_bonus_coins,
                    max: wallet.streak_freeze_max_available,
                  }),
                },
              ]}
            />
          </Stack>
        </Card>
      }
    >
      <Stack gap={6}>
        <Card as="section" aria-labelledby={headingId} padding="md">
          <Stack gap={3}>
            <Text as="h2" id={headingId} variant="heading3">
              {t('earn.habits')}
            </Text>
            <Text variant="bodySm" tone="muted">
              {t('earn.habitsIntro')}
            </Text>
            <CoinTable
              caption={t('coinTable.caption')}
              locale={format.locale}
              rows={rows}
              labels={{
                amount: format.amount,
                frequency: t('coinTable.frequency'),
                minimum: t('coinTable.minimum'),
                partial: t('coinTable.partial'),
                target: t('coinTable.target'),
                failed: t('coinTable.failed'),
              }}
            />
          </Stack>
        </Card>
        <ListSection title={t('earn.goals')} footer={t('earn.goalsFooter')}>
          {HORIZONS.map((horizon) => {
            const coins = wallet.goal_coins[horizon];
            return (
              <ListRow
                key={horizon}
                as="li"
                divider
                title={t(`locks.horizon.${horizon}`)}
                description={t('earn.goalLine', {
                  subgoal: coins.subgoal_approved,
                  subgoalFailed: Math.abs(coins.subgoal_failed),
                })}
                trailing={
                  <Stack direction="horizontal" gap={3}>
                    <CoinAmount
                      amount={coins.approved}
                      label={format.amount(coins.approved)}
                      locale={format.locale}
                    />
                    <CoinAmount
                      amount={coins.failed}
                      label={format.amount(coins.failed)}
                      locale={format.locale}
                    />
                  </Stack>
                }
              />
            );
          })}
        </ListSection>
      </Stack>
    </SplitTemplate>
  );
}
