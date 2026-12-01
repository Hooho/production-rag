import Table from "../../../../../../components/Table/Table";
import { useId, useState } from "react";
import type { ChunkGraph } from "../../../../../../types/api/graphChunkTypes";
import { Tag } from "../../../../../../components/Tag/Tag";

export function ExtractionTables({
  graph,
  onViewOriginal,
}: {
  graph: ChunkGraph;
  onViewOriginal: (relation: {
    source: string;
    target: string;
    evidence: string;
  }) => void;
}) {
  const [tab, setTab] = useState<"entities" | "relations">("entities");
  const id = useId();
  return (
    <>
      <div
        className="graph-extraction-tabs"
        role="tablist"
        aria-label="分片抽取内容"
      >
        {(["entities", "relations"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`${id}-${value}`}
            aria-controls={`${id}-panel`}
            aria-selected={tab === value}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => setTab(value)}
            onKeyDown={(event) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                event.preventDefault();
                const next =
                  event.key === "Home"
                    ? "entities"
                    : event.key === "End"
                      ? "relations"
                      : tab === "entities"
                        ? "relations"
                        : "entities";
                setTab(next);
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`[id="${id}-${next}"]`)
                  ?.focus();
              }
            }}
          >
            {value === "entities"
              ? `实体（${graph.mentions.length}）`
              : `关系（${graph.relations.length}）`}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>
        {tab === "entities" ? (
          graph.mentions.length ? (
            <div
              className="graph-chunk-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="实体表"
            >
              <Table className="graph-table graph-chunk-entity-table">
                <thead>
                  <tr>
                    <th scope="col" className="graph-row-number">
                      序号
                    </th>
                    <th scope="col">原文名字</th>
                    <th scope="col">标准名</th>
                    <th scope="col">类型</th>
                    <th scope="col">说明</th>
                  </tr>
                </thead>
                <tbody>
                  {graph.mentions.map((item, index) => (
                    <tr key={index}>
                      <td className="graph-row-number">{index + 1}</td>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>{item.canonical || item.name}</td>
                      <td>
                        <Tag size="sm" plain hue>
                          {item.type}
                        </Tag>
                      </td>
                      <td>{item.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          ) : (
            <p className="graph-note">本片抽取成功，没有抽出实体。</p>
          )
        ) : graph.relations.length ? (
          <div
            className="graph-chunk-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="关系表"
          >
            <Table className="graph-table graph-chunk-relation-table">
              <thead>
                <tr>
                  <th scope="col" className="graph-row-number">
                    序号
                  </th>
                  <th scope="col">起点</th>
                  <th scope="col">终点</th>
                  <th scope="col">分类</th>
                  <th scope="col">AI 基于原文的总结</th>
                  <th scope="col">原文引用（原样摘抄）</th>
                </tr>
              </thead>
              <tbody>
                {graph.relations.map((item, index) => (
                  <tr key={index}>
                    <td className="graph-row-number">{index + 1}</td>
                    <td>
                      <strong>{item.source}</strong>
                    </td>
                    <td>
                      <strong>{item.target}</strong>
                    </td>
                    <td>
                      <Tag size="sm" plain hue>
                        {item.category}
                      </Tag>
                    </td>
                    <td>
                      <span className="grt-rel-desc">
                        {item.description || "—"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => onViewOriginal(item)}
                      >
                        查看原文
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : (
          <p className="graph-note">没有抽出关系。</p>
        )}
      </div>
    </>
  );
}
