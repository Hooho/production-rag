import type { Detail } from "../../types";
import { CHUNK_TABLES, mergeChunkTables } from "../../chunkTables";
import { useState } from "react";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../../../types/api/graphRetrievalTypes";
import { DetailDialog } from "../../../../../DetailDialog/DetailDialog";
import { GraphEntityDialog } from "../GraphEntityDialog/GraphEntityDialog";
import { type ChunkInfo } from "../../traceTypes";
import { ENTITY_RELATION_DIMS, RELATION_MATCH_DIMS } from "../../detailFilters";
import { NamesDetail } from "../NamesDetail/NamesDetail";
import { RelationGroupsDetail } from "../RelationGroupsDetail/RelationGroupsDetail";
import { RelationsDetail } from "../RelationsDetail/RelationsDetail";
import { ChunksDetail } from "../ChunksDetail/ChunksDetail";

const DETAIL_TITLES = {
  relationGrouping: "⑥ 关系分组",
  relationCandidates: "⑥ 候选合并与关系重排",
  names: "② 找实体 · 匹配到的名字",
  entityFilter: "③ 实体过滤 · 分数与差距",
  entityRelations: "④ 实体的关系",
  relationMatches: "⑤ 找关系",
};

export function TraceDetail({
  graph,
  detail,
  chunks,
  relations,
  onClose,
}: {
  graph: GraphTrace;
  detail: Detail;
  chunks: Map<string, ChunkInfo>;
  relations: Map<string, GraphRetrievalRelation>;
  onClose: () => void;
}) {
  const title =
    detail.kind === "chunks"
      ? `${graph.pipeline ? "⑦" : "⑥"} 取分片 · ${CHUNK_TABLES[detail.table]}`
      : detail.kind === "chunksAll"
        ? `${graph.pipeline ? "⑦" : "⑥"} 取分片 · 合计 ${graph.counts?.chunks ?? 0} 个分片`
        : detail.kind === "relationCandidates" && detail.stage
          ? `⑥ ${detail.stage === "candidates" ? "全部候选" : detail.stage === "pool" ? "进入重排" : detail.stage === "eligible" ? "重排过线" : "最终留下"} · 关系与原文`
          : DETAIL_TITLES[detail.kind];
  // 实体详情：点匹配到的名字或关系里的实体打开，内容和图谱里点实体一样。
  const [entity, setEntity] = useState<{
    id: string;
    documentId: string;
  } | null>(null);
  const openEntity = (entityId: string, documentId: string) =>
    setEntity({ id: entityId, documentId });
  // 两张关系表里的「关系相似度」是不同东西在比：③ 是「问题 × 关系」，④ 是「概括关键词 × 关系」。
  // 表头说不清，表格上方补一句，写明是哪两个在算。
  const relationVectorText = "起点 → 终点（分类）：描述";
  const question = graph.keywords?.question;
  const entityScoreHint = graph.pipeline
    ? "完整问题在每个实体的一跳关系内做向量和关键词检索，融合后参与统一关系重排。"
    : question
      ? `关系相似度 = 这次的问题「${question}」和这条关系的文字（${relationVectorText}）的相似度`
      : `关系相似度 = 这次的问题和这条关系的文字（${relationVectorText}）的相似度`;
  const relationScoreHint = graph.pipeline
    ? "完整问题在可见关系库中检索；向量和关键词排名融合后参与统一重排。"
    : `关系相似度 = 这一行的概括关键词和这条关系的文字（${relationVectorText}）的相似度`;
  return (
    <DetailDialog
      open
      title={title}
      className="grt-dialog graph-retrieval-dialog"
      size="table"
      onClose={onClose}
    >
      {/* 抽屉可能挂在别的弹窗里，不在 .diag 下面：自己带上 .diag，表格颜色变量才对。 */}
      <div className="diag grt">
        {(detail.kind === "names" || detail.kind === "entityFilter") && (
          <NamesDetail
            key={detail.kind}
            graph={graph}
            detail={detail}
            filtering={detail.kind === "entityFilter"}
            onEntity={openEntity}
          />
        )}
        {detail.kind === "entityRelations" && (
          <RelationsDetail
            trace={graph}
            rows={graph.entity_relations}
            dims={ENTITY_RELATION_DIMS}
            detail={detail}
            more={graph.dropped_more?.entity_relations}
            first="实体"
            firstValue={(row) => row.entity_name ?? ""}
            chunks={chunks}
            scoreHint={entityScoreHint}
            onEntity={openEntity}
          />
        )}
        {detail.kind === "relationMatches" && (
          <RelationsDetail
            trace={graph}
            rows={graph.relation_matches}
            dims={RELATION_MATCH_DIMS}
            detail={detail}
            more={graph.dropped_more?.relation_matches}
            first={graph.pipeline ? "完整问题" : "概括关键词"}
            firstValue={(row) => row.keyword ?? ""}
            chunks={chunks}
            extra={(row) => (row.also_entity ? "和 ④ 重复" : undefined)}
            scoreHint={relationScoreHint}
            onEntity={openEntity}
          />
        )}
        {detail.kind === "relationCandidates" && (
          <RelationsDetail
            trace={graph}
            scoreMode={
              (detail.stage === "kept" || detail.stage === "eligible") &&
              !graph.relation_rerank_error
                ? "rerank"
                : "fusion"
            }
            rows={(graph.relation_candidates ?? [])
              .filter((row) =>
                detail.stage === "pool"
                  ? row.in_pool
                  : detail.stage === "eligible"
                    ? row.in_pool &&
                      row.rerank_score != null &&
                      graph.settings?.graph_relation_rerank_min_score != null &&
                      row.rerank_score >=
                        graph.settings.graph_relation_rerank_min_score
                    : detail.stage === "kept"
                      ? row.kept
                      : true,
              )
              .map((row) => ({
                ...row,
                ...(detail.stage === "eligible"
                  ? { kept: true, reason: null }
                  : {}),
                sort_score:
                  detail.stage === "kept" || detail.stage === "eligible"
                    ? (row.rerank_score ?? row.score ?? 0)
                    : (row.fusion_score ?? 1 / (row.fusion_rank ?? 1)),
              }))}
            more={
              detail.stage === "candidates" || !detail.stage
                ? graph.dropped_more?.relation_candidates
                : 0
            }
            dims={RELATION_MATCH_DIMS}
            detail={detail}
            first="召回来源"
            firstValue={(row) =>
              row.origins
                ?.map((id) =>
                  id === "global"
                    ? "全局"
                    : (graph.entities.find((item) => item.entity_id === id)
                        ?.name ?? id),
                )
                .join("、") ?? "—"
            }
            chunks={chunks}
            scoreHint={
              graph.relation_rerank_error
                ? `重排失败，按融合排名回退：${graph.relation_rerank_error}`
                : `${detail.stage === "kept" || detail.stage === "eligible" ? "按重排分数从高到低排列" : "按融合分数从高到低排列"}，每页 6 条；原文按钮查看对应完整分片。${graph.dropped_more?.relation_candidates ? "该历史记录未保存全部候选明细，以下只展示已保存记录。" : ""}`
            }
            onEntity={openEntity}
          />
        )}
        {detail.kind === "relationGrouping" && (
          <RelationGroupsDetail graph={graph} chunks={chunks} />
        )}
        {detail.kind === "chunks" && (
          <ChunksDetail
            rows={graph.tables[detail.table]}
            relations={relations}
          />
        )}
        {detail.kind === "chunksAll" && (
          <ChunksDetail
            rows={mergeChunkTables(graph.tables)}
            relations={relations}
          />
        )}
        {entity && (
          <GraphEntityDialog
            entityId={entity.id}
            documentId={entity.documentId}
            onClose={() => setEntity(null)}
          />
        )}
      </div>
    </DetailDialog>
  );
}
