import { METHOD_LABELS } from "../../constants";

// 单张排名表给一个分片的贡献：1 / (k + 名次)。
export function RrfTerm({
  method,
  rank,
  k,
}: {
  method: string;
  rank: number;
  k: number;
}) {
  return (
    <span
      className={`rrf-term method-${method}`}
      title={`${METHOD_LABELS[method] ?? method}第 ${rank} 名：1 / (${k} + ${rank})`}
    >
      1/{k + rank}
    </span>
  );
}
