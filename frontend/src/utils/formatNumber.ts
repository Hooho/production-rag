export function formatNumber(value: number | null | undefined, digits = 4) {
  if (value === null || value === undefined) return "—";
  return value.toFixed(digits);
}
