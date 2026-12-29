import {
  Button,
  EmptyState,
  FilterSheet,
  type FilterSheetValue,
  HabitCardSkeleton,
  HabitRow,
  type HabitRowArchivedProps,
  ListSection,
  LoadMore,
  SearchField,
  SegmentedControl,
  SkeletonRegion,
  Stack,
  Tabs,
  Banner,
} from '@mikairo/ui';
import { Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import {
  branchesOf,
  byArea,
  byLabel,
  type HabitGroup,
  rowStreak,
} from '@/features/habits/habit-list/habit-groups';
import { useHabitList } from '@/features/habits/habit-list/use-habit-list';
import type { Habit, HabitFilters } from '@/features/habits/use-habits';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { areaColor } from '@/shared/lib/life-areas';

const VIEWS = ['list', 'area', 'label'] as const;
type View = (typeof VIEWS)[number];
const FILTER_IDS = ['kind', 'link_type', 'area', 'category', 'label'] as const;

/** A tree name in the reader's language, the other one when it is missing (own subcategories). */
function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/**
 * `/habits` (flow 07, navigation.md): the habits in tabs Active and Archived, as a list, by area or
 * by label, with a title search and filters. The tab, the view and the filters live in the address.
 */
export function HabitsPage() {
  const { t, i18n } = useTranslation(['categories', 'habitForm']);
  const locale = i18n.language;
  const openForm = useOpenForm();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const deferredSearch = useDeferredValue(search.trim());
  const tree = useLifeTree();
  const labels = useLabels();

  const tab = params.get('tab') === 'archived' ? 'archived' : 'active';
  const view: View = VIEWS.find((item) => item === params.get('view')) ?? 'list';
  const chosen: FilterSheetValue = Object.fromEntries(
    FILTER_IDS.map((id) => [id, params.get(id) ? [params.get(id) ?? ''] : []]),
  );
  const first = (id: (typeof FILTER_IDS)[number]) => chosen[id]?.[0];
  const kind = first('kind');
  const linkType = first('link_type');
  const area = first('area');
  const category = first('category');
  const label = first('label');
  const filters: HabitFilters = {
    status: tab,
    ...(kind === 'positive' || kind === 'negative' ? { kind } : {}),
    ...(linkType === 'free' || linkType === 'calendar' ? { link_type: linkType } : {}),
    ...(area ? { area: area as NonNullable<HabitFilters['area']> } : {}),
    ...(category ? { category } : {}),
    ...(label ? { label } : {}),
    ...(deferredSearch ? { search: deferredSearch } : {}),
  };
  const list = useHabitList(filters);
  const filtered = FILTER_IDS.some((id) => first(id)) || deferredSearch !== '';
  const filterCount = FILTER_IDS.filter((id) => first(id)).length;

  // The categories offered are those of the chosen area; a link can name one without its area.
  const areaTree = tree.data?.find((item) =>
    area ? item.key === area : item.categories.some((child) => child.key === category),
  );
  const categoryTree = areaTree?.categories.find((item) => item.key === category);
  const listTitle =
    [areaTree, categoryTree].flatMap((item) => (item ? [nameIn(item, locale)] : [])).join(' · ') ||
    t('habits.listTitle');

  const branches = useMemo(() => branchesOf(tree.data ?? []), [tree.data]);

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

  const row = (habit: Habit, divider: boolean) => {
    const branch = branches.get(habit.subcategory);
    const streak = rowStreak(habit);
    const archivedProps: HabitRowArchivedProps =
      habit.status === 'archived' ? { archived: true, archivedLabel: t('habits.archived') } : {};
    const description = [
      branch ? nameIn(branch.subcategory, locale) : undefined,
      t(`habitForm:create.frequency.${habit.frequency}`),
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <HabitRow
        key={habit.id}
        as="li"
        asChild
        divider={divider}
        color={(branch && areaColor[branch.area.key]) ?? 'slate'}
        kind={habit.kind === 'negative' ? 'quit' : 'build'}
        kindLabel={t(`habits.kind.${habit.kind}`)}
        title={habit.title}
        description={description}
        locale={locale}
        {...(streak ? { streak: { ...streak, label: t('habits.streak') } } : {})}
        {...archivedProps}
      >
        <Link to={`/habits/${habit.id}`} />
      </HabitRow>
    );
  };

  const section = (group: HabitGroup) => (
    <ListSection
      key={group.key}
      title={group.title ?? (view === 'label' ? t('habits.noLabel') : t('habits.noArea'))}
    >
      {group.habits.map((habit, index) => row(habit, index < group.habits.length - 1))}
    </ListSection>
  );

  const habits = list.data?.habits ?? [];
  const groups: HabitGroup[] =
    view === 'area'
      ? byArea(habits, tree.data ?? [], (item) => nameIn(item, locale))
      : view === 'label'
        ? byLabel(habits, labels.data ?? [])
        : [{ key: 'all', title: listTitle, habits }];

  const create = (
    <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
      {t('habits.new')}
    </Button>
  );
  // The empty list offers the same button, so the title line leaves it out.
  const offered = list.isSuccess && habits.length === 0 && !filtered;
  const emptyKey = filtered ? 'filtered' : tab;
  let body: ReactNode;
  if (list.isPending)
    body = (
      <SkeletonRegion label={t('habits.loading')}>
        <Stack gap={3}>
          <HabitCardSkeleton />
          <HabitCardSkeleton />
          <HabitCardSkeleton />
        </Stack>
      </SkeletonRegion>
    );
  else if (list.isError && habits.length === 0)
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
            onClick={() => void list.refetch()}
          >
            {t('habits.retry')}
          </Button>
        }
      >
        {t('habits.failed')}
      </Banner>
    );
  else if (habits.length === 0)
    body = (
      <EmptyState
        illustration={tab === 'archived' && !filtered ? 'empty-archive' : 'empty-today'}
        title={t(`habits.empty.${emptyKey}.title`)}
        action={
          filtered ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearch('');
                change({
                  q: null,
                  kind: null,
                  link_type: null,
                  area: null,
                  category: null,
                  label: null,
                });
              }}
            >
              {t('habits.empty.clear')}
            </Button>
          ) : (
            create
          )
        }
      >
        {t(`habits.empty.${emptyKey}.body`)}
      </EmptyState>
    );
  else
    body = (
      <Stack gap={6}>
        {groups.map(section)}
        <LoadMore
          hasMore={list.hasNextPage}
          loading={list.isFetchingNextPage}
          loadingReason={t('habits.loadingMore')}
          label={t('habits.loadMore')}
          status={t('habits.shown', { shown: habits.length, total: list.data?.total ?? 0 })}
          {...(list.isFetchNextPageError ? { error: t('habits.loadMoreFailed') } : {})}
          onLoadMore={() => void list.fetchNextPage()}
        />
      </Stack>
    );

  const content = (
    <Stack gap={4}>
      <Stack direction="horizontal" gap={3} wrap>
        <SearchField
          label={t('habits.search.label')}
          placeholder={t('habits.search.placeholder')}
          clearLabel={t('habits.search.clear')}
          value={search}
          onValueChange={(value) => {
            setSearch(value);
            change({ q: value.trim() || null });
          }}
        />
        <Button
          type="button"
          variant="secondary"
          icon={SlidersHorizontal}
          onClick={() => setFiltersOpen(true)}
        >
          {filterCount > 0
            ? t('habits.filters.openCount', { count: filterCount })
            : t('habits.filters.open')}
        </Button>
      </Stack>
      <SegmentedControl
        aria-label={t('habits.views.name')}
        value={view}
        onValueChange={(value) => change({ view: value === 'list' ? null : value })}
        options={[
          { value: 'list', label: t('habits.views.list') },
          { value: 'area', label: t('habits.views.area') },
          { value: 'label', label: t('habits.views.label') },
        ]}
      />
      {body}
    </Stack>
  );

  return (
    <MainPage
      title={t('habits.title')}
      description={t('habits.description')}
      actions={offered ? undefined : create}
    >
      <Tabs
        aria-label={t('habits.tabs.label')}
        invalidLabel={t('habits.tabs.invalid')}
        value={tab}
        onValueChange={(value) => change({ tab: value === 'archived' ? 'archived' : null })}
        items={[
          {
            value: 'active',
            label: t('habits.tabs.active'),
            panel: tab === 'active' ? content : null,
          },
          {
            value: 'archived',
            label: t('habits.tabs.archived'),
            panel: tab === 'archived' ? content : null,
          },
        ]}
      />
      <FilterSheet
        open={filtersOpen}
        title={t('habits.filters.title')}
        applyLabel={t('habits.filters.apply')}
        clearLabel={t('habits.filters.clear')}
        closeLabel={t('habits.filters.close')}
        defaultValue={chosen}
        onClose={() => setFiltersOpen(false)}
        onApply={(value) => {
          const next = Object.fromEntries(FILTER_IDS.map((id) => [id, value[id]?.[0] ?? null]));
          // A category belongs to one area: choosing another area leaves it out.
          if (next.area !== (area ?? null)) next.category = null;
          change(next);
          setFiltersOpen(false);
        }}
        filters={[
          {
            id: 'kind',
            label: t('habits.filters.kind'),
            selectionMode: 'single',
            allLabel: t('habits.filters.all'),
            options: [
              { value: 'positive', label: t('habits.kind.positive') },
              { value: 'negative', label: t('habits.kind.negative') },
            ],
          },
          {
            id: 'link_type',
            label: t('habits.filters.linkType'),
            selectionMode: 'single',
            allLabel: t('habits.filters.all'),
            options: [
              { value: 'free', label: t('habits.filters.free') },
              { value: 'calendar', label: t('habits.filters.calendar') },
            ],
          },
          {
            id: 'area',
            label: t('habits.filters.area'),
            selectionMode: 'single',
            allLabel: t('habits.filters.all'),
            options: (tree.data ?? []).map((item) => ({
              value: item.key,
              label: nameIn(item, locale),
              color: areaColor[item.key] ?? 'slate',
            })),
          },
          ...(areaTree
            ? [
                {
                  id: 'category',
                  label: t('habits.filters.category'),
                  selectionMode: 'single' as const,
                  allLabel: t('habits.filters.all'),
                  options: areaTree.categories.map((item) => ({
                    value: item.key,
                    label: nameIn(item, locale),
                  })),
                },
              ]
            : []),
          {
            id: 'label',
            label: t('habits.filters.label'),
            selectionMode: 'single',
            allLabel: t('habits.filters.all'),
            options: (labels.data ?? []).map((item) => ({ value: item.id, label: item.name })),
          },
        ]}
      />
    </MainPage>
  );
}
