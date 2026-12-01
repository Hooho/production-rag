import type { ReactNode } from "react";

import { normalizeWithMap } from "../../utils/searchText";

// 命中的文字高亮：按归一化后的位置切原文，空白差异不影响高亮位置。
export function SearchText({
  text,
  query,
}: {
  text?: string | null;
  query: string;
}): ReactNode {
  if (text == null || text === "") return null;
  const needle = normalizeWithMap(query).text;
  if (!needle) return text;
  const { text: haystack, map } = normalizeWithMap(text);
  const parts: ReactNode[] = [];
  let cursor = 0;
  let index = haystack.indexOf(needle);
  while (index >= 0) {
    const start = map[index];
    const end = map[index + needle.length - 1] + 1;
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <mark className="grt-hit" key={parts.length}>
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
    index = haystack.indexOf(needle, index + needle.length);
  }
  if (!parts.length) return text;
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
