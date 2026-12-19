import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { AuthShell } from '@/components/templates/auth-template/auth-shell';

export type AuthSkeletonFields = 1 | 2 | 3 | 4;

export interface AuthSkeletonProps {
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** How many field placeholders to show, matching the screen that loads; two by default. */
  fields?: AuthSkeletonFields;
  /** Names what is loading for assistive technology, such as "Loading". */
  label: string;
  /** The id of the `main` landmark, the target of the product's skip link, such as "main". */
  mainId?: string;
  /** The product name beside the logo, from the product's settings. */
  productName: string;
  /** The line of the brand panel on wide screens, passed by the product in its language. */
  tagline: string;
}

/**
 * The AuthTemplate page while its screen loads: the same frame, with the logo and the brand
 * panel, and placeholders for the title, the subtitle, the fields and the main action. Show it
 * while a screen's code loads and while the product checks the session at start. The placeholder
 * column is a busy status named by `label`.
 */
export function AuthSkeleton({
  className,
  fields = 2,
  label,
  mainId,
  productName,
  tagline,
}: AuthSkeletonProps) {
  return (
    <AuthShell className={className} mainId={mainId} productName={productName} tagline={tagline}>
      <div role="status" aria-busy="true" aria-label={label} className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Skeleton shape="line" height="var(--mk-space-8)" width="60%" />
          <Skeleton shape="line" width="85%" />
        </div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: fields }, (_, index) => (
            <div key={index} className="flex flex-col gap-2" data-placeholder="field">
              <Skeleton shape="line" width="30%" />
              <Skeleton shape="block" />
            </div>
          ))}
          <Skeleton shape="block" className="mt-2" />
        </div>
      </div>
    </AuthShell>
  );
}
