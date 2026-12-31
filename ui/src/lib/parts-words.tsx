import { createContext, type ReactNode } from 'react';

// Apart from fit-parts.tsx, so an app that wraps itself in the provider does not load the Pagination
// before it needs it.

/** The words of the parts, passed once by the product in its language. */
export interface PartsWords {
  /** Why the previous button is disabled on the first part. */
  firstPageReason: string;
  /** Why the next button is disabled on the last part. */
  lastPageReason: string;
  /** Names the parts, such as "Parts of the window". */
  name: string;
  /** Names the next button, such as "Next part". */
  nextLabel: string;
  /** Names the button of a part from its number, such as "Part 2". */
  pageLabel: (page: number) => string;
  /** Names the previous button, such as "Previous part". */
  previousLabel: string;
  /** Where the person is, such as "Part 1 of 2". */
  status: (page: number, count: number) => string;
}

export const PartsContext = createContext<PartsWords | undefined>(undefined);

/**
 * With it, every Dialog and BottomSheet, and those built on them, shows content that does not fit
 * in parts with a Pagination under them instead of scrolling. Without it they scroll, and so do
 * the ones inside a provider with `words` undefined.
 */
export function PartsProvider({
  children,
  words,
}: {
  children: ReactNode;
  words: PartsWords | undefined;
}) {
  return <PartsContext value={words}>{children}</PartsContext>;
}
