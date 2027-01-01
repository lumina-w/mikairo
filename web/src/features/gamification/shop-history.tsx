import {
  Banner,
  Button,
  CoinAmount,
  ListRow,
  ListSection,
  Pagination,
  SelectField,
  Skeleton,
  SkeletonRegion,
  Stack,
} from '@mikairo/ui';
import { RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FreezeEventDialog } from '@/features/gamification/freeze-event-dialog';
import { useFreezeEventWords } from '@/features/gamification/freeze-event-words';
import { MovementDialog } from '@/features/gamification/movement-dialog';
import { useMovementWords } from '@/features/gamification/movement-words';
import type { ShopFormat } from '@/features/gamification/shop-format';
import {
  type CoinTransaction,
  type FreezeEvent,
  HISTORY_PAGE,
  type TransactionKind,
  useCoinTransactions,
  useFreezeEvents,
} from '@/features/gamification/use-gamification';

const ALL = 'all';
const KINDS: TransactionKind[] = ['habits', 'goals', 'purchases', 'bonuses'];
/** The freezes bought, earned and used: they move no coins, so they have a list of their own. */
const FREEZES = 'freezes';

/**
 * Every movement of coins by kind, or what happened to the freezes (flow 19 decisions 9 and 10):
 * ten a page, each row with its detail.
 */
export function ShopHistory({ online, format }: { online: boolean; format: ShopFormat }) {
  const { t } = useTranslation('shop');
  const [kind, setKind] = useState<TransactionKind | typeof FREEZES | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<CoinTransaction | null>(null);
  const [openEvent, setOpenEvent] = useState<FreezeEvent | null>(null);
  const showsFreezes = kind === FREEZES;
  const movements = useCoinTransactions({
    kind: showsFreezes ? undefined : kind,
    page,
    enabled: online && !showsFreezes,
  });
  const events = useFreezeEvents({ page, enabled: online && showsFreezes });
  const history = showsFreezes ? events : movements;
  const wordsOf = useMovementWords();
  const eventWordsOf = useFreezeEventWords(format);
  const count = history.data?.count ?? 0;
  const pageCount = Math.ceil(count / HISTORY_PAGE);
  const title = showsFreezes ? t('freezeEvents.title') : t('history.title');

  return (
    <Stack gap={4}>
      <SelectField
        label={t('filter.label')}
        placeholder={t('filter.all')}
        labels={{ empty: t('filter.empty') }}
        options={[
          { value: ALL, label: t('filter.all') },
          ...[...KINDS, FREEZES].map((value) => ({ value, label: t(`filter.${value}`) })),
        ]}
        value={kind ?? ALL}
        onValueChange={(value) => {
          setKind(value === FREEZES ? FREEZES : KINDS.find((item) => item === value));
          setPage(1);
        }}
      />
      {history.isError ? (
        <Banner
          tone="error"
          title={t('activity.failed')}
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={RotateCw}
              onClick={() => void history.refetch()}
            >
              {t('failure.tryAgain')}
            </Button>
          }
        >
          {t('activity.failedBody')}
        </Banner>
      ) : null}
      {history.data ? (
        <ListSection
          title={title}
          footer={t(showsFreezes ? 'freezeEvents.shown' : 'activity.shown', { count })}
        >
          {showsFreezes ? (
            events.data?.results.length ? (
              events.data.results.map((event) => {
                const words = eventWordsOf(event);
                return (
                  <ListRow
                    key={`${event.freeze}:${event.event}`}
                    as="li"
                    divider
                    control="chevron"
                    title={words.title}
                    description={words.line}
                    value={words.result}
                    onClick={() => setOpenEvent(event)}
                  />
                );
              })
            ) : (
              <ListRow as="li" title={t('freezeEvents.empty')} />
            )
          ) : !movements.data?.results.length ? (
            <ListRow as="li" title={kind ? t('filter.none') : t('history.empty')} />
          ) : (
            movements.data.results.map((movement) => {
              const words = wordsOf(movement);
              return (
                <ListRow
                  key={movement.id}
                  as="li"
                  divider
                  control="chevron"
                  title={words.title}
                  description={t('activity.line', {
                    reason: words.reason,
                    day: movement.period_start
                      ? format.day(movement.period_start)
                      : format.instant(movement.created_at),
                    balance: movement.balance_after,
                  })}
                  trailing={
                    <CoinAmount
                      amount={movement.amount}
                      label={format.amount(movement.amount)}
                      locale={format.locale}
                    />
                  }
                  onClick={() => setOpen(movement)}
                />
              );
            })
          )}
        </ListSection>
      ) : online ? (
        history.isError ? null : (
          <SkeletonRegion label={t('activity.loading')}>
            <Skeleton />
          </SkeletonRegion>
        )
      ) : (
        <ListSection title={title}>
          <ListRow as="li" title={t('activity.offline')} />
        </ListSection>
      )}
      <Pagination
        label={t('pages.label')}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
        pageLabel={(number) => t('pages.page', { page: number })}
        status={t('pages.status', { page, total: pageCount })}
        previousLabel={t('pages.previous')}
        nextLabel={t('pages.next')}
        firstPageReason={t('pages.first')}
        lastPageReason={t('pages.last')}
      />
      {open ? (
        <MovementDialog
          movement={open}
          words={wordsOf(open)}
          format={format}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {openEvent ? (
        <FreezeEventDialog
          event={openEvent}
          words={eventWordsOf(openEvent)}
          format={format}
          onClose={() => setOpenEvent(null)}
        />
      ) : null}
    </Stack>
  );
}
