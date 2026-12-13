import type { ReactNode } from 'react';

export function HabitSection({
  id,
  title,
  note,
  items,
  secondaryTitle,
  secondaryItems = [],
}: {
  id: string;
  title: string;
  note?: string;
  items: ReactNode[];
  secondaryTitle?: string;
  secondaryItems?: ReactNode[];
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2
        id={id}
        className="flex items-baseline justify-between gap-2 text-md font-semibold text-ink"
      >
        {title}
        {note ? <span className="text-xs font-medium text-ink-2">{note}</span> : null}
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">{items}</ul>
      {secondaryItems.length > 0 ? (
        <>
          <h3 className="mt-2 text-sm font-semibold text-ink-2">{secondaryTitle}</h3>
          <ul className="grid gap-3 md:grid-cols-2">{secondaryItems}</ul>
        </>
      ) : null}
    </section>
  );
}
