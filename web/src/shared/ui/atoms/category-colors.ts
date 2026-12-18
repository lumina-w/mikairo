/** The 12 category swatches of the design palette. */
export type CategoryColor =
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'orange'
  | 'amber'
  | 'lime'
  | 'green'
  | 'teal'
  | 'cyan'
  | 'slate';

/** Design swatch codes, ordered as the design palette (6 per row). */
export const categoryColors: CategoryColor[] = [
  'blue',
  'indigo',
  'violet',
  'fuchsia',
  'rose',
  'orange',
  'amber',
  'lime',
  'green',
  'teal',
  'cyan',
  'slate',
];

/**
 * Swatch of each life area of the fixed tree (ADR 0020). Provisional until
 * the redesign's components assign area colors.
 */
export const areaColor: Record<string, CategoryColor> = {
  health: 'green',
  relationships: 'rose',
  work: 'indigo',
  education: 'violet',
  money: 'amber',
  purpose: 'teal',
  leisure: 'orange',
  home: 'cyan',
};

/** Literal class names per token, so the Tailwind scanner keeps every one of them. */
export const categoryColorClass: Record<
  CategoryColor,
  { bg: string; text: string; ring: string; token: CategoryColor }
> = {
  blue: { bg: 'bg-cat-blue', text: 'text-cat-blue', ring: 'ring-cat-blue', token: 'blue' },
  indigo: {
    bg: 'bg-cat-indigo',
    text: 'text-cat-indigo',
    ring: 'ring-cat-indigo',
    token: 'indigo',
  },
  violet: {
    bg: 'bg-cat-violet',
    text: 'text-cat-violet',
    ring: 'ring-cat-violet',
    token: 'violet',
  },
  fuchsia: {
    bg: 'bg-cat-fuchsia',
    text: 'text-cat-fuchsia',
    ring: 'ring-cat-fuchsia',
    token: 'fuchsia',
  },
  rose: { bg: 'bg-cat-rose', text: 'text-cat-rose', ring: 'ring-cat-rose', token: 'rose' },
  orange: {
    bg: 'bg-cat-orange',
    text: 'text-cat-orange',
    ring: 'ring-cat-orange',
    token: 'orange',
  },
  amber: { bg: 'bg-cat-amber', text: 'text-cat-amber', ring: 'ring-cat-amber', token: 'amber' },
  lime: { bg: 'bg-cat-lime', text: 'text-cat-lime', ring: 'ring-cat-lime', token: 'lime' },
  green: { bg: 'bg-cat-green', text: 'text-cat-green', ring: 'ring-cat-green', token: 'green' },
  teal: { bg: 'bg-cat-teal', text: 'text-cat-teal', ring: 'ring-cat-teal', token: 'teal' },
  cyan: { bg: 'bg-cat-cyan', text: 'text-cat-cyan', ring: 'ring-cat-cyan', token: 'cyan' },
  slate: { bg: 'bg-cat-slate', text: 'text-cat-slate', ring: 'ring-cat-slate', token: 'slate' },
};

/**
 * Classes of a code. A code outside the palette (only possible in a cache
 * written before the contract adopted the design codes) renders as the
 * neutral swatch until the next fetch replaces it.
 */
export function categoryTone(color: string): (typeof categoryColorClass)[CategoryColor] {
  const known: Partial<Record<string, (typeof categoryColorClass)[CategoryColor]>> =
    categoryColorClass;
  return known[color] ?? categoryColorClass.slate;
}
