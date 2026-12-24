import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { Button, type ButtonLoadingProps } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export interface LoadMoreProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** Why the last page did not load, such as "We could not load more habits. Try again."; announced. */
  error?: string;
  /** Whether another page is left; without one only the status shows. */
  hasMore: boolean;
  /** The words of the button, such as "Load more habits". */
  label: string;
  /** Shows the button loading while the next page is fetched. */
  loading?: boolean;
  /** What runs while it loads, shown in the button's tooltip, such as "Loading more habits". */
  loadingReason: string;
  /** Fetches the next page; the product appends it to the list above. */
  onLoadMore: () => void;
  /** How much of the list shows, such as "20 of 54 habits"; announced when it changes. */
  status: string;
}

/**
 * The end of a paginated list: how much of it shows, and a button that loads the next page. The
 * status is a polite live region, so the new count is announced after each page; the button
 * loads in place, and when the last page arrives and it leaves, the focus moves to the status
 * instead of the top of the page.
 */
export function LoadMore({
  className,
  error,
  hasMore,
  label,
  loading = false,
  loadingReason,
  onLoadMore,
  status,
}: LoadMoreProps) {
  const statusId = useId();
  const buttonFocused = useRef(false);

  useEffect(() => {
    if (!hasMore && buttonFocused.current) {
      buttonFocused.current = false;
      document.getElementById(statusId)?.focus();
    }
  }, [hasMore, statusId]);

  const busy: ButtonLoadingProps = loading ? { loading: true, loadingReason } : {};

  return (
    <div className={cn('flex flex-col items-center gap-2 py-2 text-center', className)}>
      <Text
        as="span"
        id={statusId}
        role="status"
        tabIndex={-1}
        variant="caption"
        tone="muted"
        className="focus:outline-none"
      >
        {status}
      </Text>
      {hasMore && (
        <Button
          {...busy}
          variant="secondary"
          size="sm"
          icon={ChevronDown}
          onClick={onLoadMore}
          onFocus={() => {
            buttonFocused.current = true;
          }}
          onBlur={() => {
            buttonFocused.current = false;
          }}
        >
          {label}
        </Button>
      )}
      {error && <FieldMessage tone="error">{error}</FieldMessage>}
    </div>
  );
}
