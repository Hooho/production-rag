export function percent(value: number | null | undefined) {
  return value === null || value === undefined
    ? "—"
    : `${(value * 100).toFixed(1)}%`;
}

export function number(value: number | null | undefined, digits = 1) {
  return value === null || value === undefined
    ? "—"
    : String(Math.round(value * 10 ** digits) / 10 ** digits);
}

export function avg(values: number[]) {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null;
}

export function ratio(part: number, total: number) {
  return total
    ? `${part} / ${total} · ${Math.round((part / total) * 100)}%`
    : "—";
}
