/** Parses a decimal typed with the locale separator ("1,5" in es, "1.5" in en). Returns null when invalid. */
export function parseDecimal(input: string, locale: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const decimal =
    new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === 'decimal')
      ?.value ?? '.';
  const group = decimal === ',' ? '.' : ',';
  const normalized = trimmed.replaceAll(group, '').replace(decimal, '.');
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100) / 100;
}
