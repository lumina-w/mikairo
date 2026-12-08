import { track } from '@/scripts/analytics';

/** Single-open accordion: opening a question closes the one before. */
export function initFaq(): void {
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-faq-trigger]'));
  if (triggers.length === 0) return;

  const setOpen = (trigger: HTMLButtonElement, open: boolean) => {
    trigger.setAttribute('aria-expanded', String(open));
    const panel = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
    if (panel) panel.hidden = !open;
  };

  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      const opening = trigger.getAttribute('aria-expanded') !== 'true';
      for (const other of triggers) setOpen(other, false);
      if (opening) {
        setOpen(trigger, true);
        track('faq_open', { question_id: trigger.dataset.faqTrigger ?? '' });
      }
    });
  }
}
