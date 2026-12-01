import { Tag } from "../../../Tag/Tag";

export function ExtractionCategoryTag({ value }: { value?: string | null }) {
  return value && value !== "未记录" ? (
    <Tag hue size="sm">
      {value}
    </Tag>
  ) : (
    <Tag tone="neutral" size="sm">
      未记录
    </Tag>
  );
}
