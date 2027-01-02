import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  SearchField,
  SkeletonRegion,
  Stack,
  Tabs,
  TabsActions,
} from '@mikairo/ui';
import { Plus, RefreshCw } from 'lucide-react';
import { type ReactNode, useContext, useDeferredValue, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import { HabitArchive } from '@/features/habits/habit-list/habit-archive';
import { HabitItem, type OpenedSummary } from '@/features/habits/habit-list/habit-item';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import { reviewReasons } from '@/features/habits/habit-list/habit-review';
import { HabitSection } from '@/features/habits/habit-list/habit-section';
import { LabelList } from '@/features/habits/habit-list/label-list';
import { OwnSubcategories } from '@/features/habits/habit-list/own-subcategories';
import { useHabitInventory } from '@/features/habits/habit-list/use-habit-inventory';
import { filtersFromAddress } from '@/features/habits/habit-list/use-habit-organize';
import { HabitSummaryDialog } from '@/features/habits/habit-summary/habit-summary-dialog';
import { ReactivateHabitDialog } from '@/features/habits/habit-summary/reactivate-habit-dialog';
import type { Habit } from '@/features/habits/use-habits';
import { goToSection } from '@/features/today/go-to-section';
import { SectionRegistryContext } from '@/features/today/section-registry';
import { TodaySection } from '@/features/today/today-section';
import { TodaySectionMenu, TodaySections } from '@/features/today/today-section-menu';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';

/** A text without case or accents, so "habito" finds "Hábito". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const SECTIONS = [
  { id: 'habitsBuild', kind: 'positive' },
  { id: 'habitsQuit', kind: 'negative' },
] as const;

/**
 * `/habits` (flow 07): every habit of the person in the tabs Active and Archived, with a title
 * search beside them. The active ones are in sections organized as the ones of Today, the ones to
 * review first and then the ones to build and to quit; the archived ones are a history. A habit, its
 * goal or its objective opens in its summary over the page.
 */
export function HabitsPage() {
  return (
    <TodaySections>
      <Habits />
    </TodaySections>
  );
}

function Habits() {
  const { t } = useTranslation(['categories', 'habitList', 'habitDetail']);
  const openForm = useOpenForm();
  const registry = useContext(SectionRegistryContext);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const query = plain(useDeferredValue(search).trim());
  const [opened, setOpened] = useState<OpenedSummary>();
  const [reactivating, setReactivating] = useState<Habit>();
  const [failure, setFailure] = useState<string>();
  // Clearing starts the lists again, so the filters chosen in their modals go too.
  const [round, setRound] = useState(0);
  const me = useMe();
  const tree = useLifeTree();
  const labels = useLabels();
  const tab = params.get('tab') === 'archived' ? 'archived' : 'active';
  const inventory = useHabitInventory(tab);
  const shownAddress = useRef<string>(undefined);

  const { entries } = inventory;
  const ownLabels = labels.data ?? [];
  const ownSubcategories = [...branchesOf(tree.data ?? []).values()].filter(
    ({ subcategory }) => subcategory.is_custom,
  );
  const today = todayIn(me.data?.timezone ?? deviceTimeZone());
  const ready = !inventory.isPending && !inventory.error;

  // The address names the section its filters are for (`kind`); without it they are for both.
  const kind = params.get('kind');
  const askedSection = SECTIONS.find((section) => section.kind === kind)?.id;
  const asked = filtersFromAddress(params);
  const toLabels = params.get('view') === 'label';
  const address = JSON.stringify([kind, toLabels, asked]);
  const target = askedSection ?? (toLabels ? 'habitsOwn' : undefined);
  const canLand = ready && (target !== 'habitsOwn' || !labels.isPending);

  // A link to a section, or to the labels, lands on it once the habits are on screen.
  useEffect(() => {
    if (!canLand || shownAddress.current === address) return;
    shownAddress.current = address;
    if (target && registry && tab === 'active') goToSection(registry, target, 'instant');
  }, [canLand, address, target, registry, tab]);

  const change = (patch: Record<string, string | null>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(patch))
          if (value) next.set(key, value);
          else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const clear = () => {
    setSearch('');
    setRound(round + 1);
    setParams(tab === 'archived' ? { tab } : {}, { replace: true });
  };

  const found = (list: readonly HabitEntry[]) =>
    query ? list.filter(({ habit }) => plain(habit.title).includes(query)) : list;
  const matches = found(entries);
  const review = matches.filter((entry) => reviewReasons(entry).length > 0);

  const create = (
    <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
      {t('habits.new')}
    </Button>
  );
  const noMatches = (
    <EmptyState
      illustration="empty-today"
      title={t('habits.empty.filtered.title')}
      action={
        <Button type="button" variant="ghost" onClick={clear}>
          {t('habits.empty.clear')}
        </Button>
      }
    >
      {t('habits.empty.filtered.body')}
    </EmptyState>
  );
  // The empty list offers the same button, so the title line leaves it out.
  const offered = ready && entries.length === 0;

  let body: ReactNode;
  if (inventory.isPending)
    body = (
      <SkeletonRegion label={t('habits.loading')}>
        <Stack gap={3}>
          <HabitCardSkeleton />
          <HabitCardSkeleton />
          <HabitCardSkeleton />
        </Stack>
      </SkeletonRegion>
    );
  else if (inventory.error)
    body = (
      <Banner
        tone="error"
        title={t('habits.failedTitle')}
        dismissLabel={t('habits.dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={inventory.refetch}
          >
            {t('habits.retry')}
          </Button>
        }
      >
        {t('habits.failed')}
      </Banner>
    );
  else if (entries.length === 0)
    body = (
      <EmptyState
        illustration={tab === 'archived' ? 'empty-archive' : 'empty-today'}
        title={t(`habits.empty.${tab}.title`)}
        action={create}
      >
        {t(`habits.empty.${tab}.body`)}
      </EmptyState>
    );
  else if (tab === 'archived')
    body = (
      <HabitArchive
        // Another address starts with its own filter.
        key={`${kind} ${round}`}
        matches={matches}
        query={query}
        initialKind={kind}
        empty={noMatches}
        onOpen={({ id, title }) => setOpened({ kind: 'habit', id, title })}
      />
    );
  else
    body = (
      <>
        {review.length > 0 ? (
          <TodaySection
            id="habitsReview"
            title={t('habitList:sections.review')}
            progress={t('habitList:sections.count', { count: review.length })}
            groups={[
              {
                key: 'all',
                items: review.map((entry) => (
                  <HabitItem key={entry.habit.id} entry={entry} view="cards" onOpen={setOpened} />
                )),
              },
            ]}
          />
        ) : null}
        {SECTIONS.map((section) => {
          const inside = entries.filter(({ habit }) => habit.kind === section.kind);
          return (
            <HabitSection
              // Another address starts with its own filters.
              key={`${section.id} ${address} ${round}`}
              id={section.id}
              entries={inside}
              matches={found(inside)}
              labels={labels.data ?? []}
              asked={!askedSection || askedSection === section.id ? asked : {}}
              day={today}
              searching={query !== ''}
              onOpen={setOpened}
            />
          );
        })}
        {matches.length === 0 ? noMatches : null}
      </>
    );

  const content = (
    <Stack gap={6}>
      <TabsActions>
        {/* Half of a wide row, and the whole one where there is no room for two columns. */}
        <Stack columns={2}>
          <SearchField
            labelHidden
            label={t('habits.search.label')}
            placeholder={t('habits.search.placeholder')}
            clearLabel={t('habits.search.clear')}
            value={search}
            onValueChange={(value) => {
              setSearch(value);
              change({ q: value.trim() || null });
            }}
          />
        </Stack>
      </TabsActions>
      {body}
      {tab === 'active' && ownLabels.length + ownSubcategories.length > 0 ? (
        <TodaySection
          id="habitsOwn"
          title={t('habitList:sections.own')}
          groups={[
            {
              key: 'all',
              items: [
                ...(ownLabels.length > 0
                  ? [
                      <li key="labels">
                        <LabelList labels={ownLabels} />
                      </li>,
                    ]
                  : []),
                ...(ownSubcategories.length > 0
                  ? [
                      <li key="subcategories">
                        <OwnSubcategories own={ownSubcategories} />
                      </li>,
                    ]
                  : []),
              ],
            },
          ]}
        />
      ) : null}
    </Stack>
  );

  const close = () => setOpened(undefined);
  return (
    <MainPage
      title={t('habits.title')}
      description={t('habits.description')}
      sectionMenu={<TodaySectionMenu />}
      actions={offered ? undefined : create}
    >
      <Stack gap={5}>
        {failure ? (
          <Banner
            tone="error"
            title={t('habitDetail:page.actionFailed')}
            dismissLabel={t('habits.dismiss')}
            onDismiss={() => setFailure(undefined)}
            action={null}
          >
            {failure}
          </Banner>
        ) : null}
        <Tabs
          aria-label={t('habits.tabs.label')}
          invalidLabel={t('habits.tabs.invalid')}
          value={tab}
          onValueChange={(value) => change({ tab: value === 'archived' ? 'archived' : null })}
          items={(['active', 'archived'] as const).map((value) => ({
            value,
            label: t(`habits.tabs.${value}`),
            panel: tab === value ? content : null,
          }))}
        />
      </Stack>
      {opened?.kind === 'habit' ? (
        <HabitSummaryDialog
          habitId={opened.id}
          title={opened.title}
          editable
          onReactivate={(habit) => {
            setFailure(undefined);
            setReactivating(habit);
          }}
          onClose={close}
        />
      ) : null}
      {reactivating ? (
        <ReactivateHabitDialog
          habit={reactivating}
          onError={setFailure}
          onClose={() => setReactivating(undefined)}
        />
      ) : null}
      {opened?.kind === 'goal' ? <GoalSummaryDialog goalId={opened.id} onClose={close} /> : null}
      {opened?.kind === 'objective' ? (
        <ObjectiveSummaryDialog objectiveId={opened.id} title={opened.title} onClose={close} />
      ) : null}
    </MainPage>
  );
}
