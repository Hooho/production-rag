import { StackTag } from "../StackTag/StackTag";

// Redis 短期状态：目前只有最近订单号，订单追问时使用。
export function ShortState({ value }: { value: Record<string, unknown> }) {
  return (
    <div className="mem-block">
      <div className="mem-head">
        <StackTag kind="store">Redis</StackTag>
        <strong>最近订单 {String(value.recent_order ?? "—")}</strong>
      </div>
      <small className="result-help">
        追问"它到哪了"这类问题时，用这个订单号补全
      </small>
    </div>
  );
}
