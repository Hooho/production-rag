// 来源定位：版本号、页码和标题路径，缺失的部分不显示。
export function sourceLocation(
  version?: number | null,
  page?: number | null,
  heading?: string | null,
) {
  const parts: string[] = [];
  if (version) parts.push(`v${version}`);
  if (page) parts.push(`第 ${page} 页`);
  if (heading) parts.push(heading);
  return parts.join(" · ");
}
