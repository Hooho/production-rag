import { Fragment, type ReactNode } from "react";
import type { TraceStep } from "../../../../types/api/chat";
import { modelTags } from "../../utils/modelTags";
import { stepTags } from "../../utils/stepTags";
import { StackTag, type StackTagItem } from "../StackTag/StackTag";
import { TagList } from "../TagList/TagList";
import { ResultFieldValue } from "../ResultFieldValue/ResultFieldValue";

// 把一段文字里出现的模型、组件名原地换成标签，其余文字照常显示。
function inlineTags(text: string, tags: StackTagItem[]): ReactNode[] {
  const labels = tags
    .map((tag) => tag.label)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (labels.length === 0) return [text];
  const pattern = new RegExp(
    `(${labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
  );
  return text.split(pattern).map((part, index) => {
    const tag = tags.find((item) => item.label === part);
    return tag ? (
      <StackTag key={index} kind={tag.kind} variant={tag.variant}>
        {tag.label}
      </StackTag>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    );
  });
}

// 展开后的「模型调用」「调用方式 / 处理方式」两行：模型显示成模型标签；调用方式先列出用到的组件标签，
// 原来的文字说明（地址、计算方式）放在下面作为补充。
export function StackField({
  field,
  value,
  step,
}: {
  field: string;
  value: unknown;
  step?: TraceStep;
}) {
  if (field === "model_called") {
    const tags = modelTags(value);
    return tags.length ? (
      <TagList tags={tags} />
    ) : (
      <ResultFieldValue value={value} field={field} />
    );
  }
  const all = step ? stepTags(step) : [];
  // 模型一般在「调用的模型」一行显示，这里只列组件；输入安全检查没有那一行，模型也在这里列出。
  const tags =
    step?.id === "input_guard"
      ? all
      : all.filter((tag) => tag.kind !== "model");
  if (tags.length === 0) {
    // 只用到模型的步骤（比如问题改写「通过 MiniMax-M3 模型改写问题」）：把文字里的模型名原地换成标签。
    const models = all.filter((tag) => tag.kind === "model");
    if (typeof value === "string" && models.length)
      return <span>{inlineTags(value, models)}</span>;
    return <ResultFieldValue value={value} field={field} />;
  }
  return (
    <>
      <TagList tags={tags} />
      {typeof value === "string" && value.trim() && (
        <small className="result-help">{value}</small>
      )}
    </>
  );
}
