import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';

/**
 * A link that opens the review over the current screen or, inside the review, shows another part of
 * it with `onShow`. The ways to open a link apart, such as Ctrl, still lead to its address.
 */
export function ReviewLink({
  to,
  onShow,
  ...props
}: Omit<ComponentProps<typeof Link>, 'onClick' | 'to'> & {
  to: string;
  onShow?: (address: string) => void;
}) {
  const openForm = useOpenForm();
  return (
    <Link
      {...props}
      to={to}
      {...(onShow ? {} : { 'aria-haspopup': 'dialog' as const })}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        (onShow ?? openForm)(to);
      }}
    />
  );
}
