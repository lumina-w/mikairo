import { getCollection, type CollectionEntry } from 'astro:content';
import { GROUPS, splitEntryId, withApp, type Lang, type NavGroup } from '@/utils/constants';

export interface NavPage {
  id: string;
  title: string;
  summary: string;
  icon: string;
}
export interface ResolvedGroup extends Omit<NavGroup, 'pages' | 'label'> {
  label: string;
  pages: NavPage[];
}

/** Guide entries of one language, keyed by page id (`habits/create`). */
export async function entriesOf(lang: Lang): Promise<Map<string, CollectionEntry<'guide'>>> {
  const entries = await getCollection('guide');
  const map = new Map<string, CollectionEntry<'guide'>>();
  for (const e of entries) {
    const { lang: l, pageId } = splitEntryId(e.id);
    if (l === lang) map.set(pageId, e);
  }
  return map;
}

/** Navigation tree of one language with titles and icons from the content frontmatter. */
export async function getNav(lang: Lang): Promise<ResolvedGroup[]> {
  const byId = await entriesOf(lang);
  return GROUPS.map((g) => ({
    id: g.id,
    icon: g.icon,
    label: g.label[lang],
    pages: g.pages.flatMap((id) => {
      const e = byId.get(id);
      return e
        ? [
            {
              id,
              title: withApp(e.data.title),
              summary: withApp(e.data.summary),
              icon: e.data.icon,
            },
          ]
        : [];
    }),
  }));
}
