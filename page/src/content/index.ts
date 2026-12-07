import { loadCatalog, mergeCatalogContent } from '@utils/catalog';
import type { Locale } from '@utils/routes';
import * as en from '@/content/en';
import * as es from '@/content/es';

const CONTENT = { es, en } as const;

export type LocaleContent = (typeof CONTENT)[Locale];

export function getContent(locale: Locale): LocaleContent {
  return CONTENT[locale];
}

export async function getContentWithCatalog(locale: Locale): Promise<LocaleContent> {
  const base = getContent(locale);
  const catalog = await loadCatalog();
  return mergeCatalogContent(base, catalog, locale);
}

export type * from '@/content/types';
