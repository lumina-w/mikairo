import { env } from '@/app/env/env';

/** The mail to support about a failure; its subject carries the request id when there is one. */
export function reportMailto(requestId?: string): string | null {
  if (!env.supportEmail) return null;
  const subject = requestId ? `${env.appName} ${requestId}` : env.appName;
  return `mailto:${env.supportEmail}?subject=${encodeURIComponent(subject)}`;
}
