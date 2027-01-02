import {
  Card,
  ChipGroup,
  FeatureList,
  KpiCard,
  type KpiCardProps,
  SegmentedControl,
  Stack,
  Text,
} from '@mikairo/ui';
import {
  CalendarCheck,
  Check,
  CircleCheck,
  CircleX,
  ListChecks,
  ListX,
  LogOut,
  PencilLine,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { Wallet } from '@/features/gamification/use-wallet';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

const SECTIONS = ['habits', 'goals', 'rules'] as const;
const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;
const HORIZONS = ['monthly', 'weekly', 'quarterly'] as const;

type Amount = Pick<KpiCardProps, 'delta' | 'icon' | 'iconTone' | 'label' | 'value'>;

/** Four signed amounts in equal cards: a row of four, or two rows of two on a phone. */
function Amounts({ items, locale }: { items: Amount[]; locale: string }) {
  const phone = useMediaQuery(PHONE_QUERY);
  const rows = phone ? [items.slice(0, 2), items.slice(2)] : [items];
  return (
    <Stack gap={3}>
      {rows.map((row, index) => (
        <Stack key={index} direction="horizontal" gap={3}>
          {row.map((item) => (
            <KpiCard
              key={item.label}
              fill
              locale={locale}
              numberFormat={{ signDisplay: 'exceptZero' }}
              {...item}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

function HabitCoins({ wallet, format }: { wallet: Wallet; format: ShopFormat }) {
  const { t } = useTranslation('shop');
  const [frequency, setFrequency] = useState<(typeof FREQUENCIES)[number]>('daily');
  const coins = wallet.habit_coins[frequency];
  const words = (result: 'target' | 'partial' | 'minimum' | 'failed') => ({
    label: t(`earn.result.${result}`),
    delta: t(`earn.resultWhen.${result}`),
    value: coins[result],
  });
  return (
    <Stack gap={4}>
      <Text variant="bodySm" tone="muted">
        {t('earn.habitsIntro')}
      </Text>
      <ChipGroup
        label={t('earn.frequencyLabel')}
        options={FREQUENCIES.map((value) => ({ value, label: t(`earn.frequency.${value}`) }))}
        value={frequency}
        onValueChange={(value) =>
          setFrequency(FREQUENCIES.find((item) => item === value) ?? frequency)
        }
      />
      <Amounts
        locale={format.locale}
        items={[
          { icon: Target, iconTone: 'reward', ...words('target') },
          { icon: TrendingUp, iconTone: 'action', ...words('partial') },
          { icon: Check, iconTone: 'action', ...words('minimum') },
          { icon: X, iconTone: 'warning', ...words('failed') },
        ]}
      />
    </Stack>
  );
}

function GoalCoins({ wallet, format }: { wallet: Wallet; format: ShopFormat }) {
  const { t } = useTranslation('shop');
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>('monthly');
  const coins = wallet.goal_coins[horizon];
  // The goal of a quarter is the main objective (decision 11).
  const kind = horizon === 'quarterly' ? 'objective' : 'goal';
  return (
    <Stack gap={4}>
      <Text variant="bodySm" tone="muted">
        {t('earn.goalsIntro')}
      </Text>
      <ChipGroup
        label={t('earn.horizonLabel')}
        options={HORIZONS.map((value) => ({ value, label: t(`earn.goal.${value}`) }))}
        value={horizon}
        onValueChange={(value) => setHorizon(HORIZONS.find((item) => item === value) ?? horizon)}
      />
      <Amounts
        locale={format.locale}
        items={[
          {
            icon: CircleCheck,
            iconTone: 'reward',
            label: t(`earn.closed.${kind}Approved`),
            delta: t('earn.closedWhen.approved'),
            value: coins.approved,
          },
          {
            icon: CircleX,
            iconTone: 'warning',
            label: t(`earn.closed.${kind}Failed`),
            delta: t('earn.closedWhen.failed'),
            value: coins.failed,
          },
          {
            icon: ListChecks,
            iconTone: 'reward',
            label: t('earn.closed.subgoalApproved'),
            delta: t('earn.closedWhen.subgoalApproved'),
            value: coins.subgoal_approved,
          },
          {
            icon: ListX,
            iconTone: 'warning',
            label: t('earn.closed.subgoalFailed'),
            delta: t('earn.closedWhen.subgoalFailed'),
            value: coins.subgoal_failed,
          },
        ]}
      />
      <Text variant="bodySm" tone="muted">
        {t('earn.goalsLock')}
      </Text>
    </Stack>
  );
}

function CoinRules({ wallet }: { wallet: Wallet }) {
  const { t } = useTranslation('shop');
  return (
    <Card padding="md">
      <FeatureList
        density="compact"
        aria-label={t('rules.title')}
        items={[
          {
            icon: CalendarCheck,
            title: t('rules.close.title'),
            description: t('rules.close.body'),
          },
          { icon: WalletIcon, title: t('rules.floor.title'), description: t('rules.floor.body') },
          { icon: PencilLine, title: t('rules.edit.title'), description: t('rules.edit.body') },
          {
            icon: ShieldCheck,
            title: t('rules.horizon.title'),
            description: t('rules.horizon.body', {
              coins: wallet.horizon_bonus_coins,
              max: wallet.streak_freeze_max_available,
            }),
          },
          {
            icon: LogOut,
            title: t('rules.leave.title'),
            description: t('rules.leave.body', { count: wallet.focus_leave_coins }),
          },
        ]}
      />
    </Card>
  );
}

/**
 * How coins are earned and lost (R18), one thing at a time: what a habit of one frequency moves by
 * its result, what a goal of one length moves when it closes, or the rules of the balance.
 */
export function ShopEarn({ wallet, format }: { wallet: Wallet; format: ShopFormat }) {
  const { t } = useTranslation('shop');
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('habits');
  return (
    <Stack gap={4}>
      <SegmentedControl
        aria-label={t('earn.sections.label')}
        options={[
          { value: 'habits', label: t('earn.sections.habits') },
          { value: 'goals', label: t('earn.sections.goals') },
          { value: 'rules', label: t('earn.sections.rules') },
        ]}
        value={section}
        onValueChange={(value) => setSection(SECTIONS.find((item) => item === value) ?? section)}
      />
      {section === 'habits' ? <HabitCoins wallet={wallet} format={format} /> : null}
      {section === 'goals' ? <GoalCoins wallet={wallet} format={format} /> : null}
      {section === 'rules' ? <CoinRules wallet={wallet} /> : null}
    </Stack>
  );
}
