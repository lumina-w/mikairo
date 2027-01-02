import { Button, ListRow, ListSection, Pagination, SearchField, Stack } from '@mikairo/ui';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProtectableDay } from '@/features/gamification/protect-day-dialog';
import type { ShopFormat } from '@/features/gamification/shop-format';
import { type FreezeOption, useFreezeDay } from '@/features/gamification/use-gamification';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';

const PAGE_SIZE = 5;

/** A text as the search compares it, so "lectura rapida" finds "Lectura rápida". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** The habits whose name has the text, those a freeze can protect first, each group in its order. */
function matching(options: FreezeOption[], search: string): FreezeOption[] {
  const text = plain(search);
  return options
    .filter((option) => plain(option.title).includes(text))
    .sort((a, b) => Number(b.can_protect) - Number(a.can_protect));
}

/**
 * The habits of today, five a page with a search over all of them: each one is protected from its
 * row, or its row says why it cannot be.
 */
export function ProtectToday({
  online,
  held,
  format,
  onProtect,
}: {
  online: boolean;
  /** The freezes the person holds now. */
  held: number;
  format: ShopFormat;
  onProtect: (day: ProtectableDay) => void;
}) {
  const { t } = useTranslation(['shop', 'common']);
  const today = useFreezeDay(online);
  const [search, setSearch] = useState('');
  const [asked, setAsked] = useState(1);

  const day = today.data;
  const options = day?.habits ?? [];
  const found = matching(options, search);
  const pageCount = Math.ceil(found.length / PAGE_SIZE);
  // The list can shrink under the page shown, such as when a habit is archived elsewhere.
  const page = Math.min(asked, Math.max(pageCount, 1));
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const protectedToday = options.find((option) => option.reason === 'period_already_protected');
  const blockedReason = !online
    ? t('common:onlineOnly')
    : held === 0
      ? t('freeze.noneHeld')
      : undefined;
  const empty = day
    ? options.length > 0
      ? t('freeze.search.none')
      : t('freeze.daysEmpty')
    : today.isError
      ? t('freeze.daysFailed')
      : online
        ? t('freeze.daysLoading')
        : t('freeze.daysOffline');

  return (
    <Stack gap={3}>
      <ListSection
        title={day ? t('freeze.daysOf', { day: format.day(day.date) }) : t('freeze.days')}
        {...(protectedToday
          ? { footer: t('freeze.protectedToday', { habit: protectedToday.title }) }
          : {})}
        banner={
          options.length > 0 ? (
            <SearchField
              label={t('freeze.search.label')}
              placeholder={t('freeze.search.placeholder')}
              clearLabel={t('freeze.search.clear')}
              // Always there, so the list keeps its place when a search starts.
              resultsLabel={t('freeze.search.results', { count: found.length })}
              value={search}
              onValueChange={(text) => {
                setSearch(text);
                setAsked(1);
              }}
            />
          ) : null
        }
      >
        {day && shown.length > 0 ? (
          shown.map((option) =>
            option.can_protect ? (
              <ListRow
                key={option.habit}
                as="li"
                divider
                control="button"
                title={option.title}
                description={t('freeze.open')}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={ShieldCheck}
                    onClick={() =>
                      onProtect({
                        habitId: option.habit,
                        habitTitle: option.title,
                        periodStart: day.date,
                      })
                    }
                    {...blockedBy(blockedReason)}
                  >
                    {t('freeze.protect')}
                  </Button>
                }
              />
            ) : (
              <ListRow
                key={option.habit}
                as="li"
                divider
                title={option.title}
                {...(option.reason ? { description: t(`errors.${option.reason}`) } : {})}
              />
            ),
          )
        ) : (
          <ListRow as="li" title={empty} />
        )}
      </ListSection>
      <Pagination
        label={t('freeze.pages')}
        page={page}
        pageCount={pageCount}
        onPageChange={setAsked}
        pageLabel={(number) => t('pages.page', { page: number })}
        status={t('pages.status', { page, total: pageCount })}
        previousLabel={t('pages.previous')}
        nextLabel={t('pages.next')}
        firstPageReason={t('pages.first')}
        lastPageReason={t('pages.last')}
      />
    </Stack>
  );
}
