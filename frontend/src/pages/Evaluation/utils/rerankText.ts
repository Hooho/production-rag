export function rerankText(value: number | null | undefined, extended = false) {
  return !extended && typeof value === "number" && Number.isFinite(value)
    ? `重排分 ${value.toFixed(2)}`
    : "";
}
