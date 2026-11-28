import { TraceKeywords } from "./components/TraceKeywords/TraceKeywords";
import { TraceEntityRecall } from "./components/TraceEntityRecall/TraceEntityRecall";
import { TraceEntityFilter } from "./components/TraceEntityFilter/TraceEntityFilter";
import { TraceEntityRelations } from "./components/TraceEntityRelations/TraceEntityRelations";
import { TraceRelationMatches } from "./components/TraceRelationMatches/TraceRelationMatches";
import { TraceRelationRerank } from "./components/TraceRelationRerank/TraceRelationRerank";
import { TraceChunkSources } from "./components/TraceChunkSources/TraceChunkSources";
import { TracePager } from "./components/TracePager/TracePager";
import type { Detail } from "./types";
import { CHUNK_TABLES, mergeChunkTables } from "./chunkTables";
import { PAGE_SIZE } from "./constants";
import { formatJsonOutput } from "../../../../utils/formatJsonOutput";
import { Tag } from "../../../Tag/Tag";
import {
  EvalEvidenceAnnotation,
  EvalEvidenceFilter,
  useEvalEvidenceFilter,
} from "../../../../EvalEvidenceAnnotation";
import Table from "../../../Table/Table";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTable,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../dao/graphRetrievalTypes";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import { DetailDialogHeaderActions } from "../../../DetailDialog/components/DetailDialogHeaderActions/DetailDialogHeaderActions";
import { GraphEntityDialog } from "../../../../GraphEntityDialog";
import { GraphRetrievalMap } from "./components/GraphRetrievalMap/GraphRetrievalMap";
import { ChunkOriginalText } from "../../../../ChunkOriginalText";
import { InfoPopover } from "../../../InfoPopover/InfoPopover";
import { labelHue } from "../../../../utils/hues";
import {
  buildHaystack,
  normalizeSearch,
  SearchText,
} from "../../../../searchText";
import "./styles/index.css";

// 检索过程「混合检索」里的图检索模块（docs：claude/graph-retrieval-phase2-plan.md 第一部分第四节）：
// ① 提关键词 → ② 找实体 → ③ 实体过滤 → ④ 实体的关系 → ⑤ 找关系 → ⑥ 候选重排 → ⑦ 取分片 → ⑧ 关系图。
// 页面上每一步只列数量和类型，明细在「详情」抽屉里（分页、按实体 / 关系类型 / 关键词分类，可带上去掉的项和原因）。
// 权限、生效版本在查询条件里，没有「权限过滤掉多少条」。

function score(value: number | null | undefined) {
  return value === null || value === undefined ? "—" : value.toFixed(2);
}

// 分片序号：分片 id 末尾是这一片的位置（从 0 开始），页面上从第 1 片数（和评测里的一致）。
function chunkNumber(chunkId?: string | null) {
  const index = chunkId?.match(/:(\d+)$/)?.[1];
  return index === undefined ? null : Number(index) + 1;
}

type ChunkInfo = Pick<
  GraphRetrievalTable,
  "chunk_id" | "title" | "text" | "heading" | "version"
>;

// 分片原文是三段拼起来的：上下文说明、标题路径、正文。
// 拆开各给一个底色，一眼能看出哪段是什么（结构与后端 app/storage.py 的 chunk_body 一致）。
// 原文：整片原文，高亮这条关系的原文引用和起点、终点的名字。
function OriginalButton({
  relation,
  chunk,
}: {
  relation: GraphRetrievalRelation;
  chunk?: ChunkInfo;
}) {
  return (
    <InfoPopover
      title={chunk?.title ?? relation.title ?? "原文"}
      content={() => {
        if (!chunk?.text) {
          return (
            <div className="grt-original-missing">
              <p>此记录未保存完整分片，以下为抽取时记录的原文引用：</p>
              <blockquote>{relation.evidence || "（没有原文引用）"}</blockquote>
            </div>
          );
        }
        return (
          <ChunkOriginalText
            text={chunk.text}
            groups={[
              {
                kind: "evidence",
                texts: (relation.evidence ?? "")
                  .split("||")
                  .filter((item) => item.trim()),
              },
              { kind: "entity", texts: [relation.source, relation.target] },
            ]}
          />
        );
      }}
    >
      <button type="button" className="link-button button-sm">
        原文
      </button>
    </InfoPopover>
  );
}

// 关系类型的颜色和图谱里一致：同一个类型在图谱侧栏和这里是一个颜色（hues.ts 的 labelHue）。
function categoryStyle(category: string) {
  return { "--tag-h": labelHue(category) } as CSSProperties;
}

// 关系按三行显示：先是谁和谁之间有什么关系（起点 → 关系类型 → 终点），
// 再是这条关系自己的描述，最后是原文引用。实体名字可以点开看详情。
function RelationText({
  relation,
  onEntity,
  query,
}: {
  relation: GraphRetrievalRelation;
  onEntity?: (entityId: string, documentId: string) => void;
  query?: string;
}) {
  const renamed = (name: string, entity: string | null) =>
    entity && entity !== name ? (
      <small className="grt-entity-of" title={`归到实体「${entity}」`}>
        （<SearchText text={entity} query={query ?? ""} />）
      </small>
    ) : null;
  const entityName = (text: string, entityId: string, entity: string | null) =>
    onEntity && entityId ? (
      <button
        type="button"
        className="link-button button-sm grt-entity-name"
        title={`看实体「${entity ?? text}」的详情`}
        onClick={() => onEntity(entityId, relation.document_id)}
      >
        <SearchText text={text} query={query ?? ""} />
      </button>
    ) : (
      <b>
        <SearchText text={text} query={query ?? ""} />
      </b>
    );
  return (
    <span className="grt-rel">
      <EvalEvidenceAnnotation
        chunkId={relation.chunk_id}
        relationEvidence={relation.evidence ?? null}
        relationId={relation.relation_id}
      />
      <span className="grt-rel-line">
        {entityName(
          relation.source,
          relation.source_entity_id,
          relation.source_entity,
        )}
        {renamed(relation.source, relation.source_entity)}
        <span className="grt-arrow">→</span>
        <small
          className="grt-category is-hue"
          style={categoryStyle(relation.category)}
        >
          <SearchText text={relation.category} query={query ?? ""} />
        </small>
        <span className="grt-arrow">→</span>
        {entityName(
          relation.target,
          relation.target_entity_id,
          relation.target_entity,
        )}
        {renamed(relation.target, relation.target_entity)}
      </span>
      {relation.description && (
        <small className="grt-rel-desc">
          <SearchText text={relation.description} query={query ?? ""} />
        </small>
      )}
      {relation.evidence && (
        <small className="grt-evidence" title="原文引用">
          「<SearchText text={relation.evidence} query={query ?? ""} />」
        </small>
      )}
    </span>
  );
}

function Result({
  kept,
  reason,
  extra,
  row,
  trace,
  query,
}: {
  row?: GraphRetrievalRelation;
  trace?: GraphTrace;
  kept: boolean;
  reason?: string | null;
  extra?: string;
  query?: string;
}) {
  const settings = trace?.settings;
  const minimum = settings?.graph_relation_rerank_min_score;
  const limit = settings?.graph_relation_return_limit;
  const capacity = settings?.graph_relation_rerank_candidates;
  const details: string[] = [];
  if (row && row.fusion_rank !== undefined) {
    if (
      row.rerank_score != null &&
      minimum != null &&
      !trace?.relation_rerank_error
    ) {
      details.push(
        `重排得分 ${score(row.rerank_score)} ${row.rerank_score >= minimum ? "≥" : "<"} ${score(minimum)}，${row.rerank_score >= minimum ? "已达标" : "未达标"}`,
      );
    }
    if (
      (kept || reason === "超过关系保留上限") &&
      row.rerank_rank != null &&
      limit != null &&
      row.group_round == null
    ) {
      details.push(
        `重排名次第 ${row.rerank_rank} 名，${kept ? "在保留的" : "超出保留的"}前 ${limit} 条${kept ? "内" : "上限"}`,
      );
    }
    if (reason === "超过关系重排候选上限") {
      details.push(`未被保底选入，融合排名第 ${row.fusion_rank} 名`);
      details.push(
        `重排候选池${capacity != null ? `最多 ${capacity} 条，` : "："}未参与重排`,
      );
    }
    if (row.group_round != null) {
      details.push(
        `组内第 ${row.group_round} 条 · 第 ${row.group_round} 轮 · 选择顺序第 ${row.selection_rank} 名`,
      );
      if (limit != null) details.push(`分轮选取最多保留 ${limit} 条`);
    }
    if (trace?.relation_rerank_error && kept) {
      details.push("重排未成功，按融合排名保留");
      if (limit != null)
        details.push(`融合排名第 ${row.fusion_rank} 名，最多保留 ${limit} 条`);
    }
  }
  if (row && row.fusion_rank !== undefined) {
    // 历史记录缺少 in_pool 时，只使用已有排名或最终结果判断，不推测步骤。
    const entered =
      row.in_pool ??
      (row.rerank_rank != null || kept
        ? true
        : reason === "超过关系重排候选上限"
          ? false
          : undefined);
    const detailLines = (
      <>
        {!kept && reason && reason !== "超过关系重排候选上限" && (
          <small className="grt-result-detail">
            <SearchText text={reason} query={query ?? ""} />
          </small>
        )}
        {details.map((text, index) => (
          <small className="grt-result-detail" key={index}>
            <SearchText text={text} query={query ?? ""} />
          </small>
        ))}
      </>
    );
    return (
      <div className="grt-result grt-result-steps">
        {extra && <small className="grt-result-source">{extra}</small>}
        <div>
          <span className="grt-kept">✓ 进入候选</span>
        </div>
        <div>
          <span
            className={
              entered === true
                ? "grt-kept"
                : entered === false
                  ? "grt-pool-dropped"
                  : "grt-step-muted"
            }
          >
            {entered === true
              ? "✓ 进入重排"
              : entered === false
                ? "✕ 未进入重排"
                : "— 重排状态未记录"}
          </span>
          {entered === false && detailLines}
        </div>
        <div>
          <span
            className={
              entered === false
                ? "grt-step-muted"
                : kept
                  ? "grt-kept"
                  : "grt-dropped"
            }
          >
            {entered === false
              ? "— 最终留下（未进入）"
              : kept
                ? "✓ 最终留下"
                : "✕ 最终未留下"}
          </span>
          {entered !== false && detailLines}
        </div>
      </div>
    );
  }
  return (
    <div className="grt-result">
      <span
        className={
          kept
            ? "grt-kept"
            : reason === "超过关系重排候选上限"
              ? "grt-pool-dropped"
              : "grt-dropped"
        }
      >
        {kept ? (
          `✓ 留下${extra ? ` · ${extra}` : ""}`
        ) : (
          <>
            ✕{" "}
            <SearchText
              text={
                reason === "超过关系重排候选上限"
                  ? "未进入重排候选池"
                  : reason || "去掉"
              }
              query={query ?? ""}
            />
          </>
        )}
      </span>
      {details.map((text, index) => (
        <small className="grt-result-detail" key={index}>
          <SearchText text={text} query={query ?? ""} />
        </small>
      ))}
    </div>
  );
}

function Origin({
  relation,
  query,
}: {
  relation: GraphRetrievalRelation;
  query?: string;
}) {
  return (
    <span className="grt-origin">
      <EvalEvidenceAnnotation chunkId={relation.chunk_id} origin />
      {relation.title ? (
        <SearchText text={relation.title} query={query ?? ""} />
      ) : (
        "—"
      )}
      {relation.version_number ? <em>图 v{relation.version_number}</em> : null}
    </span>
  );
}

type NameMatch = GraphTrace["name_matches"][number];
// hue：这个维度的值是关系类型，按 hues.ts 的 labelHue 上色，和图谱里的关系类型一个颜色。
type Dim<T> = {
  key: string;
  label: string;
  value: (item: T) => string;
  hue?: boolean;
};

const MATCH_LABELS = {
  exact: "字面相同",
  contains: "字面包含",
  vector: "向量",
};
// 结果这一维：留下的算一类，去掉的按原因分开（原因里带具体数字，但同一次检索里是稳定的）。
const resultLabel = (item: { kept: boolean; reason?: string | null }) =>
  item.kept ? "留下" : item.reason || "去掉";
const NAME_DIMS: Dim<NameMatch>[] = [
  { key: "keyword", label: "按关键词", value: (item) => item.keyword },
  {
    key: "match",
    label: "按匹配方式",
    value: (item) => MATCH_LABELS[item.match ?? "vector"],
  },
  {
    key: "entity",
    label: "按实体",
    value: (item) => item.entity_name ?? "—",
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];
const ENTITY_RELATION_DIMS: Dim<RelationRow>[] = [
  {
    key: "entity",
    label: "按实体",
    value: (item) => item.entity_name ?? "—",
  },
  {
    key: "category",
    label: "按关系类型",
    value: (item) => item.category,
    hue: true,
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];
const RELATION_MATCH_DIMS: Dim<RelationRow>[] = [
  { key: "keyword", label: "按关键词", value: (item) => item.keyword ?? "—" },
  {
    key: "category",
    label: "按关系类型",
    value: (item) => item.category,
    hue: true,
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];

// 搜索只看这一行看得见的文字：把每个单元格的内容拼起来，任何一处命中就显示这一行。
function nameHaystack(match: NameMatch) {
  return buildHaystack([
    match.keyword,
    match.name,
    match.entity_name,
    match.entity_type,
    match.vector_text,
    match.title,
    match.version_number ? `图 v${match.version_number}` : "",
    MATCH_LABELS[match.match ?? "vector"],
    match.score,
    match.gap,
    match.kept ? "留下" : match.reason || "去掉",
  ]);
}

function relationHaystack(row: RelationRow, first: string) {
  return buildHaystack([
    first,
    row.source,
    row.source_entity,
    row.source_type,
    row.target,
    row.target_entity,
    row.target_type,
    row.category,
    row.description,
    row.evidence,
    row.title,
    row.version_number ? `图 v${row.version_number}` : "",
    row.kept ? "留下" : row.reason || "去掉",
    row.score,
    row.vector_score,
    row.keyword_score,
    row.fusion_score,
    row.rerank_score,
    row.vector_rank,
    row.keyword_rank,
    row.fusion_rank,
    row.rerank_rank,
  ]);
}

function chunkHaystack(
  row: GraphRetrievalTable,
  relations: Map<string, GraphRetrievalRelation>,
) {
  const linked = row.relation_ids
    .map((id) => relations.get(id))
    .filter((item): item is GraphRetrievalRelation => !!item);
  return buildHaystack([
    row.title,
    row.heading,
    row.text,
    row.chunk_id,
    row.relation_ids.join(" "),
    row.rank,
    row.score,
    row.version,
    row.reason,
    // 「来自哪些关系」这一列里看得见的名字和关系类型，也算这一行的内容。
    ...linked.flatMap((item) => [
      item.source,
      item.target,
      item.category,
      item.description,
      item.evidence,
    ]),
  ]);
}

// 明细列表：上面选分类方式和分类值，可以带上去掉的项，右上角可以按内容搜索，下面分页。
// 搜索、分类、「包括去掉的」三个条件取交集；搜索只看这一行可见的文字，不看没显示的字段。
function useDetailList<
  T extends { kept: boolean; score?: number | null; sort_score?: number },
>(
  items: T[],
  dims: Dim<T>[],
  initialDim?: string,
  initialValue?: string,
  searchOf?: (item: T) => string,
  evidenceOf?: (item: T) => {
    chunkId?: string | null;
    text?: string;
    relationId?: string;
  },
) {
  const [dimKey, setDimKey] = useState(initialDim ?? dims[0]?.key ?? "");
  const [value, setValue] = useState<string | null>(initialValue ?? null);
  // 默认列出全部（包括去掉的，按分数降序），能看到匹配到的每一项和去掉的原因；可以取消勾选只看留下的。
  const [dropped, setDropped] = useState(true);
  const [page, setPage] = useState(1);
  const [query, setQueryState] = useState("");
  const dim = dims.find((item) => item.key === dimKey);
  const pool = dropped ? items : items.filter((item) => item.kept);
  const options = useMemo(() => {
    const counts = new Map<string, number>();
    if (dim)
      for (const item of pool)
        counts.set(dim.value(item), (counts.get(dim.value(item)) ?? 0) + 1);
    return [...counts.entries()];
  }, [pool, dim]);
  const needle = normalizeSearch(query);
  const byDim =
    dim && value !== null
      ? pool.filter((item) => dim.value(item) === value)
      : pool;
  const filtered = needle
    ? byDim.filter((item) => (searchOf?.(item) ?? "").includes(needle))
    : byDim;
  const evidenceFilter = useEvalEvidenceFilter(filtered, evidenceOf);
  const ordered = [...evidenceFilter.rows].sort(
    (a, b) =>
      (b.sort_score ?? b.score ?? -Infinity) -
      (a.sort_score ?? a.score ?? -Infinity),
  );
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  return {
    evidenceFilter,
    setEvidenceFilter: () => setPage(1),
    dims,
    dimKey,
    setDim: (key: string) => {
      setDimKey(key);
      setValue(null);
      setPage(1);
    },
    options,
    value,
    setValue: (next: string | null) => {
      setValue(next);
      setPage(1);
    },
    dropped,
    droppedCount: items.filter((item) => !item.kept).length,
    setDropped: (next: boolean) => {
      setDropped(next);
      setPage(1);
    },
    query,
    setQuery: (next: string) => {
      setQueryState(next);
      setPage(1);
    },
    total: ordered.length,
    poolTotal: pool.length,
    page: current,
    setPage,
    rows: ordered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
  };
}

function DetailFilters<T extends { kept: boolean }>({
  list,
  more,
  placeholder,
  sourceFilter,
}: {
  list: ReturnType<typeof useDetailList<T>>;
  more?: number;
  placeholder?: string;
  sourceFilter?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = optionsRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setOverflowing(node.scrollHeight > 58),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [list.dimKey, list.options.length]);
  // 关系类型这一维按 hues.ts 的 labelHue 上色，和图谱里的关系类型一个颜色。
  const hueDim = list.dims.find((item) => item.key === list.dimKey)?.hue;
  return (
    <div className="grt-filters">
      <div className="grt-filter-top">
        {sourceFilter}
        <EvalEvidenceFilter
          filter={list.evidenceFilter}
          onChange={list.setEvidenceFilter}
        />
        {list.dims.length > 1 && (
          <div className="grt-chips grt-filter-group" role="tablist">
            {list.dims.map((dim) => (
              <button
                key={dim.key}
                type="button"
                role="tab"
                aria-selected={list.dimKey === dim.key}
                className={`secondary-button button-sm grt-chip is-dim${list.dimKey === dim.key ? " is-active" : ""}`}
                onClick={() => list.setDim(dim.key)}
              >
                {dim.label}
              </button>
            ))}
          </div>
        )}
        {list.droppedCount > 0 && (
          <label className="grt-dropped-toggle">
            <input
              type="checkbox"
              checked={list.dropped}
              onChange={(event) => list.setDropped(event.target.checked)}
            />
            包括去掉的 {list.droppedCount} 条
            {more ? `（另有 ${more} 条只记了数量）` : ""}
          </label>
        )}
        {/* 搜索框在右上角：按这一行看得见的文字过滤，和分类、「包括去掉的」取交集。 */}
        <DetailDialogHeaderActions>
          <div className="grt-search">
            <input
              type="search"
              value={list.query}
              placeholder={placeholder ?? "搜索"}
              aria-label={placeholder ?? "搜索"}
              onChange={(event) => list.setQuery(event.target.value)}
            />
            {list.query && (
              <button
                type="button"
                className="link-button"
                onClick={() => list.setQuery("")}
              >
                清空
              </button>
            )}
          </div>
        </DetailDialogHeaderActions>
      </div>
      {list.dims.length > 0 && list.options.some(([name]) => name !== "—") && (
        <div className="grt-category-row">
          <div
            ref={optionsRef}
            className={`secondary-button button-sm grt-chips grt-category-values${expanded ? " is-expanded" : ""}`}
          >
            <button
              type="button"
              className={`secondary-button button-sm grt-chip${list.value === null ? " is-active" : ""}`}
              onClick={() => list.setValue(null)}
            >
              全部 <em>{list.poolTotal}</em>
            </button>
            {list.options.map(([name, count]) => (
              <button
                key={name}
                type="button"
                className={`secondary-button button-sm grt-chip${list.value === name ? " is-active" : ""}${hueDim ? " is-hue" : ""}`}
                style={
                  hueDim
                    ? ({ "--tag-h": labelHue(name) } as CSSProperties)
                    : undefined
                }
                onClick={() => list.setValue(name)}
              >
                {name} <em>{count}</em>
              </button>
            ))}
          </div>
          {overflowing && (
            <button
              type="button"
              className="link-button button-sm"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "收起" : "展开"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const DETAIL_TITLES = {
  relationGrouping: "⑥ 关系分组",
  relationCandidates: "⑥ 候选合并与关系重排",
  names: "② 找实体 · 匹配到的名字",
  entityFilter: "③ 实体过滤 · 分数与差距",
  entityRelations: "④ 实体的关系",
  relationMatches: "⑤ 找关系",
};

function TraceDetail({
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

function NamesDetail({
  graph,
  detail,
  onEntity,
  filtering,
}: {
  graph: GraphTrace;
  filtering: boolean;
  detail: { dim?: string; value?: string };
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  const list = useDetailList(
    filtering
      ? graph.name_matches
      : graph.name_matches.map((match) => ({
          ...match,
          kept: true,
          reason: null,
          score: match.keyword_score ?? 0,
        })),
    filtering ? NAME_DIMS : NAME_DIMS.filter((dim) => dim.key !== "result"),
    detail.dim,
    detail.value,
    nameHaystack,
  );
  return (
    <>
      <DetailFilters
        list={list}
        more={graph.dropped_more?.names}
        placeholder="搜关键词、名字或出处"
      />
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table grt-table"
      >
        <thead>
          <tr>
            <th>具体关键词</th>
            <th>匹配到的名字</th>
            <th>算向量用的文字</th>
            <th>出自</th>
            <th>匹配方式</th>
            <th>归到实体</th>
            {filtering && <th>结果</th>}
          </tr>
        </thead>
        <tbody>
          {list.rows.map((match, index) => (
            <tr
              key={`${match.keyword}-${match.entity_id}-${match.name}-${index}`}
              className={!filtering || match.kept ? "" : "is-dropped"}
            >
              <td>
                <SearchText text={match.keyword} query={list.query} />
              </td>
              <td>
                {/* 匹配到的名字点开看实体详情，和图谱里点实体一样。 */}
                {onEntity && match.entity_id ? (
                  <button
                    type="button"
                    className="link-button button-sm"
                    title={`看实体「${match.entity_name ?? match.name}」的详情`}
                    onClick={() => onEntity(match.entity_id, match.document_id)}
                  >
                    <SearchText text={match.name} query={list.query} />
                  </button>
                ) : (
                  <SearchText text={match.name} query={list.query} />
                )}
              </td>
              <td>
                {/* 名字向量是用这段文字算的：名字（类型）：描述1；描述2 */}
                <span
                  className="grt-vector-text"
                  title={match.vector_text ?? ""}
                >
                  {match.vector_text ? (
                    <SearchText text={match.vector_text} query={list.query} />
                  ) : (
                    "—"
                  )}
                </span>
              </td>
              <td>
                {match.title ? (
                  <SearchText text={match.title} query={list.query} />
                ) : (
                  "—"
                )}
                {match.version_number ? (
                  <em className="grt-v">
                    图 v
                    <SearchText
                      text={String(match.version_number)}
                      query={list.query}
                    />
                  </em>
                ) : null}
              </td>
              <td className="num">
                <Tag size="sm" hue={match.match === "vector" ? 220 : 30}>
                  {match.match === "vector" ? "向量匹配" : "字面匹配"}
                </Tag>
                <small>
                  {match.match === "exact"
                    ? "字面相同 · "
                    : match.match === "contains"
                      ? "字面包含 · "
                      : ""}
                  {filtering && graph.name_score_query
                    ? "完整问题相似度 "
                    : "向量相似度 "}
                  {(filtering ? match.score : match.keyword_score) == null ? (
                    "未记录"
                  ) : (
                    <SearchText text={score(match.score)} query={list.query} />
                  )}
                </small>
                {filtering && graph.name_score_query && (
                  <small>
                    {match.baseline
                      ? "基准"
                      : match.gap == null
                        ? "无分数，未参与消歧"
                        : match.gap < 0
                          ? `比基准高 ${Math.abs(match.gap).toFixed(2)}`
                          : `比基准低 ${match.gap.toFixed(2)}`}
                  </small>
                )}
              </td>
              <td>
                {match.entity_name ? (
                  <SearchText text={match.entity_name} query={list.query} />
                ) : (
                  "—"
                )}
                {match.entity_type ? (
                  <small>（{match.entity_type}）</small>
                ) : null}
              </td>
              {filtering && (
                <td>
                  <Result
                    kept={match.kept}
                    reason={match.reason}
                    query={list.query}
                  />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}

function RelationGroupsDetail({
  graph,
  chunks,
}: {
  graph: GraphTrace;
  chunks: Map<string, ChunkInfo>;
}) {
  const [page, setPage] = useState(1);
  const groups = new Map<string, GraphRetrievalRelation[]>();
  const evidenceFilter = useEvalEvidenceFilter(
    (graph.relation_candidates ?? []).filter((row) => !!row.group_key),
    (row) => ({ chunkId: row.chunk_id, relationId: row.relation_id }),
  );
  for (const row of [...evidenceFilter.rows].sort(
    (a, b) => (a.selection_rank ?? Infinity) - (b.selection_rank ?? Infinity),
  )) {
    if (!row.group_key) continue;
    const key = JSON.stringify(row.group_key);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const rows = [...groups.entries()];
  return (
    <>
      <p>
        共 {rows.length} 组，每组一行；组内列出符合筛选条件的关系及入选结果。
      </p>
      <EvalEvidenceFilter filter={evidenceFilter} onChange={() => setPage(1)} />
      <Table className="grt-groups-table">
        <thead>
          <tr>
            <th>实体关系组</th>
            <th>入选 / 总数</th>
            <th>关系明细</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
            .map(([key, group]) => (
              <tr key={key}>
                <td>
                  {group[0].source_entity ?? group[0].source} →{" "}
                  {group[0].category} →{" "}
                  {group[0].target_entity ?? group[0].target}
                </td>
                <td>
                  {group.filter((row) => row.kept).length} / {group.length}
                </td>
                <td>
                  <Table
                    className="diag-table grt-table grt-group-inner"
                    size="compact"
                  >
                    <thead>
                      <tr>
                        <th>关系</th>
                        <th>重排分数</th>
                        <th>出处</th>
                        <th>结果</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map((row) => (
                        <tr
                          key={row.relation_id}
                          className={row.kept ? "" : "is-dropped"}
                        >
                          <td>
                            <RelationText relation={row} />
                          </td>
                          <td>{score(row.rerank_score)}</td>
                          <td>
                            <Origin relation={row} />
                            <OriginalButton
                              relation={row}
                              chunk={chunks.get(row.chunk_id)}
                            />
                          </td>
                          <td>
                            <Result
                              row={row}
                              trace={graph}
                              kept={row.kept}
                              reason={row.reason}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </td>
              </tr>
            ))}
        </tbody>
      </Table>
      <TracePager page={page} total={rows.length} onPage={setPage} />
    </>
  );
}

function RelationsDetail({
  trace,
  rows,
  dims,
  detail,
  more,
  first,
  firstValue,
  chunks,
  extra,
  scoreHint,
  scoreMode,
  onEntity,
}: {
  trace?: GraphTrace;
  rows: RelationRow[];
  dims: Dim<RelationRow>[];
  detail: {
    dim?: string;
    value?: string;
    stage?: "candidates" | "pool" | "eligible" | "kept";
  };
  more?: number;
  first: string;
  firstValue: (row: RelationRow) => string;
  chunks: Map<string, ChunkInfo>;
  extra?: (row: RelationRow) => string | undefined;
  scoreHint?: string;
  scoreMode?: "fusion" | "rerank";
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  const early = scoreMode !== "rerank";
  const [source, setSource] = useState("all");
  const sourceMatch = (row: RelationRow, value: string) => {
    const origins = row.origins ?? [];
    const global = origins.includes("global");
    const entity = origins.some((origin) => origin !== "global");
    return (
      value === "all" ||
      (value === "entity" && entity && !global) ||
      (value === "global" && global && !entity) ||
      (value === "both" && entity && global)
    );
  };
  const visibleRows = rows
    .filter((row) => sourceMatch(row, source))
    .map((row) =>
      early
        ? {
            ...row,
            kept: true,
            reason: null,
            rerank_score: undefined,
            rerank_rank: undefined,
            fusion_score: scoreMode
              ? row.fusion_score
              : (row.recall_fusion_score ?? row.fusion_score),
            fusion_rank: scoreMode
              ? row.fusion_rank
              : (row.recall_fusion_rank ?? row.fusion_rank),
            selection: detail.stage === "pool" ? row.selection : undefined,
            score:
              (scoreMode ? row.fusion_score : row.recall_fusion_score) ??
              row.fusion_score ??
              row.score,
            sort_score:
              (scoreMode ? row.fusion_score : row.recall_fusion_score) ??
              row.fusion_score ??
              row.score ??
              0,
          }
        : row,
    );
  const list = useDetailList(
    visibleRows.map((row) => ({
      ...row,
      sort_score: row.sort_score ?? row.rerank_score ?? row.score ?? 0,
    })),
    early || detail.stage === "eligible"
      ? dims.filter((dim) => dim.key !== "result")
      : dims,
    detail.dim,
    detail.value,
    (row) => relationHaystack(row, firstValue(row)),
    (row) => ({ chunkId: row.chunk_id, relationId: row.relation_id }),
  );
  return (
    <>
      <DetailFilters
        sourceFilter={
          (detail.stage || scoreMode) && (
            <div
              className="grt-source-filter"
              role="group"
              aria-label="召回来源"
            >
              {[
                ["all", "全部"],
                ["entity", "只有实体"],
                ["global", "只有全局"],
                ["both", "两路都有"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="secondary-button button-sm"
                  aria-pressed={source === value}
                  onClick={() => {
                    setSource(value);
                    list.setPage(1);
                  }}
                >
                  {label} {rows.filter((row) => sourceMatch(row, value)).length}
                </button>
              ))}
            </div>
          )
        }
        list={list}
        more={more}
        placeholder="搜实体、关系描述或原文"
      />
      <RelationTable
        early={early || detail.stage === "eligible"}
        poolStage={detail.stage === "pool"}
        startIndex={(list.page - 1) * PAGE_SIZE}
        trace={trace}
        rows={list.rows}
        first={first}
        firstValue={firstValue}
        chunks={chunks}
        extra={extra}
        scoreHint={scoreHint}
        scoreMode={early ? "fusion" : scoreMode}
        query={list.query}
        onEntity={onEntity}
      />
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}

function ChunksDetail({
  rows,
  relations,
}: {
  rows: GraphRetrievalTable[];
  relations: Map<string, GraphRetrievalRelation>;
}) {
  const [result, setResult] = useState("all");
  const items = useMemo(
    () =>
      rows
        .filter(
          (row) =>
            result === "all" || (row.delivery_status ?? "unknown") === result,
        )
        .map((row) => ({ ...row, kept: row.kept !== false })),
    [rows, result],
  );
  const list = useDetailList(
    items,
    [],
    undefined,
    undefined,
    (row) => chunkHaystack(row, relations),
    (row) => ({ chunkId: row.chunk_id, text: row.text }),
  );
  return (
    <>
      <p className="grt-hint">
        共 {rows.length} 片 · 已交给模型{" "}
        {rows.filter((row) => row.delivery_status === "returned").length} 片 ·
        已过滤 {rows.filter((row) => row.delivery_status === "filtered").length}{" "}
        片 · 未记录 {rows.filter((row) => !row.delivery_status).length} 片
      </p>
      <select
        aria-label="分片交付结果"
        value={result}
        onChange={(event) => setResult(event.target.value)}
      >
        <option value="all">全部</option>
        <option value="returned">已交给模型</option>
        <option value="filtered">已过滤</option>
        <option value="unknown">未记录</option>
      </select>
      <DetailFilters list={list} placeholder="搜标题或分片正文" />
      <ChunkTable rows={list.rows} relations={relations} query={list.query} />
      <TracePager page={list.page} total={list.total} onPage={list.setPage} />
    </>
  );
}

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

type RelationRow = GraphRetrievalRelation &
  Partial<{
    entity_name: string | null;
    keyword: string;
    also_entity: boolean;
  }>;

function RelationTable({
  early = false,
  poolStage = false,
  trace,
  startIndex = 0,
  rows,
  first,
  firstValue,
  chunks,
  extra,
  scoreHint,
  scoreMode,
  query,
  onEntity,
}: {
  early?: boolean;
  poolStage?: boolean;
  trace?: GraphTrace;
  startIndex?: number;
  rows: RelationRow[];
  first: string;
  firstValue: (row: RelationRow) => string;
  chunks: Map<string, ChunkInfo>;
  extra?: (row: RelationRow) => string | undefined;
  // 这一列的分数是哪两个东西算出来的（问题 × 关系 / 关键词 × 关系），说清楚免得看不懂。
  scoreHint?: string;
  scoreMode?: "fusion" | "rerank";
  query?: string;
  onEntity?: (entityId: string, documentId: string) => void;
}) {
  if (rows.length === 0)
    return (
      <p className="grt-empty">
        {query ? `没有匹配「${query}」的关系` : "没有找到关系"}
      </p>
    );
  return (
    <>
      {scoreHint && <p className="grt-hint">{scoreHint}</p>}
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table grt-table"
      >
        <thead>
          <tr>
            <th>序号</th>
            <th>{first}</th>
            <th>关系</th>
            <th>
              {scoreMode
                ? scoreMode === "fusion"
                  ? "融合分数"
                  : "重排分数"
                : rows.some((row) => row.fusion_rank !== undefined)
                  ? "检索与重排名次"
                  : "关系相似度"}
            </th>
            <th>出处</th>
            {!early && <th>结果</th>}
            {early && poolStage && <th>选择依据</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={`${row.relation_id}-${index}`}
              className={row.kept ? "" : "is-dropped"}
            >
              <td className="num">{startIndex + index + 1}</td>
              <td>
                <SearchText text={firstValue(row)} query={query ?? ""} />
              </td>
              <td>
                <RelationText
                  relation={row}
                  onEntity={onEntity}
                  query={query}
                />
              </td>
              <td className="num">
                {scoreMode === "fusion" ? (
                  <>
                    {row.fusion_score?.toFixed(6) ?? "—"}
                    <small className="grt-score-ranks">
                      向量排名 {row.vector_rank ?? "—"}
                    </small>
                    <small className="grt-score-ranks">
                      关键词排名 {row.keyword_rank ?? "—"}
                    </small>
                  </>
                ) : scoreMode === "rerank" ? (
                  <>
                    {row.rerank_score?.toFixed(4) ?? "—"}
                    <small className="grt-score-ranks">
                      融合排名 {row.fusion_rank ?? "—"}
                    </small>
                  </>
                ) : row.fusion_rank !== undefined ? (
                  <>
                    <div className="grt-score-vector">
                      向量 {row.vector_rank ?? "—"} / {score(row.vector_score)}
                    </div>
                    <div className="grt-score-keyword">
                      关键词 {row.keyword_rank ?? "—"} /{" "}
                      {score(row.keyword_score)}
                    </div>
                    <div className="grt-score-fusion">
                      融合 {row.fusion_rank} /{" "}
                      {row.fusion_score?.toFixed(6) ?? "—"}{" "}
                      {row.selection ? (
                        <span
                          className="grt-category is-hue"
                          style={
                            {
                              "--tag-h": row.selection.includes("保底")
                                ? 145
                                : 275,
                            } as CSSProperties
                          }
                        >
                          {row.selection}
                        </span>
                      ) : null}
                    </div>
                    <div className="grt-score-rerank">
                      重排 {row.rerank_rank ?? "—"} / {score(row.rerank_score)}
                    </div>
                  </>
                ) : (
                  score(row.score)
                )}
              </td>
              <td>
                <Origin relation={row} query={query} />
                <OriginalButton
                  relation={row}
                  chunk={chunks.get(row.chunk_id)}
                />
              </td>
              {!early && (
                <td>
                  <Result
                    kept={row.kept}
                    reason={row.reason}
                    extra={extra?.(row)}
                    row={row}
                    trace={trace}
                    query={query}
                  />
                </td>
              )}
              {early && poolStage && <td>{row.selection ?? "未记录"}</td>}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

function ChunkTable({
  rows,
  relations,
  query,
}: {
  rows: GraphRetrievalTable[];
  relations: Map<string, GraphRetrievalRelation>;
  query?: string;
}) {
  return (
    <div className="diag-table-wrap">
      {rows.length === 0 ? (
        <p className="grt-empty">
          {query ? `没有匹配「${query}」的分片` : "没有分片"}
        </p>
      ) : (
        <Table className="diag-table grt-table">
          <thead>
            <tr>
              <th>名次</th>
              <th>分片</th>
              <th>来自哪些关系</th>
              <th title="关联关系排名的倒数，取最高值；不是原文相关度评分">
                关系优先级
              </th>
              <th>结果</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const piece = chunkNumber(row.chunk_id);
              const pieceNode = piece ? (
                <small className="grt-secondary">第 {piece} 片</small>
              ) : null;
              const titleNode = (
                <span className="diag-title">
                  {row.title ? (
                    <SearchText text={row.title} query={query ?? ""} />
                  ) : (
                    <SearchText text={row.chunk_id} query={query ?? ""} />
                  )}
                </span>
              );
              const originalButton =
                row.kept === false || !row.text ? null : (
                  <InfoPopover
                    title={row.title}
                    content={() => {
                      const linked = row.relation_ids
                        .map((id) => relations.get(id))
                        .filter(
                          (item): item is GraphRetrievalRelation => !!item,
                        );
                      return (
                        <ChunkOriginalText
                          text={row.text ?? ""}
                          groups={[
                            {
                              kind: "evidence",
                              texts: linked.flatMap((item) =>
                                (item.evidence ?? "").split("||"),
                              ),
                            },
                            {
                              kind: "entity",
                              texts: linked.flatMap((item) => [
                                item.source,
                                item.target,
                              ]),
                            },
                          ]}
                        />
                      );
                    }}
                  >
                    <button type="button" className="link-button button-sm">
                      原文
                    </button>
                  </InfoPopover>
                );
              return (
                <tr
                  key={row.chunk_id}
                  className={row.kept === false ? "is-dropped" : ""}
                >
                  <td className="num">{row.kept === false ? "—" : row.rank}</td>
                  <td>
                    <EvalEvidenceAnnotation
                      chunkId={row.chunk_id}
                      text={row.text}
                    />
                    {/* 分片文字和「原文」按钮并排：按钮跟在内容末尾，不单独占一行。 */}
                    <span className="grt-chunk-body">
                      {row.heading ? (
                        <>
                          <span className="grt-chunk-line">
                            {pieceNode}
                            {titleNode}
                          </span>
                          <span className="grt-chunk-line">
                            <small>
                              <SearchText
                                text={row.heading}
                                query={query ?? ""}
                              />
                            </small>
                            {originalButton}
                          </span>
                        </>
                      ) : (
                        <span className="grt-chunk-line">
                          {pieceNode}
                          {titleNode}
                          {originalButton}
                        </span>
                      )}
                    </span>
                    {row.kept === false ? (
                      <span className="grt-dropped">
                        ✕ <SearchText text={row.reason} query={query ?? ""} />
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <ul className="grt-linked">
                      {row.relation_ids.map((id) => {
                        const relation = relations.get(id);
                        return (
                          <li key={id}>
                            {relation ? (
                              <span className="grt-rel-line">
                                <SearchText
                                  text={relation.source}
                                  query={query ?? ""}
                                />
                                <span className="grt-arrow">→</span>
                                <small
                                  className="grt-category is-hue"
                                  style={categoryStyle(relation.category)}
                                >
                                  <SearchText
                                    text={relation.category}
                                    query={query ?? ""}
                                  />
                                </small>
                                <span className="grt-arrow">→</span>
                                <SearchText
                                  text={relation.target}
                                  query={query ?? ""}
                                />
                                {relation.origins?.length ? (
                                  <small className="grt-secondary">
                                    来源：
                                    <SearchText
                                      text={relation.origins
                                        .map((origin) =>
                                          origin === "global"
                                            ? "全局关系"
                                            : origin ===
                                                relation.source_entity_id
                                              ? (relation.source_entity ??
                                                relation.source)
                                              : origin ===
                                                  relation.target_entity_id
                                                ? (relation.target_entity ??
                                                  relation.target)
                                                : "实体一跳",
                                        )
                                        .join("、")}
                                      query={query ?? ""}
                                    />
                                  </small>
                                ) : null}
                              </span>
                            ) : (
                              id
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                  <td className="num">{score(row.score)}</td>
                  <td>
                    <Tag
                      tone={
                        row.delivery_status === "returned"
                          ? "success"
                          : "neutral"
                      }
                    >
                      {row.delivery_status === "returned"
                        ? "已交给模型"
                        : row.delivery_status === "filtered"
                          ? "已过滤"
                          : "未记录"}
                    </Tag>
                    {row.delivery_reason && (
                      <small className="grt-secondary">
                        {row.delivery_reason}
                      </small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
