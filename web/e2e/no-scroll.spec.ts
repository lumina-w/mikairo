import { expect, test } from '@e2e/fixtures';
import { start } from '@e2e/no-scroll';
import type { Locator, Page } from '@playwright/test';

/**
 * Every screen before the app (sign in, sign up, password reset, email verification, Google
 * completion, policy renewal and onboarding) fits the window without scrolling, in both languages:
 * 360x640 in the mobile project and 1280x720 in the desktop one.
 */

const USER_ID = '0b9f3c4e-1d2a-4c8e-9a51-6f1e2d3c4b5a';
const onboarding = {
  storage: {
    'kairo.mock.onboardingPending': 'true',
    [`onboarding:${USER_ID}`]: JSON.stringify({ plan: true, preferences: true }),
  },
  responses: {
    '/me/onboarding-answers': {
      intent: 'both',
      focus_areas: ['health', 'work', 'education'],
      experience_level: 5,
      main_obstacle: 'forget',
      daily_minutes: '15_30',
      current_tracking: 'none',
      updated_at: null,
    },
    '/habits': { count: 0, next: null, previous: null, results: [] },
  },
  me: { birth_date: '1996-04-12' },
};

/** How far the page goes past the window, in its column or in the document. */
function overflow(page: Page): Promise<number> {
  return page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('main, main *')]
        .filter((item) => /auto|scroll/.test(getComputedStyle(item).overflowY))
        .map((item) => item.scrollHeight - item.clientHeight),
      document.documentElement.scrollHeight - document.documentElement.clientHeight,
    ),
  );
}

async function fits(page: Page, screen: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  // A late layout, such as a message that fades in, still counts.
  await page.waitForTimeout(150);
  expect.soft(await overflow(page), screen).toBeLessThanOrEqual(0);
}

/** Checks a list split in parts in each of them. */
async function fitsInEveryPart(page: Page, screen: string): Promise<void> {
  const next = page.getByRole('main').getByRole('button', { name: NEXT_PART });
  for (let part = 1; part < 10; part += 1) {
    await fits(page, `${screen}, part ${String(part)}`);
    if ((await next.count()) === 0 || (await next.getAttribute('aria-disabled')) === 'true') return;
    await next.click();
  }
}

/** Opens the parts of the list until the subcategory shows, and chooses it. */
async function choose(page: Page, key: string): Promise<void> {
  const chosen = radio(page, `id-health.physical.${key}`);
  const next = page.getByRole('main').getByRole('button', { name: NEXT_PART });
  while (!(await chosen.isVisible())) await next.click();
  await chosen.click();
}

/** Checks each page of the form from here, until `last` shows or the form ends. */
async function walkTo(page: Page, screen: string, last?: Locator): Promise<void> {
  for (let index = 1; index < 20; index += 1) {
    if (last && (await last.isVisible())) return;
    await fits(page, `${screen}, page ${String(index)}`);
    if (await page.locator('main form button[type=submit] .lucide-check').count()) return;
    // Some subcategories suggest no amount.
    for (const field of await page.locator('main input[inputmode]:visible').all())
      if ((await field.inputValue()) === '') await field.fill('5');
    await submit(page);
  }
  throw new Error('The form has no last page');
}

/** The offline notice opens the column, over the same content. */
async function fitsOffline(page: Page, screen: string): Promise<void> {
  await page.context().setOffline(true);
  await page.locator('main [data-slot=banner] [data-tone]').waitFor();
  await fits(page, `${screen}, offline`);
  await page.context().setOffline(false);
  await page.locator('main [data-slot=banner]').waitFor({ state: 'detached' });
}

const NEXT_PART = /^(Parte siguiente|Next part)$/;
const submit = (page: Page) => page.locator('main form button[type=submit]').click();
const radio = (page: Page, value: string) =>
  page.locator(`main form [role=radio][value="${value}"]`);

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 360, height: 640 } : { width: 1280, height: 720 },
  );
});

for (const lang of ['es', 'en'] as const) {
  test(`sign in fits ${lang}`, async ({ page }) => {
    await start(page, lang, { storage: { 'kairo.mock.signedIn': 'false' } });
    const email = page.locator('input[type=email]');
    const password = page.locator('input[autocomplete=current-password]');
    await page.goto('/login');
    await email.waitFor();
    await fits(page, 'sign in');
    await submit(page);
    await fits(page, 'sign in, empty fields');
    await email.fill('ana@example.com');
    await password.fill('wrong');
    await submit(page);
    await page.getByRole('alert').waitFor();
    await fits(page, 'sign in, wrong password');
    await email.fill('unverified@example.com');
    await password.fill('Kairo2026');
    await submit(page);
    await page.locator('[data-tone=warning]').waitFor();
    await fits(page, 'sign in, unverified');
    await page.goto('/auth/google?error=cancelled');
    await page.getByRole('alert').waitFor();
    await fits(page, 'sign in, Google failed');
  });

  test(`sign up fits ${lang}`, async ({ page }) => {
    await start(page, lang, { storage: { 'kairo.mock.signedIn': 'false' } });
    await page.goto('/register');
    // Each step opens once the one before is complete; a field left empty shows its error.
    const fill = async (selector: string, value: string) => {
      const field = page.locator(selector).locator('visible=true');
      await field.fill('');
      await field.blur();
      await fits(page, `sign up, ${selector}, empty`);
      await field.fill(value);
    };
    await page.locator('input[autocomplete=name]').waitFor();
    await fits(page, 'sign up');
    await fill('input[autocomplete=name]', 'Ana');
    await submit(page);
    await fits(page, 'sign up, email');
    await fill('input[type=email]', 'ana@example.com');
    await submit(page);
    await fits(page, 'sign up, password');
    const passwords = page.locator('input[autocomplete=new-password]');
    await passwords.first().fill('corta');
    await passwords.last().fill('otra');
    await passwords.last().blur();
    await fits(page, 'sign up, weak password');
    await passwords.first().fill('una frase muy larga');
    await passwords.last().fill('una frase muy larga');
    await submit(page);
    await page.getByRole('checkbox').first().waitFor();
    await fits(page, 'sign up, permissions');
    for (const index of [0, 1]) {
      await page.getByRole('checkbox').nth(index).check();
      await page.getByRole('checkbox').nth(index).uncheck();
    }
    await fits(page, 'sign up, permissions unchecked');
  });

  test(`Google sign up fits ${lang}`, async ({ page }) => {
    await start(page, lang, {
      storage: { 'kairo.mock.signedIn': 'false', 'kairo.mock.googlePending': 'true' },
    });
    await page.goto('/auth/google?next=%2Ftoday');
    await page.getByRole('checkbox').first().waitFor();
    await fits(page, 'Google account');
  });

  test(`Google sign up without a name fits ${lang}`, async ({ page }) => {
    await start(page, lang, {
      storage: { 'kairo.mock.signedIn': 'false', 'kairo.mock.googlePending': 'true' },
      responses: {
        '/auth/browser/v1/auth/provider/signup': {
          status: 200,
          data: { profile: { display_name: '', email: 'a.long.address@subdomain.example.com' } },
        },
      },
    });
    await page.goto('/auth/google?next=%2Ftoday');
    await page.locator('input[autocomplete=name]').waitFor();
    await fits(page, 'Google account, no name');
    await page.locator('input[autocomplete=name]').focus();
    for (const index of [0, 1]) {
      await page.getByRole('checkbox').nth(index).check();
      await page.getByRole('checkbox').nth(index).uncheck();
    }
    await fits(page, 'Google account, empty fields');
  });

  test(`recovery and verification fit ${lang}`, async ({ page }) => {
    await start(page, lang, { storage: { 'kairo.mock.signedIn': 'false' } });
    await page.goto('/forgot-password');
    await page.locator('input[type=email]').waitFor();
    await fits(page, 'forgot password');
    await page.locator('input[type=email]').fill('ana@example.com');
    await submit(page);
    await page.locator('[data-tone=success]').waitFor();
    await fits(page, 'forgot password, sent');
    await page.goto('/reset-password?key=ok');
    await page.locator('input[autocomplete=new-password]').first().waitFor();
    await fits(page, 'reset password');
    await submit(page);
    await fits(page, 'reset password, empty fields');
    await page.goto('/reset-password?key=expired');
    await page.getByRole('alert').waitFor();
    await fits(page, 'reset password, expired');
    await page.goto('/verify-email');
    await page.getByRole('main').getByRole('button').first().waitFor();
    await fits(page, 'verify email');
    await page.goto('/verify-email?key=expired');
    await page.getByRole('alert').waitFor();
    await fits(page, 'verify email, expired');
  });

  test(`policy renewal fits ${lang}`, async ({ page }) => {
    await start(page, lang, { me: { privacy_policy_current: false } });
    await page.goto('/today');
    await page.locator('main [data-slot=actions]').waitFor();
    await fits(page, 'policy renewal');
  });

  test(`onboarding steps fit ${lang}`, async ({ page }) => {
    await start(page, lang, onboarding);
    for (const step of [
      'profile',
      'preferences',
      'intent',
      'areas',
      'experience',
      'obstacle',
      'time',
      'tracking',
      'plan',
    ]) {
      await page.goto(`/welcome/${step}`);
      await page.locator('main form').waitFor();
      await expect(page).toHaveURL(new RegExp(`/welcome/${step}$`));
      await fits(page, step);
      await fitsOffline(page, step);
      // The areas come in three parts, and only the last one asks for a choice.
      if (step === 'areas')
        for (const part of [2, 3]) {
          await submit(page);
          await fits(page, `areas, part ${String(part)}`);
          await fitsOffline(page, `areas, part ${String(part)}`);
        }
    }
    await submit(page);
    await fits(page, 'plan, part 2');
  });

  test(`onboarding profile from Google fits ${lang}`, async ({ page }) => {
    await start(page, lang, {
      ...onboarding,
      me: { ...onboarding.me, google_profile_fields: ['display_name', 'birth_date'] },
    });
    await page.goto('/welcome/profile');
    await page.locator('input[type=date][readonly]').waitFor();
    await fits(page, 'profile, from Google');
  });

  test(`onboarding password fits ${lang}`, async ({ page }) => {
    await start(page, lang, {
      ...onboarding,
      me: { ...onboarding.me, has_password: false },
    });
    await page.goto('/welcome/password');
    const repeat = page.locator('input[autocomplete=new-password]').nth(1);
    await repeat.fill('different');
    await repeat.blur();
    await fits(page, 'password, mismatch');
  });

  test(`onboarding calendar fits ${lang}`, async ({ page }) => {
    const { '/me/onboarding-answers': answers } = onboarding.responses;
    await start(page, lang, {
      ...onboarding,
      responses: { '/me/onboarding-answers': answers },
    });
    await page.goto('/welcome/calendar');
    await page.locator('main form').waitFor();
    await fits(page, 'calendar');
    await submit(page);
    await page.locator('main [data-slot=banner], main [data-tone=info]').first().waitFor();
    await fits(page, 'calendar, optional');
  });

  test(`first habit fits ${lang}`, async ({ page }) => {
    test.setTimeout(120_000);
    await start(page, lang, onboarding);
    await page.goto('/welcome/first-habit');
    const rows = page.locator('main fieldset ul button');
    await rows.first().waitFor();
    await fits(page, 'place, areas');
    await page.getByRole('searchbox').fill('a');
    await page.getByRole('main').getByRole('button', { name: NEXT_PART }).waitFor();
    await fitsInEveryPart(page, 'place, search');
    await page.getByRole('searchbox').fill('');
    for (const index of [0, 1, 2]) {
      await rows.nth(index).click();
      await fits(page, `place, categories of area ${String(index + 1)}`);
      await page.locator('main fieldset button').first().click();
    }
    await rows.nth(0).click();
    await rows.nth(0).click();
    await fitsInEveryPart(page, 'place, subcategories');
    await page
      .getByRole('main')
      .getByRole('button', { name: /^(Otro|Other)/ })
      .click();
    await page.getByRole('main').getByRole('textbox').waitFor();
    await page.getByRole('main').getByRole('textbox').fill('9');
    await page.getByRole('main').getByRole('textbox').blur();
    await fits(page, 'place, other');
    await page
      .getByRole('main')
      .getByRole('button', { name: /^(Cancelar|Cancel)$/ })
      .click();
    await rows.nth(0).click();
    await rows.nth(0).click();
    await choose(page, 'training');
    await fits(page, 'place, chosen');
    await submit(page);

    const title = page.getByRole('main').getByRole('textbox').first();
    await page.locator('main textarea').waitFor();
    await title.fill('9');
    await title.blur();
    await fits(page, 'name, wrong');
    await title.fill('Mi rutina');
    const weekly = page.getByRole('main').getByRole('button', { name: /^(Semanal|Weekly)$/ });
    await walkTo(page, 'name', weekly);

    const back = page.getByRole('main').getByRole('button', { name: /^(Atrás|Back)$/ });
    /** The page on screen and the next one, which shows what was chosen on it. */
    const pageAndNext = async (screen: string) => {
      await fits(page, screen);
      await submit(page);
      await fits(page, `${screen}, next`);
      await back.click();
    };
    for (const name of [/^(Quincenal|Biweekly)$/, /^(Trimestral|Quarterly)$/]) {
      await page.getByRole('main').getByRole('button', { name }).click();
      await pageAndNext(`frequency ${String(name)}`);
    }
    await page
      .getByRole('main')
      .getByRole('button', { name: /^(Mensual|Monthly)$/ })
      .click();
    const picker = page.getByRole('main').getByRole('combobox');
    for (let mode = 0; mode < 4; mode += 1) {
      // The mode is on this page of a wide card and on the next one of a phone.
      const phone = !(await picker.isVisible());
      if (phone) await submit(page);
      await picker.click();
      await page.getByRole('option').nth(mode).click();
      await pageAndNext(`monthly ${String(mode)}`);
      if (phone) await back.click();
    }
    await weekly.click();

    const unit = page.locator('main [role=switch]').first();
    const end = page.getByRole('main').getByRole('combobox', { name: /termina|does it end/i });
    await walkTo(page, 'frequency', end);
    await end.click();
    await page.getByRole('option').nth(1).click();
    await fits(page, 'frequency, no end date');
    await expect(page.locator('main form button[type=submit]')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await end.click();
    await page.getByRole('option').nth(2).click();
    await fits(page, 'frequency, ends after a count');
    await submit(page);

    await walkTo(page, 'measure', unit);
    await unit.click();
    await fits(page, 'measure, several a day');
    await submit(page);
    const time = page.locator('main input[type=time]');
    await walkTo(page, 'horizon', time);
    await fitsOffline(page, 'reminders');
    for (let hour = 10; hour < 20; hour += 1) {
      await time.fill(`${String(hour)}:00`);
      await page
        .locator('main form button:not([type=submit]):visible')
        .filter({ has: page.locator('.lucide-plus') })
        .click();
    }
    await walkTo(page, 'reminders, ten');
  });

  for (const key of ['hydration', 'alcohol', 'nutrition', 'sleep'])
    test(`first habit measured in ${key} fits ${lang}`, async ({ page }) => {
      test.setTimeout(90_000);
      await start(page, lang, onboarding);
      await page.goto('/welcome/first-habit');
      const rows = page.locator('main fieldset ul button');
      await rows.nth(0).click();
      await rows.nth(0).click();
      await choose(page, key);
      await submit(page);
      await page.locator('main textarea').waitFor();
      await page.getByRole('main').getByRole('textbox').first().fill('Mi rutina');
      const weekly = page.getByRole('main').getByRole('button', { name: /^(Semanal|Weekly)$/ });
      await walkTo(page, 'name', weekly);
      // A weekly habit explains its rule with the numbers of the person, which takes more lines.
      await weekly.click();
      await walkTo(page, `weekly ${key}`);
    });
}
