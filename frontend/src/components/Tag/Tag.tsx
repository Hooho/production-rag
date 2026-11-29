import type { CSSProperties, ReactNode } from "react";
import { labelHue } from "../../utils/hues";
import type { Tone } from "../../types/tags";

// 公共标签（样式见 Tag.css）。颜色二选一：
//   tone：有好坏含义的状态，用语义色（含义和颜色的对应集中在 tags.ts）；
//   hue：只为区分类别，用分类色（色相来自 hues.ts）；hue 传 true 时按文字从固定分类标签里取色。
// dot：前面带圆点，表示状态；outline：只描边；plain：普通字重；mono：等宽字体；size="sm"：小号。
type TagProps = {
  tone?: Tone;
  hue?: number | true;
  dot?: boolean;
  outline?: boolean;
  plain?: boolean;
  mono?: boolean;
  size?: "sm" | "md";
  title?: string;
  className?: string;
  // 可以点的标签（例如点开看详情）：渲染成按钮。
  onClick?: () => void;
  expanded?: boolean;
  children: ReactNode;
};

export function Tag({
  tone,
  hue,
  dot,
  outline,
  plain,
  mono,
  size,
  title,
  className,
  onClick,
  expanded,
  children,
}: TagProps) {
  const classes = ["tag"];
  if (hue !== undefined) classes.push("is-hue");
  else classes.push(`tone-${tone ?? "neutral"}`);
  if (dot) classes.push("is-dot");
  if (outline) classes.push("is-outline");
  if (plain) classes.push("is-plain");
  if (mono) classes.push("is-mono");
  if (size === "sm") classes.push("is-sm");
  if (className) classes.push(className);
  const style =
    hue === undefined
      ? undefined
      : ({
          "--tag-h": hue === true ? labelHue(String(children)) : hue,
        } as CSSProperties);
  if (onClick)
    return (
      <button
        type="button"
        className={[...classes, "is-button"].join(" ")}
        style={style}
        title={title}
        onClick={onClick}
        aria-expanded={expanded}
      >
        {children}
      </button>
    );
  return (
    <span className={classes.join(" ")} style={style} title={title}>
      {children}
    </span>
  );
}
