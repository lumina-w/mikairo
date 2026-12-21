import { Logo } from '@/components/atoms/logo/logo';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { cn } from '@/lib/cn';

export interface AuthLoadingProps {
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** Says what is loading, announced by the spinner's status, such as "Loading". */
  label: string;
  /** The id of the `main` landmark, the target of the product's skip link, such as "main". */
  mainId?: string;
  /** The product name beside the logo, from the product's settings, never written in a screen. */
  productName: string;
}

/**
 * The page of a screen before signing in while it loads: the full logo with a spinner under it,
 * centred on the page. The spinner is a `status` named by `label`; the logo is decorative here, so
 * the status is the only thing announced.
 */
export function AuthLoading({ className, label, mainId, productName }: AuthLoadingProps) {
  return (
    <main
      id={mainId}
      className={cn(
        'flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 py-10 text-fg',
        className,
      )}
    >
      <Logo variant="full" size="md" name={productName} />
      <Spinner size="md" label={label} />
    </main>
  );
}
