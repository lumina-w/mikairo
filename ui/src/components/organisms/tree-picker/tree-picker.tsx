import * as RadioGroup from '@radix-ui/react-radio-group';
import { ChevronLeft, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, type ButtonDisabledProps } from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Label } from '@/components/atoms/label/label';
import { Radio } from '@/components/atoms/radio/radio';
import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { ListRow } from '@/components/molecules/list-row/list-row';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { SkeletonRegion } from '@/components/molecules/skeleton-region/skeleton-region';
import { Tabs } from '@/components/molecules/tabs/tabs';
import { cn } from '@/lib/cn';

/** Whether the habits of a subcategory build something (positive) or quit something (negative). */
export type TreePickerPolarity = 'build' | 'quit';

/** One subcategory of `GET /life-areas/tree`, in the person's language. */
export interface TreePickerSubcategory {
  /** True for one the person created with "Other"; it lists after the factory ones. */
  custom?: boolean;
  /** The id of the subcategory, the value the picker reports. */
  id: string;
  /**
   * Search words in the person's language, `keywords_es` or `keywords_en`, such as "agua" and
   * "hidratación" for Water; empty or left out for the person's own subcategories.
   */
  keywords?: readonly string[];
  /** The name, `name_es` or `name_en` by the person's language. */
  name: string;
  /** The polarity, fixed when the subcategory is created; it decides the kind of habit. */
  polarity: TreePickerPolarity;
}

/** One category of an area, with its subcategories. */
export interface TreePickerCategory {
  /** The key of the category, which "Other" receives. */
  key: string;
  /** The name, in the person's language. */
  name: string;
  /** Its subcategories, factory and the person's own, in any order. */
  subcategories: readonly TreePickerSubcategory[];
}

/** One life area, with its categories. */
export interface TreePickerArea {
  /** Its categories, in the order they show. */
  categories: readonly TreePickerCategory[];
  /** One line on what the area covers, under its name. */
  description?: string;
  /** The key of the area. */
  key: string;
  /** The name, in the person's language. */
  name: string;
}

/** Where the picker opens: an area, or a category inside it. */
export interface TreePickerPath {
  /** The key of the open area. */
  area: string;
  /** The key of the open category of that area; leave it out to open the area's categories. */
  category?: string;
}

/** The tabs on screen, told to `pages.onShow`. */
export interface TreePickerShownTabs {
  /** What the tabs split: the key of the open category, or the search. */
  list: string;
  /** The id of the open tab, one of `tabs`. */
  open: string;
  /** The ids of the tabs, in order. */
  tabs: string[];
}

/** Splits the subcategories in tabs, so a long category fits a page that must not scroll. */
export interface TreePickerPages {
  /** The words of a tab from the first and the last row it holds, such as "1 to 4". */
  label: (first: number, last: number) => string;
  /** Read after the label of the tab that holds the chosen subcategory, such as "chosen". */
  mark: string;
  /** Names the tab list, such as "Groups of subcategories". */
  name: string;
  /**
   * Called with the tabs on screen each time they or the open one change, and with null once there
   * are none, so the product can wait until the person has opened them all. Pass a stable function.
   */
  onShow?: (shown: TreePickerShownTabs | null) => void;
  /** The rows of each tab; search results, one line taller, show one less. */
  size: number;
}

/** The tabs a tab list holds at most. */
const MAX_PAGES = 4;

/** The words the picker draws, passed by the product in its language. */
export interface TreePickerLabels {
  /** The name of the button that goes back to the areas, such as "Back to areas". */
  backToAreas: string;
  /** The name of the button that goes back to the categories, such as "Back to categories". */
  backToCategories: string;
  /** The polarity of a subcategory that builds, such as "Build". */
  build: string;
  /** Said once to screen readers while the tree loads, such as "Loading areas"; the legend by default. */
  loading?: string;
  /** The button after the subcategories that creates one, such as "Other". */
  other: string;
  /** The polarity of a subcategory that quits, such as "Quit". */
  quit: string;
}

/** At the limit of own subcategories the Other button stays focusable, blocked, and says why. */
export type TreePickerOtherProps =
  | { otherDisabled?: false; otherDisabledReason?: never }
  | {
      /** Blocks the Other button, such as at 30 own subcategories. It then needs `otherDisabledReason`. */
      otherDisabled: true;
      /** Why no subcategory can be created, shown in the button's tooltip. */
      otherDisabledReason: string;
    };

/**
 * With `searchLabel` the picker gains a SearchField that finds subcategories in the whole tree by
 * name and by their keywords, ignoring case and accents.
 */
export type TreePickerSearchProps =
  | {
      /** Shown in place of the results when nothing matches, such as "No subcategory matches". */
      noMatchesLabel?: never;
      /** Names the clear button of the search field, such as "Clear search". */
      searchClearLabel?: never;
      /** The visible label of the search field, such as "Search the tree"; it turns search on. */
      searchLabel?: never;
      /** An example of what to search, such as "Water". */
      searchPlaceholder?: never;
      /** The count of matches in words, such as "3 found", announced as the person types. */
      searchResultsLabel?: never;
    }
  | {
      /** Shown in place of the results when nothing matches, such as "No subcategory matches". */
      noMatchesLabel: string;
      /** Names the clear button of the search field, such as "Clear search". */
      searchClearLabel: string;
      /** The visible label of the search field, such as "Search the tree"; it turns search on. */
      searchLabel: string;
      /** An example of what to search, such as "Water". */
      searchPlaceholder: string;
      /** The count of matches in words, such as "3 found", announced as the person types. */
      searchResultsLabel?: (count: number) => string;
    };

export type TreePickerProps = TreePickerOtherProps &
  TreePickerSearchProps & {
    /** The tree, already filtered by the product when it only offers some areas. */
    areas: readonly TreePickerArea[];
    /** Extra classes for layout, such as a margin; never to restyle the component. */
    className?: string;
    /** The level the picker opens at; by default the level of the chosen subcategory, else the areas. */
    defaultPath?: TreePickerPath;
    /** The search the picker opens with, such as the one the person typed before going back. */
    defaultQuery?: string;
    /** The subcategory chosen at first when the picker owns its state. */
    defaultValue?: string;
    /** The error under the picker, such as "Choose a subcategory"; it is announced. */
    error?: string;
    /** The level of the headings of the open area and category, from the page outline; `2` by default. */
    headingLevel?: 2 | 3;
    /** A hint under the picker, read with the subcategories. */
    hint?: string;
    /** The words the picker draws. */
    labels: TreePickerLabels;
    /** The question the picker answers, such as "Where does this habit belong?"; it names the group. */
    legend: string;
    /** Hides the legend on screen and keeps it for assistive technology, when a heading already asks it. */
    legendHidden?: boolean;
    /** Shown in place of the areas when the tree has none, such as "No areas to choose from". */
    emptyLabel?: string;
    /** Draws skeleton rows in a SkeletonRegion in place of the areas while `GET /life-areas/tree` loads. */
    loading?: boolean;
    /** The language the search folds case in, such as `es`; the browser's by default. */
    locale?: string;
    /** Runs with the key of the open category when the person asks for "Other". */
    onOther: (categoryKey: string) => void;
    /** Called with the id of the subcategory the person chooses. */
    onValueChange?: (value: string) => void;
    /**
     * Shows the subcategories in tabs of `size` rows, four tabs at most: a category with more fills
     * each tab further, and a search shows only its first matches. The search field then shows on
     * the areas alone, to leave its room to the rows, and more than four areas take two columns in a
     * wide container. Left out, every row shows in one list.
     */
    pages?: TreePickerPages;
    /** The chosen subcategory when the product owns the state; pair it with `onValueChange`. */
    value?: string;
  };

type Focus = { to: 'heading' } | { index: number; to: 'row' } | null;

function locate(areas: readonly TreePickerArea[], id: string | undefined) {
  if (!id) return undefined;
  for (const area of areas) {
    for (const category of area.categories) {
      const subcategory = category.subcategories.find((item) => item.id === id);
      if (subcategory) return { area, category, subcategory };
    }
  }
  return undefined;
}

/** Folds case and accents, so "hidratacion" finds "Hidratación" and "AGUA" finds "agua". */
function fold(text: string, locale?: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale);
}

/** One subcategory found by the search, with where it sits in the tree. */
export interface TreePickerMatch {
  area: TreePickerArea;
  category: TreePickerCategory;
  subcategory: TreePickerSubcategory;
}

/**
 * The subcategories of the whole tree whose name or keywords hold every word of the search, those
 * found by name first, each group in the order of the tree.
 */
export function searchTree(
  areas: readonly TreePickerArea[],
  query: string,
  locale?: string,
): TreePickerMatch[] {
  const words = fold(query, locale).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const byName: TreePickerMatch[] = [];
  const byKeyword: TreePickerMatch[] = [];
  for (const area of areas) {
    for (const category of area.categories) {
      for (const subcategory of category.subcategories) {
        const name = fold(subcategory.name, locale);
        const keywords = (subcategory.keywords ?? []).map((word) => fold(word, locale));
        const found = (word: string) =>
          name.includes(word) || keywords.some((keyword) => keyword.includes(word));
        if (!words.every(found)) continue;
        const match = { area, category, subcategory };
        if (words.every((word) => name.includes(word))) byName.push(match);
        else byKeyword.push(match);
      }
    }
  }
  return [...byName, ...byKeyword];
}

const frame = 'm-0 list-none overflow-hidden rounded-card border border-border bg-surface p-0';

/**
 * Places a habit in the life area tree in three steps: a list of areas, the categories of the
 * open area, then the subcategories of the open category as a radio group, factory ones first,
 * then the person's own, then the Other button that creates one. Each step names itself in a
 * heading with a back button; moving between steps moves the focus to that heading, and going
 * back returns it to the row that opened the step.
 */
export function TreePicker({
  areas,
  className,
  defaultPath,
  defaultQuery = '',
  defaultValue,
  emptyLabel,
  error,
  headingLevel = 2,
  hint,
  labels,
  legend,
  legendHidden = false,
  loading = false,
  locale,
  noMatchesLabel,
  onOther,
  onValueChange,
  otherDisabled,
  otherDisabledReason,
  pages,
  searchClearLabel,
  searchLabel,
  searchPlaceholder,
  searchResultsLabel,
  value,
}: TreePickerProps) {
  const id = useId();
  const legendId = `${id}-legend`;
  const headingId = `${id}-heading`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [own, setOwn] = useState(defaultValue ?? '');
  const current = value ?? own;
  const chosen = locate(areas, current);
  // The focus to move once the level renders travels with the level, so it applies once per move.
  const [nav, setNav] = useState<{ focus: Focus; path: Partial<TreePickerPath> }>(() => {
    if (defaultPath) return { focus: null, path: defaultPath };
    const start = locate(areas, value ?? defaultValue);
    return {
      focus: null,
      path: start ? { area: start.area.key, category: start.category.key } : {},
    };
  });
  const { path } = nav;
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState(defaultQuery);
  const searching = searchLabel !== undefined && query.trim() !== '';
  const matches = searching ? searchTree(areas, query, locale) : [];

  const area = areas.find((item) => item.key === path.area);
  const category = area?.categories.find((item) => item.key === path.category);
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  useEffect(() => {
    const target = nav.focus;
    if (target?.to === 'heading') document.getElementById(headingId)?.focus();
    if (target?.to === 'row') {
      listRef.current?.children[target.index]?.querySelector<HTMLElement>('a, button')?.focus();
    }
  }, [headingId, nav]);

  const choose = (next: string) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  const placeholder = (text: string) => (
    <Text as="p" variant="bodySm" tone="muted" data-part="empty" className="py-3">
      {text}
    </Text>
  );

  const open = (next: Partial<TreePickerPath>) => setNav({ focus: { to: 'heading' }, path: next });
  const back = (next: Partial<TreePickerPath>, index: number) =>
    setNav({ focus: { index, to: 'row' }, path: next });

  const heading = (
    title: string,
    eyebrow: string | undefined,
    onBack: () => void,
    backLabel: string,
  ) => (
    <div className="flex items-start gap-1">
      <IconButton
        variant="ghost"
        icon={ChevronLeft}
        aria-label={backLabel}
        onClick={onBack}
        className="-ms-3 shrink-0"
      />
      <div className="flex min-h-tap min-w-0 flex-col justify-center">
        {eyebrow && (
          <Text as="span" variant="caption" tone="muted">
            {eyebrow}
          </Text>
        )}
        <Text
          as={Heading}
          id={headingId}
          tabIndex={-1}
          variant="heading3"
          className="focus:outline-none"
        >
          {title}
        </Text>
      </div>
    </div>
  );

  let body: ReactNode;
  if (loading) {
    body = (
      <SkeletonRegion label={labels.loading ?? legend}>
        <div className={cn(frame, 'divide-y divide-border')}>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex min-h-tap flex-col justify-center gap-1 px-inset-control py-2.5"
            >
              <span className="flex h-lh items-center text-style-label">
                <Skeleton width="40%" />
              </span>
              <span className="flex h-lh items-center text-style-caption">
                <Skeleton width="70%" />
              </span>
            </div>
          ))}
        </div>
      </SkeletonRegion>
    );
  } else if (searching) {
    body =
      matches.length === 0 ? (
        placeholder(noMatchesLabel ?? '')
      ) : (
        <SubcategoryRows
          // A new search starts on its first tab.
          key={query}
          list={`search:${query}`}
          rows={matches}
          pages={pages && { ...pages, size: Math.max(1, pages.size - 1) }}
          labels={labels}
          value={current}
          onValueChange={(next) => {
            choose(next);
            const found = locate(areas, next);
            // Clearing the search then shows the category of the choice.
            if (found)
              setNav({ focus: null, path: { area: found.area.key, category: found.category.key } });
          }}
          aria-labelledby={legendId}
          aria-describedby={describedBy}
          invalid={Boolean(error)}
        />
      );
  } else if (areas.length === 0 && emptyLabel) {
    body = placeholder(emptyLabel);
  } else if (area && category) {
    const ordered = [
      ...category.subcategories.filter((item) => !item.custom),
      ...category.subcategories.filter((item) => item.custom),
    ];
    const blocked: ButtonDisabledProps = otherDisabled
      ? { disabled: true, disabledReason: otherDisabledReason }
      : {};
    body = (
      <>
        {heading(
          category.name,
          area.name,
          () =>
            back(
              { area: area.key },
              area.categories.findIndex((item) => item.key === category.key),
            ),
          labels.backToCategories,
        )}
        {ordered.length > 0 && (
          <SubcategoryRows
            key={category.key}
            list={category.key}
            rows={ordered.map((subcategory) => ({ subcategory }))}
            pages={
              pages && {
                ...pages,
                size: Math.max(pages.size, Math.ceil(ordered.length / MAX_PAGES)),
              }
            }
            labels={labels}
            value={current}
            onValueChange={choose}
            aria-labelledby={headingId}
            aria-describedby={describedBy}
            invalid={Boolean(error)}
          />
        )}
        <div>
          <Button
            {...blocked}
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => onOther(category.key)}
          >
            {labels.other}
          </Button>
        </div>
      </>
    );
  } else if (area) {
    body = (
      <>
        {heading(
          area.name,
          undefined,
          () =>
            back(
              {},
              areas.findIndex((item) => item.key === area.key),
            ),
          labels.backToAreas,
        )}
        <ul ref={listRef} aria-labelledby={headingId} className={frame}>
          {area.categories.map((item) => (
            <ListRow
              key={item.key}
              as="li"
              divider
              control="chevron"
              title={item.name}
              value={chosen?.category.key === item.key ? chosen.subcategory.name : undefined}
              onClick={() => open({ area: area.key, category: item.key })}
            />
          ))}
        </ul>
      </>
    );
  } else {
    body = (
      <ul
        ref={listRef}
        aria-labelledby={legendId}
        className={cn(frame, pages && areas.length > MAX_PAGES && '@wide:grid @wide:grid-cols-2')}
      >
        {areas.map((item) => (
          <ListRow
            key={item.key}
            as="li"
            divider
            control="chevron"
            title={item.name}
            description={item.description}
            value={chosen?.area.key === item.key ? chosen.subcategory.name : undefined}
            onClick={() => open({ area: item.key })}
          />
        ))}
      </ul>
    );
  }

  return (
    <fieldset className={cn('m-0 flex min-w-0 flex-col gap-3 border-0 p-0', className)}>
      <legend id={legendId} className="mb-1 p-0">
        {legendHidden ? (
          <VisuallyHidden>{legend}</VisuallyHidden>
        ) : (
          <Text as="span" variant="label">
            {legend}
          </Text>
        )}
      </legend>
      {searchLabel !== undefined &&
        !loading &&
        areas.length > 0 &&
        !(pages && area && !searching) && (
          <SearchField
            label={searchLabel}
            placeholder={searchPlaceholder}
            clearLabel={searchClearLabel}
            value={query}
            onValueChange={(next) => {
              setQuery(next);
              // With tabs the field leaves the open level, so its focus goes to the heading.
              if (pages && area && next.trim() === '') open(path);
            }}
            resultsLabel={
              searching && searchResultsLabel ? searchResultsLabel(matches.length) : undefined
            }
          />
        )}
      {body}
      {hint && (
        <FieldMessage id={hintId} tone="helper">
          {hint}
        </FieldMessage>
      )}
      {error && (
        <FieldMessage id={errorId} tone="error">
          {error}
        </FieldMessage>
      )}
    </fieldset>
  );
}

interface SubcategoryRowsProps {
  'aria-describedby': string | undefined;
  'aria-labelledby': string;
  invalid: boolean;
  labels: TreePickerLabels;
  /** Tells the tabs of these rows from others in `pages.onShow`. */
  list: string;
  onValueChange: (value: string) => void;
  pages: TreePickerPages | undefined;
  rows: readonly (Pick<TreePickerMatch, 'subcategory'> & Partial<TreePickerMatch>)[];
  value: string;
}

/** The subcategories as a radio group, or as one per tab that share the choice. */
function SubcategoryRows({
  invalid,
  labels,
  list,
  onValueChange,
  pages,
  rows,
  value,
  ...names
}: SubcategoryRowsProps) {
  const count = pages ? Math.min(MAX_PAGES, Math.ceil(rows.length / pages.size)) : 1;
  const [open, setOpen] = useState(() => {
    const index = rows.findIndex((row) => row.subcategory.id === value);
    const tab = pages && index >= 0 ? Math.floor(index / pages.size) : 0;
    return String(tab < count ? tab : 0);
  });
  const onShow = pages?.onShow;
  useLayoutEffect(() => {
    if (!onShow || count < 2) return undefined;
    onShow({ list, open, tabs: Array.from({ length: count }, (_, index) => String(index)) });
    return () => onShow(null);
  }, [count, list, onShow, open]);
  const group = (shown: SubcategoryRowsProps['rows']) => (
    <RadioGroup.Root
      value={shown.some((row) => row.subcategory.id === value) ? value : ''}
      onValueChange={onValueChange}
      aria-invalid={invalid || undefined}
      className={cn(frame, 'flex flex-col divide-y divide-border')}
      {...names}
    >
      {shown.map(({ area, category, subcategory }) => (
        <SubcategoryRow
          key={subcategory.id}
          labels={labels}
          place={area && category ? `${area.name} · ${category.name}` : undefined}
          subcategory={subcategory}
        />
      ))}
    </RadioGroup.Root>
  );
  if (!pages || count < 2) return group(rows);
  const items = Array.from({ length: count }, (_, index) => {
    const first = index * pages.size;
    const shown = rows.slice(first, first + pages.size);
    const holdsChoice = shown.some((row) => row.subcategory.id === value);
    return {
      value: String(index),
      label: pages.label(first + 1, first + shown.length),
      mark: holdsChoice ? pages.mark : undefined,
      panel: group(shown),
    };
  });
  return (
    <Tabs
      aria-label={pages.name}
      value={open}
      onValueChange={setOpen}
      invalidLabel=""
      items={items}
    />
  );
}

function SubcategoryRow({
  labels,
  place,
  subcategory,
}: {
  labels: TreePickerLabels;
  /** The area and category of a search result, shown above its name. */
  place?: string;
  subcategory: TreePickerSubcategory;
}) {
  const id = useId();
  const radioId = `${id}-radio`;
  const polarityId = `${id}-polarity`;
  const build = subcategory.polarity === 'build';

  return (
    <div
      data-slot="subcategory-row"
      data-polarity={subcategory.polarity}
      className={cn(
        'relative flex min-h-tap cursor-pointer items-center gap-3 px-4 py-2.5 transition-control hover:bg-surface-sunken',
        // The row rings itself when its radio has keyboard focus, in place of the circle.
        'has-[:focus-visible]:outline-(length:--mk-border-width-focus) has-[:focus-visible]:-outline-offset-(--mk-border-width-focus) has-[:focus-visible]:outline-action has-[:focus-visible]:outline-solid',
      )}
    >
      <span className="relative z-10 flex shrink-0 items-center [&_[role=radio]:focus-visible]:outline-none">
        <Radio id={radioId} value={subcategory.id} aria-describedby={polarityId} />
      </span>
      {/* The label's overlay covers the row, so a click anywhere on it checks the radio. */}
      <Label
        htmlFor={radioId}
        className="flex min-w-0 flex-1 flex-col after:absolute after:inset-0 after:content-['']"
      >
        {place && (
          <Text as="span" variant="caption" tone="muted">
            {place}
          </Text>
        )}
        <Text as="span" variant="label">
          {subcategory.name}
        </Text>
      </Label>
      <span id={polarityId} className="shrink-0">
        <StatusPill icon={build ? TrendingUp : TrendingDown} tone={build ? 'success' : 'warning'}>
          {build ? labels.build : labels.quit}
        </StatusPill>
      </span>
    </div>
  );
}
