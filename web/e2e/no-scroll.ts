import type { Page } from '@playwright/test';
import seedFile from '../../api/categories/data/life_area_tree.json' with { type: 'json' };
import examples from '../src/mocks/examples.gen.json' with { type: 'json' };

/** What the specs that check that nothing scrolls share: the real tree and a language. */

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

/** Fourteen active habits of the health area on the device, enough for several pages. */
export const goalHabits = {
  '/sync/pull': {
    changes: Array.from({ length: 14 }, (_, index) => ({
      entity: 'habit',
      id: `00000000-0000-4000-8000-0000000000${String(index + 10)}`,
      op: 'upsert',
      change_seq: index + 1,
      data: {
        ...examples.listHabits.responses['200'].results[0],
        id: `00000000-0000-4000-8000-0000000000${String(index + 10)}`,
        subcategory: 'id-health.physical.hydration',
        title: `Caminar treinta minutos después del almuerzo ${String(index + 1)}`,
      },
    })),
    next_cursor: 'end',
    has_more: false,
  },
};

const today = examples.getToday.responses['200'];
const [due] = today.habits;

/** Today with fourteen habits of several areas, more than a section shows at first. */
export const busyToday = {
  '/today': {
    ...today,
    habits: Array.from({ length: 14 }, (_, index) => ({
      ...due,
      habit: {
        ...due?.habit,
        id: `00000000-0000-4000-8000-0000000000${String(index + 10)}`,
        title: `Caminar treinta minutos ${String(index + 1)}`,
        ...(index % 2 ? {} : { area: 'leisure', subcategory: 'id-leisure.travel.trips' }),
      },
    })),
  },
};

interface Setup {
  /** Merged over the account of `GET /me`. */
  me?: Record<string, unknown>;
  /** Answers of a `GET`, by path. */
  responses?: Record<string, unknown>;
  storage?: Record<string, string>;
}

export async function start(page: Page, lang: 'es' | 'en', setup: Setup = {}): Promise<void> {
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
