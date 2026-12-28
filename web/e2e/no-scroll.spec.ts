import { expect, test } from '@e2e/fixtures';
import type { Page } from '@playwright/test';
import seedFile from '../../api/categories/data/life_area_tree.json' with { type: 'json' };

/**
 * Every screen before the app (sign in, sign up, password reset, email verification, Google
 * completion, policy renewal and onboarding) fits the window without scrolling, in both languages:
 * 360x640 in the mobile project and 1280x720 in the desktop one.
 */

interface SeedSubcategory {
  key: string;
  name_es: string;
  name_en: string;
  polarity: string;
  units: string[];
  keywords_es: string[];
  keywords_en: string[];
}
interface Seed {
  areas: {
    key: string;
    categories: {
      key: string;
      name_es: string;
      name_en: string;
      subcategories: SeedSubcategory[];
    }[];
  }[];
  suggestions: { subcategory: string; unit: string }[];
}

const seed: Seed = seedFile;

/** The real tree in the shape of `GET /life-areas/tree`: the contract example has one subcategory. */
const tree = seed.areas.map((area) => ({
  ...area,
  categories: area.categories.map((category) => ({
    ...category,
    subcategories: category.subcategories.map(({ units, ...item }) => ({
      ...item,
      id: `id-${item.key}`,
      category: category.key,
      created_locale: null,
      is_custom: false,
      allowed_units: units,
      default_unit: units[0],
      suggestions: seed.suggestions.filter((entry) => entry.subcategory === item.key),
    })),
  })),
}));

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

interface Setup {
  /** Merged over the account of `GET /me`. */
  me?: Record<string, unknown>;
  /** Answers of a `GET`, by path. */
  responses?: Record<string, unknown>;
  storage?: Record<string, string>;
}

async function start(page: Page, lang: 'es' | 'en', setup: Setup = {}): Promise<void> {
  await page.addInitScript(
    ({ lang, me, responses, storage }: Required<Setup> & { lang: string }) => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      localStorage.setItem('kairo.lang', lang);
      const real = window.fetch.bind(window);
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
      window.fetch = async (input, init) => {
        const request = new Request(input, init);
        const path = new URL(request.url).pathname.replace(/^.*\/api\/v1/, '');
        if (request.method !== 'GET') return real(request);
        if (path in responses) return json(responses[path]);
        const response = await real(request);
        if (path !== '/me' || !response.ok) return response;
        return json({ ...((await response.json()) as object), locale: lang, ...me });
      };
    },
    {
      lang,
      me: setup.me ?? {},
      responses: { '/life-areas/tree': tree, ...setup.responses },
      storage: setup.storage ?? {},
    },
  );
}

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

/** Checks the screen in each of its tabs, and leaves the first one open. */
async function fitsInEveryTab(page: Page, screen: string): Promise<void> {
  const tabs = page.getByRole('main').getByRole('tab');
  const count = await tabs.count();
  if (count === 0) return fits(page, screen);
  for (let index = count - 1; index >= 0; index -= 1) {
    await tabs.nth(index).click();
    await fits(page, `${screen}, tab ${String(index + 1)}`);
  }
}

/** The offline notice opens the column, over the same content. */
async function fitsOffline(page: Page, screen: string): Promise<void> {
  await page.context().setOffline(true);
  await page.locator('main [data-slot=banner] [data-tone]').waitFor();
  await fitsInEveryTab(page, `${screen}, offline`);
  await page.context().setOffline(false);
  await page.locator('main [data-slot=banner]').waitFor({ state: 'detached' });
}

/** Opens every tab, which Next waits for in the onboarding, and presses Next. */
async function submitSeen(page: Page): Promise<void> {
  const tabs = page.getByRole('main').getByRole('tab');
  for (let index = (await tabs.count()) - 1; index >= 0; index -= 1) await tabs.nth(index).click();
  await submit(page);
}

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
    // Each tab opens once the one before is complete; a field left empty shows its error.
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
      await fitsInEveryTab(page, step);
      await fitsOffline(page, step);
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
    await page.getByRole('tab').first().waitFor();
    await fitsInEveryTab(page, 'calendar');
  });

  test(`first habit fits ${lang}`, async ({ page }) => {
    test.setTimeout(120_000);
    await start(page, lang, onboarding);
    await page.goto('/welcome/first-habit');
    const rows = page.locator('main fieldset ul button');
    await rows.first().waitFor();
    await fits(page, 'place, areas');
    await page.getByRole('searchbox').fill('a');
    await page.getByRole('main').getByRole('tab').first().waitFor();
    await fitsInEveryTab(page, 'place, search');
    await page.getByRole('searchbox').fill('');
    for (const index of [0, 1, 2]) {
      await rows.nth(index).click();
      await fits(page, `place, categories of area ${String(index + 1)}`);
      await page.locator('main fieldset button').first().click();
    }
    await rows.nth(0).click();
    await rows.nth(0).click();
    await fitsInEveryTab(page, 'place, subcategories');
    // Its own subcategory, with "Other" after the tabs.
    await page.locator('main fieldset > div button').last().click();
    await page.getByRole('main').getByRole('textbox').waitFor();
    await page.getByRole('main').getByRole('textbox').fill('9');
    await page.getByRole('main').getByRole('textbox').blur();
    await fits(page, 'place, other');
    await page.locator('main form [data-slot=content] button:not([role])').last().click();
    await rows.nth(0).click();
    await rows.nth(0).click();
    await radio(page, 'id-health.physical.training').click();
    await fitsInEveryTab(page, 'place, chosen');
    await submitSeen(page);

    await page.locator('main textarea').waitFor();
    await submitSeen(page);
    await fitsInEveryTab(page, 'name, empty');
    await page.locator('main input:visible').first().fill('Mi rutina');
    await submitSeen(page);

    await page.getByRole('main').getByRole('tab').nth(2).waitFor();
    await fitsInEveryTab(page, 'frequency, daily');
    const frequencies = page
      .getByRole('tabpanel')
      .first()
      .locator('button')
      .locator('visible=true');
    for (const index of [1, 2, 4, 3]) {
      await frequencies.nth(index).click();
      await fitsInEveryTab(page, `frequency ${String(index + 1)}`);
    }
    for (const mode of ['nth_weekday', 'month_days']) {
      await radio(page, mode).click();
      await fitsInEveryTab(page, `frequency, monthly ${mode}`);
    }
    await page.getByRole('main').getByRole('tab').first().click();
    await frequencies.nth(0).click();
    const chooseEnd = async (index: number) => {
      await page.getByRole('main').getByRole('combobox').click();
      await page.getByRole('option').nth(index).click();
    };
    const end = page.getByRole('main').getByRole('tab').last();
    await end.click();
    await chooseEnd(1);
    await page.getByRole('main').getByRole('tab').first().click();
    await submitSeen(page);
    // Next opens the tab that holds the missing date.
    await expect(end).toHaveAttribute('aria-selected', 'true');
    await fits(page, 'frequency, no end date');
    await chooseEnd(2);
    await fits(page, 'frequency, ends after a count');
    await submitSeen(page);

    await page.locator('main [role=switch]').first().waitFor({ state: 'attached' });
    await fitsInEveryTab(page, 'measure');
    await page.getByRole('main').getByRole('tab').last().click();
    await page.locator('main [role=switch]:visible').click();
    await fits(page, 'measure, several a day');
    await submitSeen(page);
    await fits(page, 'horizon');
    await submitSeen(page);
    await page.locator('main input[type=time]').waitFor();
    await fitsInEveryTab(page, 'reminders');
    await fitsOffline(page, 'reminders');
    for (let hour = 10; hour < 20; hour += 1) {
      await page.locator('main input[type=time]').fill(`${String(hour)}:00`);
      await page
        .locator('main [role=tabpanel]:visible button')
        .filter({ has: page.locator('.lucide-plus') })
        .click();
    }
    await fitsInEveryTab(page, 'reminders, ten');
  });

  for (const key of ['hydration', 'alcohol', 'nutrition', 'sleep'])
    test(`first habit measured in ${key} fits ${lang}`, async ({ page }) => {
      await start(page, lang, onboarding);
      await page.goto('/welcome/first-habit');
      const rows = page.locator('main fieldset ul button');
      await rows.nth(0).click();
      await rows.nth(0).click();
      const chosen = radio(page, `id-health.physical.${key}`);
      const tabs = page.getByRole('main').getByRole('tab');
      for (let index = 0; index < 4 && !(await chosen.isVisible()); index += 1)
        await tabs.nth(index).click();
      await chosen.click();
      await submitSeen(page);
      await page.locator('main textarea').waitFor();
      await page.locator('main input:visible').first().fill('Mi rutina');
      await submitSeen(page);
      await submitSeen(page);
      await expect(page.getByText(/ (5|4) (de|of) 6$/).first()).toBeAttached();
      await fitsInEveryTab(page, `measure, ${key}`);
      // A weekly habit explains its rule with the numbers of the person, which takes more lines.
      await page
        .locator('main [data-slot=back] button, main button:has(.lucide-chevron-left)')
        .first()
        .click();
      await page.getByRole('main').getByRole('tab').first().click();
      await page.getByRole('tabpanel').first().locator('button:visible').nth(1).click();
      await submitSeen(page);
      await expect(page.getByText(/ 4 (de|of) 6$/).first()).toBeAttached();
      await fitsInEveryTab(page, `measure, weekly ${key}`);
    });
}
