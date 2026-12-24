import type { LucideIcon, LucideProps } from 'lucide-react';
import { type ComponentProps, forwardRef } from 'react';
import { googleMark } from '@/assets';
import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
  type ButtonSize,
} from '@/components/atoms/button/button';

export type ProviderButtonProvider = 'google';

export type ProviderButtonProps = Omit<ComponentProps<'button'>, 'children' | 'disabled'> &
  ButtonDisabledProps &
  ButtonLoadingProps & {
    /** The action, such as "Continue with Google", passed in the product's language. */
    children: string;
    /**
     * @deprecated A ProviderButton always fills its container, as in a sign-in form, so this
     * prop is ignored; it goes once the product stops passing it.
     */
    fullWidth?: boolean;
    /** The sign-in provider, which sets the mark drawn before the text; `google` is the only one. */
    provider?: ProviderButtonProvider;
    /**
     * The button height: `sm` (`control-sm`, 36 px, with a 44 px hit area), `md` (`control-md`,
     * 44 px, the default) or `lg` (`control-lg`, 48 px).
     */
    size?: ButtonSize;
  };

/**
 * Draws a vendor mark file in the slot Button keeps for its icon. The mark keeps its own
 * geometry and colours, so the Icon size applies but no tone or stroke does.
 */
function vendorMark(src: string, name: string): LucideIcon {
  const Mark = forwardRef<SVGSVGElement, Omit<LucideProps, 'ref'>>(
    ({ 'aria-hidden': hidden, 'aria-label': label, className, focusable, role }, ref) => (
      <svg
        ref={ref}
        aria-hidden={hidden}
        aria-label={label}
        className={className}
        data-provider-mark={name}
        focusable={focusable}
        role={role}
        viewBox="0 0 24 24"
      >
        <image href={src} width="24" height="24" />
      </svg>
    ),
  );
  Mark.displayName = `${name}Mark`;
  return Mark;
}

const marks: Record<ProviderButtonProvider, LucideIcon> = {
  google: vendorMark(googleMark, 'google'),
};

/**
 * A secondary Button that leads with a sign-in provider's mark. It keeps every Button rule: a
 * disabled or loading button says why in a tooltip, and loading swaps the mark for a spinner.
 */
export function ProviderButton({
  // Kept out of Button: older callers still pass it, and the button always fills.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  fullWidth: _fullWidth,
  provider = 'google',
  ...props
}: ProviderButtonProps) {
  return <Button variant="secondary" icon={marks[provider]} fullWidth {...props} />;
}
