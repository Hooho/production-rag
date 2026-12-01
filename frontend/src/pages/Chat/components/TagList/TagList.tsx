import { StackTag, type StackTagItem } from "../StackTag/StackTag";

export function TagList({ tags }: { tags: StackTagItem[] }) {
  return (
    <span className="step-tags">
      {tags.map((tag, index) => (
        <StackTag
          key={index}
          kind={tag.kind}
          variant={tag.variant}
          muted={Boolean(tag.muted)}
          title={tag.muted}
        >
          {tag.label}
        </StackTag>
      ))}
    </span>
  );
}
