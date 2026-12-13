import { getCollection } from 'astro:content';
import {
  APP_NAME,
  LANGS,
  groupOf,
  pageUrl,
  splitEntryId,
  withApp,
  type Lang,
} from '@utils/constants';

// Plain-text index of the guide pages of one language, for the client-side search.
export const plain = (mdx: string): string =>
  mdx
    .replace(/^---[\s\S]*?---/, '')
    .replace(/<AppName\s*\/>/g, APP_NAME)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>|[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function getStaticPaths() {
  return LANGS.map((lang) => ({ params: { lang } }));
}

export async function GET({ params }: { params: { lang: Lang } }) {
  const entries = await getCollection('guide');
  const rows = entries.flatMap((e) => {
    const { lang, pageId } = splitEntryId(e.id);
    if (lang !== params.lang) return [];
    const body = e.body ?? '';
    return [
      {
        url: pageUrl(lang, pageId),
        title: withApp(e.data.title),
        group: groupOf(pageId)?.label[lang] ?? '',
        summary: withApp(e.data.summary),
        headings: Array.from(body.matchAll(/^#{2,3}\s+(.+)$/gm)).map((m) => plain(m[1])),
        text: plain(body),
      },
    ];
  });
  return new Response(JSON.stringify(rows), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
