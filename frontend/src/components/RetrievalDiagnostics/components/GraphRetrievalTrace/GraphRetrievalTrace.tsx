import { TraceKeywords } from "./components/TraceKeywords/TraceKeywords";
import { TraceEntityRecall } from "./components/TraceEntityRecall/TraceEntityRecall";
import { TraceEntityFilter } from "./components/TraceEntityFilter/TraceEntityFilter";
import { TraceEntityRelations } from "./components/TraceEntityRelations/TraceEntityRelations";
import { TraceRelationMatches } from "./components/TraceRelationMatches/TraceRelationMatches";
import { TraceRelationRerank } from "./components/TraceRelationRerank/TraceRelationRerank";
import { TraceChunkSources } from "./components/TraceChunkSources/TraceChunkSources";
import type { Detail } from "./types";
import { formatJsonOutput } from "../../../../utils/formatJsonOutput";
import { useMemo, useState } from "react";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../types/api/graphRetrievalTypes";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import { GraphRetrievalMap } from "./components/GraphRetrievalMap/GraphRetrievalMap";
import { score } from "./formatTrace";
import { type ChunkInfo } from "./traceTypes";
import { OriginalButton } from "./components/OriginalButton/OriginalButton";
import { RelationText } from "./components/RelationText/RelationText";
import { Origin } from "./components/Origin/Origin";
import { TraceDetail } from "./components/TraceDetail/TraceDetail";
import "./styles/index.css";

// 检索过程「混合检索」里的图检索模块（docs：claude/graph-retrieval-phase2-plan.md 第一部分第四节）：
// ① 提关键词 → ② 找实体 → ③ 实体过滤 → ④ 实体的关系 → ⑤ 找关系 → ⑥ 候选重排 → ⑦ 取分片 → ⑧ 关系图。
// 页面上每一步只列数量和类型，明细在「详情」抽屉里（分页、按实体 / 关系类型 / 关键词分类，可带上去掉的项和原因）。
// 权限、生效版本在查询条件里，没有「权限过滤掉多少条」。

export function GraphRetrievalTrace({ graph }: { graph: GraphTrace }) {
  const chunks = useMemo(() => {
    const map = new Map<string, ChunkInfo>();
    for (const row of [
      ...(graph.candidate_chunks ?? []),
      ...(graph.tables.unified ?? []),
      ...graph.tables.entity,
      ...graph.tables.relation,
    ])
      if (row.text) map.set(row.chunk_id, row);
    return map;
  }, [graph]);
  const relations = useMemo(() => {
    const map = new Map<string, GraphRetrievalRelation>();
    for (const row of [...graph.entity_relations, ...graph.relation_matches])
      if (!map.has(row.relation_id)) map.set(row.relation_id, row);
    return map;
  }, [graph]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  // 字面命中（名字相同或互相包含）的实体，按「关键词|实体名」记，数量表里给它们标「字面」。
  const literalEntities = useMemo(
    () =>
      new Set(
        graph.name_matches
          .filter((item) => item.kept && item.match && item.match !== "vector")
          .map(
            (item) => `${item.keyword}|${item.entity_name ?? item.entity_id}`,
          ),
      ),
    [graph],
  );
  const words = graph.keywords;
  if (graph.status !== "ok")
    return (
      <div className="grt">
        <p className={`grt-status is-${graph.status}`}>
          {graph.status === "failed" ? "图检索失败" : "没有走图检索"}：
          {graph.reason}
        </p>
      </div>
    );
  return (
    <div className="grt">
      <TraceKeywords graph={graph} onOpenPrompt={() => setPromptOpen(true)} />
      <TraceEntityRecall graph={graph} setDetail={setDetail} />
      <TraceEntityFilter
        graph={graph}
        setDetail={setDetail}
        literalEntities={literalEntities}
      />
      <TraceEntityRelations graph={graph} setDetail={setDetail} />
      <TraceRelationMatches graph={graph} setDetail={setDetail} />
      {graph.pipeline && (
        <TraceRelationRerank graph={graph} setDetail={setDetail} />
      )}
      <TraceChunkSources graph={graph} setDetail={setDetail} />

      <section className="grt-step">
        <h5>
          {graph.pipeline ? "⑧ 关系图" : "⑦ 关系图"}
          <small>只画这道题用到的部分</small>
        </h5>
        <GraphRetrievalMap
          graph={graph}
          renderRelation={(member) => (
            <>
              <RelationText relation={member} />
              <span>
                {graph.pipeline
                  ? `关系优先级 ${score(member.score)} · 重排分数 ${score(member.rerank_score)}`
                  : `相似度 ${score(member.score)}`}{" "}
                · <Origin relation={member} />
              </span>
              {!member.kept && member.reason && (
                <p className="grt-dropped">没被留下：{member.reason}</p>
              )}
              <OriginalButton
                relation={member}
                chunk={chunks.get(member.chunk_id)}
              />
            </>
          )}
        />
      </section>
      {detail && (
        <TraceDetail
          graph={graph}
          detail={detail}
          chunks={chunks}
          relations={relations}
          onClose={() => setDetail(null)}
        />
      )}
      {promptOpen && words?.prompt && (
        <DetailDialog
          open
          title="发给模型的提示词和原始输出"
          onClose={() => setPromptOpen(false)}
        >
          {words.prompt.map((message, index) => (
            <pre className="grt-pre" key={index}>
              {message.role === "system" ? "系统：" : "用户："}
              {message.content}
            </pre>
          ))}
          <pre className="grt-pre">
            输出：
            {formatJsonOutput(words.raw_output) || words.error || "（空）"}
          </pre>
        </DetailDialog>
      )}
    </div>
  );
}
