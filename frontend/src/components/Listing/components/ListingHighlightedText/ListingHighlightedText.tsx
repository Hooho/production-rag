import { Fragment, type ReactNode } from "react";
import type { ProblemChunk } from "../../../../types/api/documentReviews";

// 把命中位置标成 <mark>；重叠的位置合并成一段。
export function ListingHighlightedText({
  text,
  spans,
}: {
  text: string;
  spans: ProblemChunk["spans"];
}) {
  const merged: { start: number; end: number; labels: string[] }[] = [];
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
      if (!last.labels.includes(span.label)) last.labels.push(span.label);
    } else
      merged.push({ start: span.start, end: span.end, labels: [span.label] });
  }
  const parts: ReactNode[] = [];
  let position = 0;
  merged.forEach((span, index) => {
    if (span.start > position)
      parts.push(
        <Fragment key={`t${index}`}>
          {text.slice(position, span.start)}
        </Fragment>,
      );
    parts.push(
      <mark key={`m${index}`} title={span.labels.join("、")}>
        {text.slice(span.start, span.end)}
      </mark>,
    );
    position = span.end;
  });
  if (position < text.length)
    parts.push(<Fragment key="rest">{text.slice(position)}</Fragment>);
  return <>{parts}</>;
}
