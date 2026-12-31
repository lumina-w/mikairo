import { Asterisk } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';

export interface FieldMarkProps {
  /** The word of an optional field in the product's language, such as "(optional)". */
  optionalLabel?: string | undefined;
  /** Shows the red asterisk; a required field never says that it is optional. */
  required?: boolean | undefined;
}

/**
 * What follows the name of a field: the asterisk of a required one, hidden from assistive
 * technology, or the word of an optional one, which is read with the name.
 */
export function FieldMark({ optionalLabel, required = false }: FieldMarkProps) {
  if (required)
    return (
      <span data-required className="inline-flex self-center">
        <Icon icon={Asterisk} size="xs" tone="danger" />
      </span>
    );
  if (!optionalLabel) return null;
  return (
    <>
      {' '}
      <span data-optional className="font-normal text-fg-muted">
        {optionalLabel}
      </span>
    </>
  );
}
