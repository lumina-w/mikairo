import type { CategoryColor } from '@mikairo/ui';

/** Swatch of each life area of the fixed tree (ADR 0020); product data, drawn by the library dots. */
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
