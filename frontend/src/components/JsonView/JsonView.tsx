import type { ReactNode } from "react";
import { TraceClamp } from "../TraceClamp/TraceClamp";

const JSON_TOKEN =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],]/g;

function highlightJson(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(JSON_TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    const [token, string, colon, literal] = match;
    if (string && colon)
      nodes.push(
        <span className="jk" key={index}>
          {string}
        </span>,
        <span className="jp" key={`${index}c`}>
          {colon}
        </span>,
      );
    else if (string)
      nodes.push(
        <span className="js" key={index}>
          {string}
        </span>,
      );
    else if (literal)
      nodes.push(
        <span className="jb" key={index}>
          {literal}
        </span>,
      );
    else if (/^[{}[\],]$/.test(token))
      nodes.push(
        <span className="jp" key={index}>
          {token}
        </span>,
      );
    else
      nodes.push(
        <span className="jn" key={index}>
          {token}
        </span>,
      );
    last = index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function JsonView({
  value,
  wrap = false,
}: {
  value: unknown;
  wrap?: boolean;
}) {
  return (
    <TraceClamp className={`agent-pre agent-json${wrap ? " is-wrapped" : ""}`}>
      {highlightJson(JSON.stringify(value, null, 2))}
    </TraceClamp>
  );
}
