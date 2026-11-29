import { useState } from "react";
import {
  ChunkOriginalDialog,
  type ChunkOriginal,
} from "../ChunkOriginalDialog/ChunkOriginalDialog";
import { Tag } from "../../../../components/Tag/Tag";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { chunkLabel } from "../../utils/chunkLabel";
import { extendedParts, type ChunkItem } from "../../utils/retrievalChunkItem";
import { evidenceChunkLists } from "../../utils/retrievalEvidenceTargets";

// 计分项是不是只在父块扩展拼进来的分片里（检索命中的那一片本身不含计分项）。
function hitByExtension(item: ChunkItem) {
  return (
    item.hit &&
    extendedParts(item).some((chunkId) => item.evidenceParts?.has(chunkId)) &&
    !(item.chunkId && item.evidenceParts?.has(item.chunkId))
  );
}

export function ChunkTabs({
  items,
  empty,
  question,
}: {
  items: ChunkItem[];
  empty: string;
  question: EvalQuestion;
}) {
  const [selected, setSelected] = useState<ChunkOriginal | null>(null);
  if (items.length === 0) return <p className="ag-muted">{empty}</p>;
  const groups = [
    { label: "命中", items: items.filter((item) => item.hit) },
    { label: "新增", items: items.filter((item) => item.fresh) },
    {
      label: items.some((item) => item.fresh !== undefined)
        ? "重复返回"
        : "未命中",
      items: items.filter((item) => !item.hit && !item.fresh),
    },
  ];
  return (
    <div className="ag-chunks">
      <ul className="ag-chunk-groups">
        {groups
          .filter((group) => group.items.length)
          .map((group) => (
            <li key={group.label}>
              <span className="ag-chunk-group-label">{group.label}：</span>
              <span className="ag-chunk-group-sources">
                {group.items.map((item) => (
                  <Tag
                    key={item.key}
                    hue
                    size="sm"
                    title={[
                      chunkLabel(item.position, item.chunkId),
                      item.title,
                      hitByExtension(item) ? "计分项在扩展分片中" : "",
                      "点击查看原文",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    onClick={() => {
                      const ids = item.parts?.length
                        ? item.parts
                        : item.chunkId
                          ? [item.chunkId]
                          : [];
                      const texts = question.agent?.evidence.length
                        ? question.agent.evidence
                        : question.evidence;
                      const hits = question.answerable
                        ? evidenceChunkLists(question).flatMap(
                            (chunks, index) =>
                              chunks.some((id) => ids.includes(id))
                                ? [index]
                                : [],
                          )
                        : [];
                      setSelected({
                        label: chunkLabel(item.position, item.chunkId),
                        chunkId: item.chunkId,
                        sources: [item],
                        evidence: hits.map((index) => ({
                          number: index + 1,
                          text: texts[index]?.text ?? "",
                        })),
                      });
                    }}
                  >
                    {item.chunkId || item.position != null
                      ? chunkLabel(item.position, item.chunkId)
                      : item.parts?.length
                        ? item.parts
                            .map((id) => chunkLabel(null, id))
                            .join("、")
                        : "查看原文"}
                  </Tag>
                ))}
              </span>
            </li>
          ))}
      </ul>
      <ChunkOriginalDialog value={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
