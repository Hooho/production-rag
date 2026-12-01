import { Fragment } from "react";

export function BracketTags({ text }: { text: string }) {
  return text
    .split(/(【[^】]+】)/)
    .filter(Boolean)
    .map((part, index) =>
      part.startsWith("【") && part.endsWith("】") ? (
        <code className="model-tag" key={index}>
          {part.slice(1, -1)}
        </code>
      ) : (
        <Fragment key={index}>{part}</Fragment>
      ),
    );
}
