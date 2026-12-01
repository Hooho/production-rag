import { type ReactNode } from "react";

// 分片卡片：知识库文档详情的「全部分块」和评测语料库共用，从 App.tsx 挪出来。
// 分片技术信息的一行：名称 | 值，值下面一行小字解释；warn 是需要注意的问题，橙色显示。
export function ChunkTechRow({
  label,
  value,
  note,
  warn,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  warn?: string;
}) {
  return (
    <>
      <span>{label}</span>
      <div className="chunk-tech-value">
        <strong>{value}</strong>
        {warn && <small className="is-warn">{warn}</small>}
        {note && <small>{note}</small>}
      </div>
    </>
  );
}
