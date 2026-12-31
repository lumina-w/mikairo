import type { ButtonDisabledProps } from '@mikairo/ui';

/** The props that disable a control of the library with its reason; none without one. */
export function disabledBy(reason: string | undefined): ButtonDisabledProps {
  return reason ? { disabled: true, disabledReason: reason } : {};
}
