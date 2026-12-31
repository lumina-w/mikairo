import type { HeatmapLevel } from '@/components/organisms/heatmap/heatmap';

/** Each level paints its heatmap token, with the ink that keeps 4.5:1 on it in both themes. */
export const heatClasses: Record<HeatmapLevel, string> = {
  0: 'bg-heatmap-0 text-on-heatmap-0',
  1: 'bg-heatmap-1 text-on-heatmap-1',
  2: 'bg-heatmap-2 text-on-heatmap-2',
  3: 'bg-heatmap-3 text-on-heatmap-3',
  4: 'bg-heatmap-4 text-on-heatmap-4',
};
