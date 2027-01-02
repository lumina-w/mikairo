import type { ComponentProps } from 'react';
import { Link } from 'react-router';

/** The objective whose summary is over the page. */
export interface OpenedObjective {
  id: string;
  title: string;
}

type LinkProps = Omit<ComponentProps<typeof Link>, 'onClick'>;

/**
 * A link that opens a summary over the page. The ways to open a link apart, such as Ctrl or the
 * middle button, still lead to its page.
 */
export function SummaryLink({ onOpen, ...props }: LinkProps & { onOpen: () => void }) {
  return (
    <Link
      {...props}
      aria-haspopup="dialog"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen();
      }}
    />
  );
}

/**
 * The link of an objective in Vision, which opens its summary. The component that takes it gives it
 * its content and its classes.
 */
export function ObjectiveLink({
  objective: { id, title },
  onOpen,
  ...props
}: Omit<LinkProps, 'to'> & {
  objective: OpenedObjective;
  onOpen: (objective: OpenedObjective) => void;
}) {
  return (
    <SummaryLink {...props} to={`/vision/objectives/${id}`} onOpen={() => onOpen({ id, title })} />
  );
}

/** A goal or a habit of an objective, as its links and its summary name it. */
export interface PlanItem {
  kind: 'goal' | 'habit';
  id: string;
}

/** The link of a goal or a habit in Vision, which opens its summary. */
export function PlanItemLink({
  item,
  onOpen,
  ...props
}: Omit<LinkProps, 'to'> & { item: PlanItem; onOpen: (item: PlanItem) => void }) {
  return (
    <SummaryLink
      {...props}
      to={item.kind === 'goal' ? `/goals/${item.id}` : `/habits/${item.id}`}
      onOpen={() => onOpen(item)}
    />
  );
}
