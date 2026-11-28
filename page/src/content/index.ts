import type { Locale } from '@utils/routes';
import * as en from './en';
import * as es from './es';

const CONTENT = { es, en } as const;

export type LocaleContent = (typeof CONTENT)[Locale];

export function getContent(locale: Locale): LocaleContent {
  return CONTENT[locale];
}

export type * from './types';
