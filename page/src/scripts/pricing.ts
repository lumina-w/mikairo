function detectCurrency(): 'COP' | 'USD' {
  try {
    const param = new URLSearchParams(window.location.search).get('currency')?.toUpperCase();
    if (param === 'COP' || param === 'USD') return param;
  } catch {
    // ignore malformed URL
  }

  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone === 'America/Bogota') return 'COP';
  } catch {
    // ignore missing Intl timezone
  }

  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  if (languages.some((lang) => typeof lang === 'string' && /(^|[-_])co$/i.test(lang.trim()))) {
    return 'COP';
  }

  return 'USD';
}

/** Toggle monthly/yearly billing and auto-select COP in Colombia or USD elsewhere. */
export function initPricing(): void {
  const root = document.querySelector<HTMLElement>('[data-pricing-root]');
  if (!root) return;

  const controls = root.querySelector<HTMLElement>('[data-pricing-controls]');
  const currency = detectCurrency();
  let interval = controls?.dataset.defaultInterval ?? 'month';

  const intervalButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pricing-interval]'));
  const slots = Array.from(root.querySelectorAll<HTMLElement>('[data-price-slot]'));

  const sync = (): void => {
    const activeKey = `${currency}:${interval}`;
    for (const btn of intervalButtons) {
      btn.setAttribute('aria-pressed', btn.dataset.pricingInterval === interval ? 'true' : 'false');
    }
    for (const slot of slots) {
      slot.hidden = slot.dataset.priceSlot !== activeKey;
    }
  };

  for (const btn of intervalButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.pricingInterval;
      if (!next || next === interval) return;
      interval = next;
      sync();
    });
  }

  sync();
}
