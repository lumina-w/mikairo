import { ArrowDown, ArrowRight, ArrowUp, type LucideIcon, Move } from 'lucide-react';
import { type DragEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { Menu, type MenuItem } from '@/components/molecules/menu/menu';
import {
  SegmentedControl,
  type SegmentedControlOptions,
} from '@/components/molecules/segmented-control/segmented-control';
import { cn } from '@/lib/cn';

/** A card of the board. */
export interface VisionBoardItem {
  /** Unique in the board. */
  id: string;
  /** More actions for the end of its menu, such as "Drop". */
  menu?: readonly MenuItem[];
  /** What the card is called, for its menu and for the announcement, such as "Buy a guitar". */
  name: string;
  /** Draws the card, usually an ObjectiveCard, and places the button that moves it. */
  render: (moveButton: ReactNode) => ReactNode;
}

export interface VisionBoardColumn {
  /** What an empty column says, such as "Drag an objective here". */
  emptyLabel: string;
  /** Its cards, in their order. */
  items: readonly VisionBoardItem[];
  /** The title of the column, such as "In progress". */
  title: string;
  /** Unique among the columns, such as `active`. */
  value: string;
}

/** The words of the board, in the product's language. */
export interface VisionBoardLabels {
  /** Said once a card lands, such as "Buy a guitar: In progress, 1 of 3". */
  moved: (name: string, column: string, place: number, total: number) => string;
  /** Names the button and the menu of a card, such as "Move Buy a guitar". */
  move: (name: string) => string;
  moveDown: string;
  /** Takes the card to a column, such as "Move to In progress". */
  moveTo: (column: string) => string;
  moveUp: string;
}

/** A disabled board still shows its menus, which say why nothing moves. */
export type VisionBoardDisabledProps =
  | {
      /** Nothing moves; it then needs `disabledReason`. */ disabled?: false;
      disabledReason?: never;
    }
  | {
      /** Nothing moves; it then needs `disabledReason`. */
      disabled: true;
      /** Why nothing moves now, such as being offline. */
      disabledReason: string;
    };

export type VisionBoardProps = VisionBoardDisabledProps & {
  /** Names the board, such as "Objectives of the year". */
  'aria-label': string;
  /** Extra classes for layout, such as a margin; never to restyle the board. */
  className?: string;
  /** The columns, two to four, in their order. */
  columns: readonly VisionBoardColumn[];
  /** The column a phone starts on; the first one by default. */
  defaultColumn?: string;
  labels: VisionBoardLabels;
  /** Takes a card to a column, before another card of it, or last without one. */
  onMove: (id: string, column: string, before: string | undefined) => void;
};

interface Target {
  before: string | undefined;
  column: string;
}

interface MoveMenuProps {
  column: VisionBoardColumn;
  columns: readonly VisionBoardColumn[];
  disabledReason: string | undefined;
  index: number;
  item: VisionBoardItem;
  labels: VisionBoardLabels;
  onGo: (to: string, before?: string) => void;
}

/** The button of a card and its menu: the other columns, one place up or down, and its own actions. */
function MoveMenu({ column, columns, disabledReason, index, item, labels, onGo }: MoveMenuProps) {
  const { items } = column;
  const entry = (value: string, label: string, icon: LucideIcon, onSelect: () => void): MenuItem =>
    disabledReason
      ? { value, label, icon, onSelect, disabled: true, disabledReason }
      : { value, label, icon, onSelect };
  return (
    <Menu
      align="end"
      label={labels.move(item.name)}
      items={[
        ...columns
          .filter(({ value }) => value !== column.value)
          .map(({ value, title }) =>
            entry(value, labels.moveTo(title), ArrowRight, () => onGo(value)),
          ),
        ...(index > 0
          ? [entry('up', labels.moveUp, ArrowUp, () => onGo(column.value, items[index - 1]?.id))]
          : []),
        ...(index < items.length - 1
          ? [
              entry('down', labels.moveDown, ArrowDown, () =>
                onGo(column.value, items[index + 2]?.id),
              ),
            ]
          : []),
        ...(item.menu ?? []),
      ]}
      trigger={
        <IconButton
          type="button"
          variant="ghost"
          icon={Move}
          aria-label={labels.move(item.name)}
          data-move={item.id}
        />
      }
    />
  );
}

/**
 * A board of columns whose cards the person moves: with the pointer, or with the menu of each card,
 * which does all the pointer does from a keyboard or a phone. The product saves each move; the
 * board says where the card landed and keeps the focus on it. A phone shows one column at a time.
 */
export function VisionBoard({
  'aria-label': label,
  className,
  columns,
  defaultColumn,
  disabled = false,
  disabledReason,
  labels,
  onMove,
}: VisionBoardProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const refocus = useRef<{ id: string; from: string } | undefined>(undefined);
  const [shown, setShown] = useState(defaultColumn ?? columns[0]?.value ?? '');
  const [dragged, setDragged] = useState<string>();
  const [target, setTarget] = useState<Target>();
  const [moved, setMoved] = useState<string>();

  const placeOf = (card: string) => {
    for (const column of columns) {
      const index = column.items.findIndex((item) => item.id === card);
      if (index >= 0) return `${column.value}/${index}`;
    }
    return undefined;
  };

  // A card moved from its menu keeps the focus once it is in its new place, which can come after
  // a question of the product.
  useEffect(() => {
    const waiting = refocus.current;
    if (!waiting || placeOf(waiting.id) === waiting.from) return;
    refocus.current = undefined;
    [...(root.current?.querySelectorAll<HTMLElement>('[data-move]') ?? [])]
      .find((element) => element.dataset.move === waiting.id)
      ?.focus();
  });

  const go = (item: VisionBoardItem, from: string, to: string, before: string | undefined) => {
    refocus.current = { id: item.id, from: placeOf(item.id) ?? '' };
    if (to !== from) setShown(to);
    setMoved(item.id);
    onMove(item.id, to, before);
  };

  const drop = (event: DragEvent, column: VisionBoardColumn) => {
    event.preventDefault();
    const item = columns.flatMap(({ items }) => items).find((row) => row.id === dragged);
    const before = target?.column === column.value ? target.before : undefined;
    setDragged(undefined);
    setTarget(undefined);
    if (!item || before === item.id) return;
    const index = column.items.findIndex((row) => row.id === item.id);
    // Dropped where it already was.
    if (index >= 0 && column.items[index + 1]?.id === before) return;
    setMoved(item.id);
    onMove(item.id, column.value, before);
  };

  /** Above the middle of a card is before it; below, before the next one. */
  const over = (event: DragEvent, column: VisionBoardColumn, index?: number) => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
    let before: string | undefined;
    if (index !== undefined) {
      const box = event.currentTarget.getBoundingClientRect();
      const after = event.clientY > box.top + box.height / 2;
      before = column.items[after ? index + 1 : index]?.id;
    }
    if (target?.column !== column.value || target.before !== before)
      setTarget({ column: column.value, before });
  };

  // Read from the columns, so it says where the card is, also when the product refuses the move.
  const landed = columns
    .flatMap((column) => column.items.map((item, index) => ({ column, item, place: index + 1 })))
    .find(({ item }) => item.id === moved);
  const line = <div aria-hidden="true" data-part="line" className="h-1 rounded-full bg-action" />;
  return (
    <div className={cn('@container', className)}>
      <div ref={root} role="group" aria-label={label} className="flex flex-col gap-4">
        <SegmentedControl
          aria-label={label}
          className="@tablet:hidden"
          value={shown}
          onValueChange={setShown}
          options={
            columns.map(({ value, title, items }) => ({
              value,
              label: `${title} ${items.length}`,
            })) as unknown as SegmentedControlOptions
          }
        />
        <div className="flex items-start gap-4">
          {columns.map((column) => {
            const here = target?.column === column.value;
            return (
              // Dragging is one way to move a card; its menu does the same with a keyboard.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <section
                key={column.value}
                aria-labelledby={`${id}-${column.value}`}
                data-column={column.value}
                data-over={here || undefined}
                onDragOver={(event) => over(event, column)}
                onDrop={(event) => drop(event, column)}
                className={cn(
                  'min-w-0 flex-1 flex-col gap-3 rounded-sheet @tablet:flex @tablet:min-h-96 @tablet:p-3',
                  column.value === shown ? 'flex' : 'hidden',
                  here ? 'bg-action-subtle' : '@tablet:bg-surface-sunken',
                )}
              >
                <div className="hidden items-baseline justify-between gap-2 px-1 @tablet:flex">
                  <Text as="h2" id={`${id}-${column.value}`} variant="title">
                    {column.title}
                  </Text>
                  <Text as="span" variant="bodySm" tone="muted" className="tabular-nums">
                    {column.items.length}
                  </Text>
                </div>
                {column.items.length > 0 ? (
                  <ul aria-label={column.title} className="m-0 flex list-none flex-col gap-3 p-0">
                    {column.items.map((item, index) => (
                      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
                      <li
                        key={item.id}
                        draggable={!disabled}
                        data-dragged={dragged === item.id || undefined}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', item.name);
                          setDragged(item.id);
                        }}
                        onDragEnd={() => {
                          setDragged(undefined);
                          setTarget(undefined);
                        }}
                        onDragOver={(event) => over(event, column, index)}
                        className={cn(
                          'flex min-w-0 flex-col gap-3',
                          !disabled && '@tablet:cursor-grab',
                          dragged === item.id && 'opacity-(--mk-opacity-disabled)',
                        )}
                      >
                        {here && target.before === item.id && line}
                        {item.render(
                          <MoveMenu
                            column={column}
                            columns={columns}
                            disabledReason={disabled ? disabledReason : undefined}
                            index={index}
                            item={item}
                            labels={labels}
                            onGo={(to, before) => go(item, column.value, to, before)}
                          />,
                        )}
                      </li>
                    ))}
                    {here && !target.before && <li aria-hidden="true">{line}</li>}
                  </ul>
                ) : (
                  <Text
                    tone="muted"
                    variant="bodySm"
                    className="rounded-card border border-dashed border-border-control px-4 py-8 text-center"
                  >
                    {column.emptyLabel}
                  </Text>
                )}
              </section>
            );
          })}
        </div>
        <VisuallyHidden role="status">
          {landed &&
            labels.moved(
              landed.item.name,
              landed.column.title,
              landed.place,
              landed.column.items.length,
            )}
        </VisuallyHidden>
      </div>
    </div>
  );
}
