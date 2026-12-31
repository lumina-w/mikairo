import { type ReactElement, useId } from 'react';
import { cn } from '@/lib/cn';

/** A title that opens something over the page, such as the detail of the row in a dialog. */
export type TitleActionProps =
  | {
      onTitleClick?: never;
      titleHint?: never;
    }
  | {
      /** Makes the title a button that opens a dialog over the page, such as the detail in a modal. */
      onTitleClick: () => void;
      /**
       * What the button of the title does, such as "See the detail"; it describes the button, whose
       * name stays the title.
       */
      titleHint: string;
    };

/**
 * The title of a card or a row as a button that opens a dialog. Its name is the title alone, so
 * voice control finds it by what is on screen and the card keeps its name; the hint describes it.
 */
export function TitleButton({
  className,
  hint,
  hitArea = true,
  inline = false,
  onClick,
  title,
}: {
  className?: string;
  hint: string;
  /** Extends the target to 44 px high; off where another control sits right under the title. */
  hitArea?: boolean;
  onClick: () => void;
  /**
   * Draws the title as inline text, so what follows it, such as an info button, sits right after
   * its last word even when it wraps, which a `button` element never allows. The parent is
   * `relative` and hugs the title.
   */
  inline?: boolean;
  title: string;
}): ReactElement {
  const hintId = useId();
  const area =
    "before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']";
  const shared = 'cursor-pointer rounded-sm break-words hover:underline';
  return (
    <>
      {inline ? (
        <span
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          aria-describedby={hintId}
          onClick={() => onClick()}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            onClick();
          }}
          className={cn(shared, hitArea && area, className)}
        >
          {title}
        </span>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-describedby={hintId}
          onClick={() => onClick()}
          className={cn('relative min-h-6 text-start', shared, hitArea && area, className)}
        >
          {title}
        </button>
      )}
      {/* Hidden, so it is read only as the description of the button. */}
      <span id={hintId} hidden>
        {hint}
      </span>
    </>
  );
}
