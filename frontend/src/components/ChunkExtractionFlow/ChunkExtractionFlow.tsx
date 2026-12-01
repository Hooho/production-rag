import { useState } from "react";
import type { ChunkGraph } from "../../types/api/graphChunkTypes";
import {
  ExtractionDetail,
  type ExtractionDetailValue,
} from "./components/ExtractionDetail/ExtractionDetail";
import {
  ExtractionSteps,
  type ExtractionStep,
} from "./components/ExtractionSteps/ExtractionSteps";
import { Tag } from "../Tag/Tag";
import { ExtractionStatus } from "./components/ExtractionStatus/ExtractionStatus";
import { formatJsonOutput } from "../../utils/formatJsonOutput";
import "./ChunkExtractionFlow.css";
import { ExtractionFlowTable } from "./components/ExtractionFlowTable/ExtractionFlowTable";
import { ExtractionCategoryTag } from "./components/ExtractionCategoryTag/ExtractionCategoryTag";
import { droppedText } from "./droppedText";

export function ChunkExtractionFlow({
  graph,
  originalText,
  onRetry,
}: {
  graph: ChunkGraph;
  originalText: string;
  onRetry?: () => void;
}) {
  const [detail, setDetail] = useState<ExtractionDetailValue | null>(null);
  const parsed = graph.parsed_result;
  const relations = parsed?.relations ?? [];
  const failed = graph.status === "failed";
  const input = graph.prompt
    ?.map((message) => `【${message.role}】\n${message.content}`)
    .join("\n\n");
  const evidence = (text: string) => (
    <>
      {text || "未记录"}
      {text && (
        <button
          type="button"
          className="link-button button-sm"
          onClick={() =>
            setDetail({
              title: "完整分片原文",
              text: originalText,
              evidence: text,
            })
          }
        >
          原文
        </button>
      )}
    </>
  );
  const steps: ExtractionStep[] = [
    {
      title: "请求 AI",
      status: input
        ? graph.status === "reused"
          ? "历史请求"
          : "已记录"
        : "未记录",
      body: (
        <>
          <p>
            模型：{graph.model ?? "未记录"} · 提示词：
            {graph.prompt_tag ?? "未记录"}
          </p>
          {input && (
            <button
              type="button"
              className="link-button button-sm"
              onClick={() => setDetail({ title: "完整请求", text: input })}
            >
              完整请求
            </button>
          )}
        </>
      ),
    },
    {
      title: "模型返回",
      status: graph.raw_output != null ? "已记录" : failed ? "失败" : "未记录",
      body: (
        <>
          <p>
            输入 {graph.input_tokens ?? "未记录"} / 输出{" "}
            {graph.output_tokens ?? "未记录"} token · 耗时{" "}
            {graph.duration_ms == null
              ? "未记录"
              : `${graph.duration_ms / 1000} 秒`}
          </p>
          {graph.error && <p>{graph.error}</p>}
          {graph.raw_output != null && (
            <button
              type="button"
              className="link-button button-sm"
              onClick={() =>
                setDetail({
                  title: "模型原始输出",
                  text: formatJsonOutput(graph.raw_output),
                })
              }
            >
              原始输出
            </button>
          )}
        </>
      ),
    },
    {
      title: "解析与校验",
      status: parsed
        ? `保留 ${parsed.entities?.length ?? 0} 实体 / ${relations.length} 关系，丢弃 ${graph.dropped.length} 项`
        : "未记录",
      body: parsed ? (
        <>
          <h5>实体</h5>
          <ExtractionFlowTable
            rows={parsed.entities ?? []}
            headers={["实体名称", "类型", "模型标准名"]}
            render={(item) => (
              <>
                <td>{item.name}</td>
                <td>
                  <ExtractionCategoryTag value={item.type} />
                </td>
                <td>{item.canonical ?? "未记录"}</td>
              </>
            )}
          />
          <h5>关系</h5>
          <ExtractionFlowTable
            rows={relations}
            headers={["起点", "关系", "终点", "描述", "原文依据"]}
            render={(item) => (
              <>
                <td>{item.source}</td>
                <td>
                  <ExtractionCategoryTag value={item.category} />
                </td>
                <td>{item.target}</td>
                <td>{item.description}</td>
                <td>{evidence(item.evidence)}</td>
              </>
            )}
          />
          {graph.dropped.length > 0 && (
            <>
              <h5>丢弃项</h5>
              <ExtractionFlowTable
                rows={graph.dropped}
                headers={["类型", "内容", "原因"]}
                render={(item) => (
                  <>
                    <td>
                      <ExtractionCategoryTag
                        value={
                          item.kind === "entity"
                            ? "实体"
                            : item.kind === "relation"
                              ? "关系"
                              : item.kind
                        }
                      />
                    </td>
                    <td>{droppedText(item.item)}</td>
                    <td>
                      <Tag tone="warning" size="sm">
                        {item.reason}
                      </Tag>
                    </td>
                  </>
                )}
              />
            </>
          )}
        </>
      ) : (
        <p>解析结果未记录</p>
      ),
    },
    {
      title: "实体归并",
      status: `${graph.mentions.length} 个实体`,
      body: (
        <ExtractionFlowTable
          rows={graph.mentions}
          headers={["抽取名称", "图谱实体", "归并依据"]}
          render={(item) => (
            <>
              <td>{item.name}</td>
              <td>{item.entity_name ?? "未记录"}</td>
              <td>
                <ExtractionCategoryTag value={item.method_label} />
              </td>
            </>
          )}
        />
      ),
    },
    {
      title: "关系入图",
      status: "历史写入过程未记录",
      body: (
        <>
          <p className="extraction-step-status">
            下列为抽取关系的当前实体映射；历史写入状态未记录。
          </p>
          <ExtractionFlowTable
            rows={graph.relations}
            headers={["归并后关系", "历史写入状态"]}
            render={(item) => (
              <>
                <td>
                  {item.source_entity ?? item.source} →{" "}
                  <ExtractionCategoryTag value={item.category} /> →{" "}
                  {item.target_entity ?? item.target}
                </td>
                <td>
                  <Tag tone="neutral" size="sm">
                    未记录
                  </Tag>
                </td>
              </>
            )}
          />
        </>
      ),
    },
    {
      title: "后续处理与当前结果",
      status: graph.current_relations
        ? `当前 ${graph.current_relations.length} 条关系`
        : "未记录",
      body: (
        <>
          <h5>已保存的处理依据</h5>
          <p className="extraction-step-status">完整操作时间线未记录。</p>
          <ExtractionFlowTable
            rows={graph.processing ?? []}
            headers={["名称", "当前实体", "处理方式", "范围"]}
            render={(item) => (
              <>
                <td>{item.name}</td>
                <td>{item.entity_name}</td>
                <td>
                  <ExtractionCategoryTag value={item.method_label} />
                </td>
                <td>
                  <ExtractionCategoryTag value={item.scope_label} />
                </td>
              </>
            )}
          />
          <h5>当前入图关系</h5>
          {graph.current_relations ? (
            <ExtractionFlowTable
              rows={graph.current_relations}
              headers={["关系", "描述", "原文依据"]}
              render={(item) => (
                <>
                  <td>
                    {item.source_entity} →{" "}
                    <ExtractionCategoryTag value={item.category} /> →{" "}
                    {item.target_entity}
                  </td>
                  <td>{item.description}</td>
                  <td>{evidence(item.evidence)}</td>
                </>
              )}
            />
          ) : (
            <p>未记录</p>
          )}
        </>
      ),
    },
  ];
  return (
    <section className="chunk-group chunk-extraction-flow">
      <ExtractionStatus status={graph.status} onRetry={onRetry} />
      <ExtractionSteps steps={steps} />
      {detail && (
        <ExtractionDetail detail={detail} onClose={() => setDetail(null)} />
      )}
    </section>
  );
}
