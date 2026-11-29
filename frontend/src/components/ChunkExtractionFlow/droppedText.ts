export function droppedText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return String(value ?? "空项");
  return Object.entries(value)
    .map(
      ([key, item]) =>
        `${key}：${typeof item === "object" ? droppedText(item) : String(item)}`,
    )
    .join("；");
}
