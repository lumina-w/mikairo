import * as RadioGroup from '@radix-ui/react-radio-group';
import { ChevronLeft, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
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
import { SkeletonRegion } from '@/components/molecules/skeleton-region/skeleton-region';
import { cn } from '@/lib/cn';

/** Whether the habits of a subcategory build something (positive) or quit something (negative). */
export type TreePickerPolarity = 'build' | 'quit';

/** One subcategory of `GET /life-areas/tree`, in the person's language. */
export interface TreePickerSubcategory {
  /** True for one the person created with "Other"; it lists after the factory ones. */
  custom?: boolean;
  /** The id of the subcategory, the value the picker reports. */
  id: string;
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

export type TreePickerProps = TreePickerOtherProps & {
  /** The tree, already filtered by the product when it only offers some areas. */
  areas: readonly TreePickerArea[];
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The level the picker opens at; by default the level of the chosen subcategory, else the areas. */
  defaultPath?: TreePickerPath;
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
  /** Draws skeleton rows in a SkeletonRegion in place of the areas while `GET /life-areas/tree` loads. */
  loading?: boolean;
  /** Runs with the key of the open category when the person asks for "Other". */
  onOther: (categoryKey: string) => void;
  /** Called with the id of the subcategory the person chooses. */
  onValueChange?: (value: string) => void;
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
  defaultValue,
  error,
  headingLevel = 2,
  hint,
  labels,
  legend,
  legendHidden = false,
  loading = false,
  onOther,
  onValueChange,
  otherDisabled,
  otherDisabledReason,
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
          <RadioGroup.Root
            value={chosen?.category.key === category.key ? current : ''}
            onValueChange={(next) => {
              if (value === undefined) setOwn(next);
              onValueChange?.(next);
            }}
            aria-labelledby={headingId}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            className={cn(frame, 'flex flex-col divide-y divide-border')}
          >
            {ordered.map((item) => (
              <SubcategoryRow key={item.id} labels={labels} subcategory={item} />
            ))}
          </RadioGroup.Root>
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
      <ul ref={listRef} aria-labelledby={legendId} className={frame}>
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

function SubcategoryRow({
  labels,
  subcategory,
}: {
  labels: TreePickerLabels;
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
        className="min-w-0 flex-1 after:absolute after:inset-0 after:content-['']"
      >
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
