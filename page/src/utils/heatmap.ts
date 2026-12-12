export type HeatLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Deterministic consistency heatmap of the design mockups: `n` days laid out
 * in columns of 7, denser towards recent weeks, the last three days empty.
 */
export function heatLevels(n: number, seed: number): HeatLevel[] {
  return Array.from({ length: n }, (_, i) => {
    const week = Math.floor(i / 7);
    const r = (i * 7919 + week * seed) % 11;
    let level = r < 2 ? 0 : r < 4 ? 1 : r < 7 ? 2 : r < 9 ? 3 : 4;
    if (week > (n / 7) * 0.6 && level < 2) level += 1;
    if (i > n - 4) level = 0;
    return level as HeatLevel;
  });
}
