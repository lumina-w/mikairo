/**
 * Google Analytics 4, loaded only after the visitor accepts analytics
 * cookies. Until then `track()` is a no-op.
 */
type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

let measurementId = '';
let enabled = false;

export function configureAnalytics(id: string): void {
  measurementId = id;
}

export function isAnalyticsAvailable(): boolean {
  return measurementId !== '';
}

export function enableAnalytics(): void {
  if (!measurementId || enabled) return;
  enabled = true;
  window[`ga-disable-${measurementId}`] = false;
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      // gtag.js reads the `arguments` object, not an array.
      window.dataLayer!.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { anonymize_ip: true });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }
}

/** Stops collection and removes the GA cookies after consent is withdrawn. */
export function disableAnalytics(): void {
  if (!measurementId) return;
  enabled = false;
  window[`ga-disable-${measurementId}`] = true;
  const host = location.hostname.replace(/^www\./, '');
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]?.trim();
    if (name && (name === '_ga' || name.startsWith('_ga_'))) {
      for (const domain of ['', `; domain=.${host}`]) {
        document.cookie = `${name}=; max-age=0; path=/${domain}`;
      }
    }
  }
}

export function track(event: string, params: Params = {}): void {
  if (enabled && window.gtag) window.gtag('event', event, params);
}
