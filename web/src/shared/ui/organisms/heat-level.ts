/** 0 no log, 1 = 1 to 39 %, 2 = 40 to 69 %, 3 = 70 to 99 %, 4 = 100 % (Data viz: Heatmap). */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(ratio: number | null | undefined): HeatLevel {
  if (ratio == null || ratio <= 0) return 0;
  if (ratio >= 1) return 4;
  if (ratio >= 0.7) return 3;
  if (ratio >= 0.4) return 2;
  return 1;
}
