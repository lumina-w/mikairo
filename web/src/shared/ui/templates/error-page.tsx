import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Isotype } from '@/shared/ui/atoms/logo';
import { env } from '@/app/env/env';

/** Full-page state for 404 and the general error (artboards 16c to 16e). */
export function ErrorPage({
  code,
  title,
  body,
  actions,
  reference,
  tone = 'primary',
}: {
  code: string;
  title: string;
  body: string;
  actions: ReactNode;
  reference?: string;
  tone?: 'primary' | 'ember';
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 py-12 text-center">
      <title>{`${title} · ${env.appName}`}</title>
      <Isotype size={40} title={env.appName} />
      <p
        aria-hidden="true"
        className={cn(
          'font-display text-4xl font-bold',
          tone === 'ember' ? 'text-ember-text' : 'text-primary-text',
        )}
      >
        {code}
      </p>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
        <p className="text-md text-ink-2">{body}</p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-3">{actions}</div>
      {reference ? <p className="text-xs text-ink-3 tabular-nums">{reference}</p> : null}
    </div>
  );
}
