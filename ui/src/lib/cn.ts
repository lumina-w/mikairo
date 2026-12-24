import { extendTailwindMerge } from 'tailwind-merge';

const textStyles = [
  'display',
  'heading-1',
  'heading-2',
  'heading-3',
  'title',
  'body',
  'body-sm',
  'control',
  'label',
  'caption',
  'eyebrow',
];

// The theme's own keys (src/styles/theme.css), so a consumer class replaces the library's.
const merge = extendTailwindMerge<'text-style'>({
  extend: {
    theme: {
      text: ['2xs', 'caption', 'md', 'timer', 'timer-lg', 'kpi'],
      spacing: [
        'tap',
        'control-sm',
        'control-md',
        'control-lg',
        'header',
        'header-lg',
        'nav',
        'sidebar',
        'rail',
        'inline',
        'stack',
        'section',
        'inset-control',
        'inset-card',
        'inset-sheet',
      ],
      radius: ['control', 'card', 'sheet'],
      shadow: ['float', 'focus'],
      tracking: ['display', 'heading', 'eyebrow', 'kpi', 'timer'],
      ease: ['standard'],
    },
    classGroups: {
      'text-style': [{ 'text-style': textStyles }],
    },
    conflictingClassGroups: {
      'text-style': ['font-family', 'font-size', 'leading', 'font-weight', 'tracking'],
    },
  },
});

export function cn(...classes: Array<string | false | null | undefined>): string {
  return merge(...classes);
}
