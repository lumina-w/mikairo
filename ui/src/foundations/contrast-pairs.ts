import type tokens from '@/tokens/tokens.json';

export type ColorRole = keyof (typeof tokens)['color']['light'];

/**
 * `text` needs 4.5:1 and `non-text` 3:1 (WCAG 2.2 1.4.3 and 1.4.11), in both modes, and
 * `tests/foundations.test.ts` fails when one does not. A `decorative` pair is shown for
 * reference only: that role never identifies a control or carries meaning on its own.
 */
export type ContrastKind = 'decorative' | 'non-text' | 'text';

export type ContrastPair = { background: ColorRole; foreground: ColorRole; kind: ContrastKind };

const pairs = (kind: ContrastKind, list: [ColorRole, ColorRole][]): ContrastPair[] =>
  list.map(([foreground, background]) => ({ background, foreground, kind }));

export const minimumContrast: Record<ContrastKind, number> = {
  decorative: 0,
  'non-text': 3,
  text: 4.5,
};

export const contrastPairs: ContrastPair[] = [
  ...pairs('text', [
    ['action-hover', 'action-subtle'],
    ['action-text', 'action-subtle'],
    ['action-text', 'bg'],
    ['action-text', 'surface'],
    ['action-text', 'surface-sunken'],
    ['danger-text', 'danger-subtle'],
    ['danger-text', 'surface'],
    ['fg', 'bg'],
    ['fg', 'info-subtle'],
    ['fg', 'selection'],
    ['fg', 'surface'],
    ['fg', 'surface-elevated'],
    ['fg', 'surface-sunken'],
    ['fg-muted', 'bg'],
    ['fg-muted', 'info-subtle'],
    ['fg-muted', 'surface'],
    ['fg-muted', 'surface-elevated'],
    ['fg-muted', 'surface-sunken'],
    ['fg-subtle', 'bg'],
    ['fg-subtle', 'surface'],
    ['fg-subtle', 'surface-elevated'],
    ['fg-subtle', 'surface-sunken'],
    ['info-text', 'info-subtle'],
    ['info-text', 'surface'],
    ['on-achievement', 'achievement'],
    ['on-action', 'action'],
    ['on-action', 'action-hover'],
    ['on-danger', 'danger-hover'],
    ['on-danger', 'danger-strong'],
    ['on-streak', 'streak'],
    ['on-success', 'success'],
    ['reward-text', 'reward-subtle'],
    ['reward-text', 'surface'],
    ['streak-text', 'streak-subtle'],
    ['streak-text', 'surface'],
    ['success-text', 'success-subtle'],
    ['success-text', 'surface'],
    ['toast-action-text', 'toast-action-subtle'],
    ['toast-action-text', 'toast-bg'],
    ['toast-fg', 'toast-bg'],
    ['warning-text', 'surface'],
    ['warning-text', 'warning-subtle'],
  ]),
  ...pairs('non-text', [
    ['achievement', 'surface'],
    ['action', 'bg'],
    ['action', 'info-subtle'],
    ['action', 'surface'],
    ['border-control', 'bg'],
    ['border-control', 'surface'],
    ['border-control', 'surface-sunken'],
    ['danger', 'surface'],
    ['info', 'info-subtle'],
    ['info', 'surface'],
    ['streak', 'surface'],
    ['success', 'surface'],
  ]),
  ...pairs('decorative', [
    ['border', 'bg'],
    ['border', 'surface'],
    ['focus-ring', 'bg'],
    ['focus-ring', 'surface'],
    ['reward', 'surface'],
    ['reward-border', 'surface'],
    ['track', 'surface'],
    ['warning', 'surface'],
  ]),
];
