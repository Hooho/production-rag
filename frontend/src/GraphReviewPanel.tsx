import Table from "./components/Table/Table";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  addGraphReviewManual,
  continueGraphReview,
  decideGraphReview,
  getGraphReview,
  stopGraphReview,
  searchGraphReviewEntities,
  retryFailedGraphReview,
  retryGraphReview,
  rewriteGraphReview,
  type GraphReviewChoice,
  type GraphReviewEntity,
  type GraphReviewReport,
} from "./dao/graphReviews";
import {
  getCheckSummary,
  type CheckReport,
  type CheckStepName,
  type CheckSummary,
} from "./dao/graphChecks";
import { DetailDialog } from "./components/DetailDialog/DetailDialog";
import { ConfirmPopover } from "./components/ConfirmPopover/ConfirmPopover";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "./components/LoadingSkeleton/LoadingSkeleton";
import { InfoPopover } from "./components/InfoPopover/InfoPopover";
import { Tag } from "./components/Tag/Tag";
import { errorText, useToast } from "./components/Toast/Toast";
import type { Tone } from "./utils/tags";
import { diffPlan, type PlanDiff } from "./graphReviewDiff";
import { CHECK_INFO, GraphCheckStep, unwrittenOf } from "./GraphCheckStep";
import { HighlightedText } from "./components/HighlightedText/HighlightedText";
import {
  GraphCheckSteps,
  type CheckStep,
} from "./pages/Knowledge/components/GraphCheckSteps/GraphCheckSteps";
import { VerticalSteps } from "./pages/Knowledge/components/VerticalSteps/VerticalSteps";
import "./GraphReview.css";

const PAGE_SIZE = 10;

const statuses: Record<string, string> = {
  prepared: "已生成方案，待写入",
  running: "处理中",
  completed: "完成",
  pending: "待开始",
  failed: "失败",
  skipped: "未执行",
};

type Candidate = NonNullable<GraphReviewReport["scan"]>["candidates"][number];
type Entity = GraphReviewEntity;
type Judgment = GraphReviewReport["judgments"][number];
type Group = NonNullable<Judgment["decision"]>["groups"][number];
type Verdict = "merge" | "separate" | "failed" | "running";
type Decision = "approved" | "rejected" | undefined;
type Filter =
  | "merge"
  | "running"
  | "pending"
  | "approved"
  | "rejected"
  | "separate"
  | "failed"
  | "all";

const verdicts: Record<Verdict, { label: string; tone: Tone }> = {
  merge: { label: "建议合并", tone: "info" },
  separate: { label: "建议不合并", tone: "neutral" },
  failed: { label: "判断失败", tone: "danger" },
  running: { label: "判断中", tone: "warning" },
};

function verdictOf(judgment: Judgment | undefined): Verdict {
  if (
    !judgment ||
    judgment.status === "running" ||
    judgment.status === "pending"
  )
    return "running";
  if (judgment.status === "failed" || judgment.error) return "failed";
  return judgment.decision?.groups.length ? "merge" : "separate";
}

// 每条建议的人工决定（只看 decisions；旧流程的 approved_ids 不再沿用，重新检查后按新规则决定）。
export function decisionsOf(report: GraphReviewReport) {
  const result: Record<string, Decision> = {};
  for (const [id, item] of Object.entries(report.decisions ?? {}))
    result[id] = item.decision;
  return result;
}

// 待处理的建议条数（模型建议合并、还没批准也没否决的）。
export function pendingCount(report: GraphReviewReport) {
  const decisions = report.decisions ?? {};
  return (report.judgments ?? []).reduce(
    (sum, item) =>
      sum +
      (item.status === "completed"
        ? (item.decision?.groups ?? []).filter(
            (_, index) => !decisions[`${item.candidate_id}:${index}`],
          ).length
        : 0),
    0,
  );
}

// 和后端 review.proposals 同一规则：模型给的建议「组号:序号」，人工添加的「m1:0」。
export function proposalsOf(report: GraphReviewReport) {
  const result = new Map<string, Group>();
  for (const judgment of report.judgments)
    if (judgment.status === "completed")
      judgment.decision?.groups.forEach((group, index) =>
        result.set(`${judgment.candidate_id}:${index}`, group),
      );
  for (const item of report.manual ?? []) result.set(`${item.id}:0`, item);
  return result;
}

// 报告里能看到的全部实体卡片：候选组里的，加上人工合并时搜出来加入的。
function entityMap(report: GraphReviewReport) {
  const result = new Map<string, Entity>();
  for (const candidate of report.scan?.candidates ?? [])
    for (const item of candidate.entities) result.set(item.id, item);
  for (const [id, item] of Object.entries(report.manual_entities ?? {}))
    if (!result.has(id)) result.set(id, item);
  return result;
}

// 和后端 review.components 同一规则：共享实体的已批准建议连成一个合并结果；key 取组内字典序最小的建议编号。
export function mergeComponents(report: GraphReviewReport, approved: string[]) {
  const chosen = new Map<string, Group>();
  for (const [id, group] of proposalsOf(report))
    if (approved.includes(id)) chosen.set(id, group);
  const parents = new Map<string, string>();
  const root = (key: string): string => {
    if (!parents.has(key)) parents.set(key, key);
    let value = key;
    while (parents.get(value) !== value) value = parents.get(value)!;
    return value;
  };
  for (const group of chosen.values())
    for (const key of group.ids.slice(1))
      parents.set(root(key), root(group.ids[0]));
  const buckets = new Map<string, string[]>();
  for (const [id, group] of chosen) {
    const key = root(group.ids[0]);
    buckets.set(key, [...(buckets.get(key) ?? []), id]);
  }
  return [...buckets.values()]
    .map((ids) => {
      ids.sort();
      const options: GraphReviewChoice[] = [];
      for (const id of ids) {
        const { name, type } = chosen.get(id)!;
        if (!options.some((item) => item.name === name && item.type === type))
          options.push({ name, type });
      }
      return {
        key: ids[0],
        proposalIds: ids,
        entityIds: [...new Set(ids.flatMap((id) => chosen.get(id)!.ids))],
        options,
      };
    })
    .sort((a, b) => (a.key < b.key ? -1 : 1));
}

// 正在执行的是哪个操作：只给被点的那个按钮显示加载图标（AGENTS.md「前端交互约束 · 加载状态」）。
function decideKey(ids: string[], decision: Decision | null | undefined) {
  return `decide:${ids.join(",")}:${decision ?? "undo"}`;
}
const loadingClass = (on: boolean) => (on ? " is-loading" : "");

function entityLabel(entity: Entity | undefined, fallback: string) {
  return entity ? entity.names.join(" / ") : fallback;
}

// 原文里高亮这个实体的名字；others 是同组其他实体的名字（浅色），方便对比是不是同一个。
function EvidenceList({
  entity,
  others = [],
}: {
  entity: Entity;
  others?: string[];
}) {
  return (
    <div className="gr-evidence">
      {entity.evidence.map((item, index) => (
        <section key={`${item.chunk_id}-${index}`}>
          <Tag mono size="sm" title={item.chunk_id}>
            分片 {item.chunk_id.split(":").at(-1)}
          </Tag>
          <HighlightedText
            text={item.text}
            groups={[
              { kind: "entity", texts: entity.names },
              { kind: "entity-weak", texts: others },
            ]}
          />
        </section>
      ))}
    </div>
  );
}

// 一个实体的卡片：名字、类型、描述、原文。各步骤和人工合并的浮窗共用。
// 有 onEvidence 时「原文」打开浮窗；没有时（已经在浮窗里）用跟随按钮的气泡显示。
function EntityItem({
  entity,
  code,
  onEvidence,
  actions,
  note,
  muted = false,
}: {
  entity: Entity;
  code?: string;
  onEvidence?: (entity: Entity) => void;
  actions?: ReactNode;
  note?: ReactNode;
  // 置灰：例如搜索结果里已经在组内、不能再加的实体。
  muted?: boolean;
}) {
  const label = `原文 ${entity.evidence.length}`;
  return (
    <li className={muted ? "is-muted" : undefined}>
      <div className="gr-entity-name">
        {code && (
          <span
            className="gr-code"
            title="发给模型时的编号，模型的理由里会用它指代这个实体"
          >
            {code}
          </span>
        )}
        <strong>{entity.names.join(" / ")}</strong>
        {entity.types.map((type) => (
          <Tag key={type} size="sm" hue>
            {type}
          </Tag>
        ))}
        {/* 右侧工具区：「原文」和卡片操作放在一起靠右，气泡打开时也不会挤乱布局。 */}
        {(entity.evidence.length > 0 || actions) && (
          <span className="gr-entity-tools">
            {entity.evidence.length > 0 &&
              (onEvidence ? (
                <button
                  type="button"
                  className="link-button button-sm gr-source"
                  onClick={() => onEvidence(entity)}
                >
                  {label}
                </button>
              ) : (
                // 浮窗里不能再开浮窗（最多两层），原文用跟随按钮的气泡显示。
                <InfoPopover
                  title={`原文依据 · ${entity.names.join(" / ")}`}
                  content={() => <EvidenceList entity={entity} />}
                >
                  <button
                    type="button"
                    className="link-button button-sm gr-source"
                  >
                    {label}
                  </button>
                </InfoPopover>
              ))}
            {actions}
          </span>
        )}
      </div>
      {note}
      {entity.descriptions.length > 0 && (
        <p className="gr-desc" title={entity.descriptions.join("；")}>
          {entity.descriptions.join("；")}
        </p>
      )}
    </li>
  );
}

// 五步，每步一个页签，只显示这一步的内容。
export type ReviewStep = 1 | 2 | 3 | 4 | 5;

// 打开时停在哪一步：判断中 → 2；还有待处理 → 3；有批准、还没写入 → 4；写入中或都处理完 → 5。
export function defaultStep(report: GraphReviewReport): ReviewStep {
  if (!report.scan || report.status === "scanned") return 1;
  if (["queued", "running"].includes(report.status)) return 2;
  if (report.status === "rewriting") return 5;
  if (pendingCount(report) > 0) return 3;
  const approved = Object.values(report.decisions ?? {}).filter(
    (item) => item.decision === "approved",
  ).length;
  if (approved > 0 || report.applied) return report.applied ? 5 : 4;
  return 2;
}

type Row = {
  candidate: Candidate;
  judgment: Judgment | undefined;
  verdict: Verdict;
  ids: string[];
};

// 二次检查的过程和结果，分五个页签：
//   1 找出候选（系统）  2 模型判断（大模型）  3 逐条决定（人工）  4 确认（人工）  5 写入图谱（系统）
// onDecide 有值时第 3 步可以操作；第 2 步的按钮、第 4 步的确认内容由外面传进来（它们要调接口）。
export function GraphReviewDetails({
  report,
  step,
  onStep,
  onDecide,
  busy = false,
  loading = null,
  judgeActions,
  confirmPanel,
  progress,
  onStartJudge,
}: {
  report: GraphReviewReport;
  step: ReviewStep;
  onStep: (step: ReviewStep) => void;
  onDecide?: (ids: string[], decision: Decision | null) => Promise<unknown>;
  busy?: boolean;
  loading?: string | null;
  judgeActions?: ReactNode;
  confirmPanel?: ReactNode;
  // 第 2 步：判断中、停止后的进度条（外面传进来，带停止 / 继续按钮）。
  progress?: ReactNode;
  // 找完可疑项、还没判断时，第 2 步的「开始 AI 判断」。不传就不能开始（没有权限或只读）。
  onStartJudge?: () => void;
}) {
  const editable = Boolean(onDecide);
  const scan = report.scan!;
  const applied = new Set(report.applied?.approved_ids ?? []);
  const records = report.applied?.records ?? report.execution?.records ?? [];
  const [dialog, setDialog] = useState<{
    title: string;
    body: ReactNode;
  } | null>(null);
  const firstFilter: Record<ReviewStep, Filter> = {
    1: "all",
    2: "merge",
    3: "pending",
    4: "all",
    5: "all",
  };
  const [filter, setFilter] = useState<Filter>(firstFilter[step]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const root = useRef<HTMLDivElement>(null);

  const decisions = decisionsOf(report);
  const judgments = useMemo(
    () => new Map(report.judgments.map((item) => [item.candidate_id, item])),
    [report.judgments],
  );
  const entities = useMemo(() => entityMap(report), [report]);
  const rows: Row[] = scan.candidates.map((candidate) => {
    const judgment = judgments.get(candidate.id);
    const ids = (judgment?.decision?.groups ?? []).map(
      (_, index) => `${candidate.id}:${index}`,
    );
    return { candidate, judgment, verdict: verdictOf(judgment), ids };
  });
  const decidable = rows.filter((row) => row.ids.length > 0);

  // 每一步的列表范围和筛选项。
  const scope: Record<ReviewStep, Row[]> = {
    1: rows,
    2: rows,
    3: decidable,
    4: [],
    5: [],
  };
  const stepFilters: Record<ReviewStep, [Filter, string][]> = {
    1: [["all", "全部"]],
    2: [
      ["merge", "建议合并"],
      ["separate", "建议不合并"],
      ["failed", "判断失败"],
      ["running", "等待判断"],
      ["all", "全部"],
    ],
    3: [
      ["pending", "待处理"],
      ["approved", "已批准"],
      ["rejected", "已否决"],
      ["all", "全部"],
    ],
    4: [],
    5: [],
  };
  const match = (row: Row, key: Filter) =>
    key === "all"
      ? true
      : key === "pending"
        ? row.ids.some((id) => !decisions[id])
        : key === "approved" || key === "rejected"
          ? row.ids.some((id) => decisions[id] === key)
          : row.verdict === key;
  const keyword = query.trim().toLowerCase();
  const filtered = scope[step].filter(
    (row) =>
      match(row, filter) &&
      (!keyword ||
        row.candidate.id === keyword ||
        row.candidate.entities.some((item) =>
          item.names.some((name) => name.toLowerCase().includes(keyword)),
        )),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );

  useEffect(() => setPage(1), [filter, query, step]);
  useEffect(() => {
    setFilter(firstFilter[step]);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  function goto(next: number) {
    setPage(next);
    root.current?.scrollIntoView({ block: "start" });
  }

  async function decide(ids: string[], decision: Decision | null) {
    if (!onDecide || ids.length === 0) return;
    await onDecide(ids, decision);
  }

  function openEvidence(entity: Entity, group: Entity[] = []) {
    const others = group
      .filter((item) => item.id !== entity.id)
      .flatMap((item) => item.names);
    setDialog({
      title: `原文依据 · ${entity.names.join(" / ")}`,
      body: <EvidenceList entity={entity} others={others} />,
    });
  }

  function similarityLabel(candidate: Candidate) {
    const low = candidate.similarity?.toFixed(2);
    const high = candidate.similarity_max?.toFixed(2);
    return high && high !== low ? `${low}–${high}` : low;
  }

  function openSimilarity(candidate: Candidate) {
    const method = scan.method;
    const names = candidate.entities.map(
      (entity, index) => `e${index + 1} ${entityLabel(entity, "")}`,
    );
    setDialog({
      title: `语义相似 ${similarityLabel(candidate)}`,
      body: (
        <div className="gr-similarity">
          <p>
            {method?.metric ?? "余弦相似度"}，向量模型{" "}
            <strong>{method?.embedding?.model ?? "—"}</strong>
            {method?.embedding && !method.embedding.semantic && (
              <Tag size="sm" tone="warning">
                字面相似，不是语义
              </Tag>
            )}
            。组里任意两个都 ≥ {method?.min_similarity ?? "门槛"}{" "}
            才放在一起；名字相同的记 1。
          </p>
          {candidate.pairs && (
            <Table className="gr-pairs">
              <tbody>
                {[...candidate.pairs]
                  .sort((x, y) => y[2] - x[2])
                  .map(([i, j, score]) => (
                    <tr key={`${i}-${j}`}>
                      <td>{names[i]}</td>
                      <td>↔</td>
                      <td>{names[j]}</td>
                      <td>{score.toFixed(2)}</td>
                    </tr>
                  ))}
              </tbody>
            </Table>
          )}
          <p className="gr-small">
            实际拿去算向量的文字（格式：
            {method?.text_format ?? "名字（类型）：描述"}）：
          </p>
          {candidate.entities.map((entity, index) => (
            <section key={entity.id}>
              <strong>{names[index]}</strong>
              <pre className="graph-prompt">
                {candidate.texts?.[index] ?? "—"}
              </pre>
            </section>
          ))}
        </div>
      ),
    });
  }

  function openText(title: string, text: string) {
    setDialog({ title, body: <pre className="graph-prompt">{text}</pre> });
  }

  // 第 3 步只处理模型的建议；人工添加的合并在第 4 步加，不回到第 3 步，但算进第 4 步的合并结果。
  const allProposals = rows.flatMap((row) => row.ids);
  const manualApproved = (report.manual ?? [])
    .map((item) => `${item.id}:0`)
    .filter((id) => decisions[id] === "approved");
  const approvedIds = allProposals.filter((id) => decisions[id] === "approved");
  const rejectedCount = allProposals.filter(
    (id) => decisions[id] === "rejected",
  ).length;
  const pending = allProposals.length - approvedIds.length - rejectedCount;
  const judged = report.judgments.filter(
    (item) => item.status !== "running",
  ).length;
  const failed = report.judgments.filter(
    (item) => item.status === "failed",
  ).length;
  const plan = mergeComponents(
    report,
    [...approvedIds, ...manualApproved].sort(),
  );
  const judging = ["queued", "running"].includes(report.status);
  // 找完可疑项、还没让模型判断（等人确认）。
  const scannedOnly = report.status === "scanned";
  const toJudge = scan.candidate_count - judged;
  const method = scan.method;

  const steps: {
    step: ReviewStep;
    label: string;
    by: string;
    value: string;
    state: "done" | "active" | "todo" | "failed";
  }[] = [
    {
      step: 1,
      label: "找出可疑项",
      by: "系统",
      value: `${scan.candidate_count} 组`,
      state: scan.status === "failed" ? "failed" : "done",
    },
    {
      step: 2,
      label: "AI 判断",
      by: "大模型",
      value: scannedOnly
        ? `待开始 · 约 ${toJudge} 次调用`
        : report.status === "stopped"
          ? `已停止 ${judged}/${scan.candidate_count}`
          : `${judged}/${scan.candidate_count}${failed ? ` · 失败 ${failed}` : ""}`,
      state:
        judging || scannedOnly || report.status === "stopped"
          ? "active"
          : failed
            ? "failed"
            : "done",
    },
    {
      step: 3,
      label: "逐条决定",
      by: "人工",
      value: `待处理 ${pending} · 批准 ${approvedIds.length} · 否决 ${rejectedCount}`,
      state:
        allProposals.length === 0 || pending === 0
          ? judging || scannedOnly
            ? "todo"
            : "done"
          : "active",
    },
    {
      step: 4,
      label: "确认",
      by: "人工",
      value: `${plan.length} 个合并结果`,
      state:
        report.status === "rewriting"
          ? "done"
          : plan.length > 0 || report.applied
            ? "active"
            : "todo",
    },
    {
      step: 5,
      label: "写入图谱",
      by: "系统",
      value:
        report.status === "rewriting"
          ? "正在写入"
          : report.applied
            ? `已写入 ${report.applied.groups.length} 个合并`
            : "未写入（可选）",
      state:
        report.status === "rewriting"
          ? "active"
          : report.applied
            ? "done"
            : "todo",
    },
  ];

  function renderCard(row: Row) {
    const { candidate, judgment, verdict, ids } = row;
    const showModel = step >= 2;
    const showDecide = step === 3 && ids.length > 0;
    return (
      <article
        className={`gr-card ${showModel ? `is-${verdict}` : ""}`}
        key={candidate.id}
      >
        <header className="gr-card-head">
          <span className="gr-card-id">#{candidate.id}</span>
          {candidate.kind === "similar" ? (
            <button
              type="button"
              className="gr-kind"
              title="看相似度是拿什么算的"
              onClick={() => openSimilarity(candidate)}
            >
              语义相似 {similarityLabel(candidate)} ▸
            </button>
          ) : candidate.kind === "same_name" ? (
            <span className="gr-kind is-static">名字相同</span>
          ) : (
            <span className="gr-card-reason">{candidate.reason}</span>
          )}
          <span className="gr-grow" />
          {showModel && (
            <Tag size="sm" dot tone={verdicts[verdict].tone}>
              {verdicts[verdict].label}
            </Tag>
          )}
        </header>

        <ul className="gr-entities">
          {/* 发给模型时用的编号（e1、e2……），模型的理由里会引用它。 */}
          {candidate.entities.map((item, index) => (
            <EntityItem
              key={item.id}
              entity={item}
              code={`e${index + 1}`}
              onEvidence={(entity) => openEvidence(entity, candidate.entities)}
            />
          ))}
        </ul>

        {showModel && (
          <div className="gr-layer">
            <span className="gr-layer-label">模型判断</span>
            {verdict === "running" && <p className="gr-small">等待模型判断…</p>}
            {judgment?.error && (
              <p className="field-error">{judgment.error}。此组不合并。</p>
            )}
            {judgment?.decision?.groups.map((group, index) => {
              const corrections = group.ids
                .map((key) => entities.get(key))
                .filter(
                  (item): item is Entity =>
                    !!item && !item.types.includes(group.type),
                );
              return (
                <div className="gr-proposal" key={index}>
                  <span className="gr-proposal-line">
                    {group.ids
                      .map((key) => entityLabel(entities.get(key), key))
                      .join(" + ")}
                    <span className="gr-arrow">→</span>
                    <strong>{group.name}</strong>
                    <Tag size="sm" hue>
                      {group.type}
                    </Tag>
                  </span>
                  {corrections.length > 0 && (
                    <span className="gr-small">
                      类型纠正：
                      {corrections
                        .map(
                          (item) =>
                            `${item.names[0]} ${item.types.join("、")} → ${group.type}`,
                        )
                        .join("；")}
                    </span>
                  )}
                  <span className="gr-reason">理由：{group.reason}</span>
                </div>
              );
            })}
            {!!judgment?.decision?.ignored?.length && (
              <p className="gr-small">
                模型把{" "}
                {judgment.decision.ignored
                  .map((key) => entityLabel(entities.get(key), key))
                  .join("、")}{" "}
                单独列出，视为不合并。
              </p>
            )}
            {judgment?.decision?.separate_reason && (
              <p className="gr-reason">
                {verdict === "separate"
                  ? "不合并的原因："
                  : "其余不合并的原因："}
                {judgment.decision.separate_reason}
              </p>
            )}
            {step === 2 && judgment && verdict !== "running" && (
              <div className="gr-card-foot">
                <span>
                  {judgment.duration_ms ?? "—"} 毫秒 · Token{" "}
                  {judgment.input_tokens ?? "—"} /{" "}
                  {judgment.output_tokens ?? "—"}
                </span>
                {judgment.prompt && (
                  <button
                    type="button"
                    className="link-button button-sm"
                    onClick={() =>
                      openText(
                        `#${candidate.id} 完整提示词`,
                        judgment
                          .prompt!.map(
                            (item) => `【${item.role}】\n${item.content}`,
                          )
                          .join("\n\n"),
                      )
                    }
                  >
                    提示词
                  </button>
                )}
                {judgment.raw_output != null && (
                  <button
                    type="button"
                    className="link-button button-sm"
                    onClick={() =>
                      openText(
                        `#${candidate.id} 模型原始输出`,
                        judgment.raw_output!,
                      )
                    }
                  >
                    原始输出
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showDecide && (
          <div className="gr-layer gr-decide">
            <span className="gr-layer-label">人工 · 决定</span>
            {ids.map((id, index) => {
              const state = decisions[id];
              const group = judgment!.decision!.groups[index];
              return (
                <div
                  className={`gr-decision is-${state ?? "pending"}`}
                  key={id}
                >
                  <span className="gr-grow">
                    {ids.length > 1 && `${group.name}：`}
                    {state === "approved" ? (
                      <Tag size="sm" tone="success">
                        {applied.has(id)
                          ? "已批准 · 已写入图谱"
                          : "已批准 · 待写入"}
                      </Tag>
                    ) : state === "rejected" ? (
                      <Tag size="sm" tone="neutral">
                        {applied.has(id) ? "已否决 · 写入后撤掉" : "已否决"}
                      </Tag>
                    ) : (
                      <Tag size="sm" tone="warning">
                        待处理
                      </Tag>
                    )}
                  </span>
                  {editable &&
                    (state ? (
                      <button
                        type="button"
                        className={`link-button button-sm${loadingClass(loading === decideKey([id], null))}`}
                        disabled={busy}
                        onClick={() => void decide([id], null)}
                      >
                        撤销
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`secondary-button button-sm${loadingClass(loading === decideKey([id], "rejected"))}`}
                          disabled={busy}
                          onClick={() => void decide([id], "rejected")}
                        >
                          不合并
                        </button>
                        <button
                          type="button"
                          className={`primary-button button-sm${loadingClass(loading === decideKey([id], "approved"))}`}
                          disabled={busy}
                          onClick={() => void decide([id], "approved")}
                        >
                          合并
                        </button>
                      </>
                    ))}
                </div>
              );
            })}
          </div>
        )}
      </article>
    );
  }

  function renderList() {
    const options = stepFilters[step];
    return (
      <>
        <div className="gr-toolbar">
          <div className="gr-filters" role="group" aria-label="筛选">
            {options
              .filter(
                ([key]) =>
                  key === "all" ||
                  key === firstFilter[step] ||
                  scope[step].some((row) => match(row, key)),
              )
              .map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {label}{" "}
                  <span>
                    {scope[step].filter((row) => match(row, key)).length}
                  </span>
                </button>
              ))}
          </div>
          <input
            type="search"
            className="gr-search input-sm"
            placeholder="搜实体名或组号"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="gr-list">
          {visible.length === 0 && (
            <p className="graph-note">
              {step === 3 && filter === "pending"
                ? judging
                  ? "模型还在判断，判断出建议合并的组会出现在这里。"
                  : "没有待处理的建议了，可以去第 4 步确认。"
                : "没有符合条件的候选。"}
            </p>
          )}
          {visible.map(renderCard)}
        </div>

        {filtered.length > PAGE_SIZE && (
          <nav className="gr-pager" aria-label="分页">
            <span>
              第 {(current - 1) * PAGE_SIZE + 1}–
              {Math.min(current * PAGE_SIZE, filtered.length)} 组，共{" "}
              {filtered.length} 组
            </span>
            <span className="gr-pager-controls">
              <button
                type="button"
                className="secondary-button button-sm"
                disabled={current === 1}
                onClick={() => goto(current - 1)}
              >
                上一页
              </button>
              <span>
                {current} / {pageCount}
              </span>
              <button
                type="button"
                className="secondary-button button-sm"
                disabled={current === pageCount}
                onClick={() => goto(current + 1)}
              >
                下一页
              </button>
            </span>
          </nav>
        )}
      </>
    );
  }

  return (
    <div className="gr gr-split" ref={root}>
      <VerticalSteps
        steps={steps.map((item) => ({
          key: item.step,
          title: item.label,
          text: item.value,
          hint: `${item.label}（${item.by}）：${item.value}`,
          state:
            item.state === "done"
              ? "done"
              : item.state === "active"
                ? "current"
                : item.state === "failed"
                  ? "failed"
                  : "waiting",
        }))}
        selected={step}
        onSelect={(key) => onStep(key as ReviewStep)}
      />
      <div className="gr-split-main">
        {step === 1 && (
          <div className="gr-method">
            {method ? (
              <>
                <p>
                  <strong>怎么找出候选：</strong>用向量模型{" "}
                  <strong>{method.embedding?.model ?? "—"}</strong>{" "}
                  给每个实体算向量，算的文字是「{method.text_format}」，两两算
                  {method.metric}（名字完全相同的记
                  1）。从最像的两个开始往组里合并，
                  <strong>组里任意两个都 ≥ {method.min_similarity}</strong>{" "}
                  才能放在一起，每组最多 {method.max_group_size ?? "—"}{" "}
                  个，每个实体只进一组（只看它最像的 {method.top_k}{" "}
                  个）。不会串联，也不补查组外的对。
                </p>
                {method.embedding && !method.embedding.semantic && (
                  <p className="gr-warn">
                    当前没有配置 embedding
                    模型，用的是字符二元组哈希：只看字面重合，不是语义相似。
                  </p>
                )}
                {method.error && <p className="gr-warn">{method.error}</p>}
                <p className="gr-small">
                  扫描 {scan.entity_count} 个实体 · 名字相同{" "}
                  {scan.stats?.same_name ?? 0} 组 · 语义相似{" "}
                  {scan.stats?.similar ?? 0} 组 · 耗时 {scan.duration_ms ?? "—"}{" "}
                  毫秒
                </p>
              </>
            ) : (
              <p className="gr-small">
                旧规则找出的候选 · 扫描 {scan.entity_count} 个实体。点第 2
                步的「重新检查」会按新规则重跑。
              </p>
            )}
            {scannedOnly && (
              <div className="gr-actions">
                <span className="graph-note">
                  下面列出了全部 {scan.candidate_count}{" "}
                  组可疑项，看完点确认，到下一步让 AI 判断。
                </span>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => onStep(2)}
                >
                  确认，进入下一步
                </button>
              </div>
            )}
          </div>
        )}

        {step === 2 && progress}
        {step === 2 && (
          <div className="gr-method">
            {scannedOnly ? (
              <p>
                每组调用一次模型，判断组里哪些是同一个东西、统一叫什么。共{" "}
                {scan.candidate_count} 组
                {judged > 0 ? `，其中 ${judged} 组之前判断过` : ""}，还要判断{" "}
                <strong>{toJudge}</strong> 组，约 <strong>{toJudge} 次</strong>
                模型调用。
              </p>
            ) : (
              <p>
                每组调用一次模型，判断组里哪些是同一个东西、统一叫什么。已判断{" "}
                <strong>
                  {judged}/{scan.candidate_count}
                </strong>{" "}
                组{failed ? `，失败 ${failed} 组` : ""}
                {judging ? "，正在判断…" : "。"}
              </p>
            )}
            {scannedOnly && onStartJudge && (
              <div className="gr-actions">
                <button
                  type="button"
                  className={`primary-button${loadingClass(loading === "continue")}`}
                  disabled={busy}
                  onClick={onStartJudge}
                >
                  开始 AI 判断（约 {toJudge} 次调用）
                </button>
              </div>
            )}
            {report.prompt_tag && (
              <p className="gr-small">
                用的提示词：<code>{report.prompt_tag}</code>{" "}
                {report.system_prompt && (
                  <button
                    type="button"
                    className="link-button button-sm"
                    onClick={() =>
                      openText("检查漏合并提示词", report.system_prompt!)
                    }
                  >
                    查看
                  </button>
                )}
                （在「提示词管理 · 知识图谱」里修改，改完点「重新检查」生效）
              </p>
            )}
            {judgeActions && <div className="gr-actions">{judgeActions}</div>}
          </div>
        )}

        {step === 3 && (
          <div className="gr-method">
            <p>
              只列出模型建议合并的组。每条点「合并」或「不合并」，随时可撤销。这里只记录决定，不会改图谱；全部看完去第
              4 步确认。
            </p>
          </div>
        )}

        {step <= 3 && renderList()}

        {step === 4 &&
          (confirmPanel ?? (
            <p className="graph-note">
              {plan.length
                ? `已批准的建议会合成 ${plan.length} 个合并结果。`
                : "还没有批准任何合并建议。"}
            </p>
          ))}

        {step === 5 && (
          <div className="gr-list">
            {report.status === "rewriting" && (
              <p className="gr-hint">正在按确认结果写入图谱（不调用模型）…</p>
            )}
            {report.applied ? (
              <p className="gr-small">
                上次写入：{report.applied.by} · {report.applied.at}，
                {report.applied.groups.length}{" "}
                个合并结果。之后补跑分片、重新写入时也会按这些合并。
              </p>
            ) : (
              report.status !== "rewriting" && (
                <p className="graph-note">
                  还没有按确认结果写入过。图谱照常可用，合并是可选的。
                </p>
              )
            )}
            {records
              .filter((record) => record.status !== "skipped" || report.applied)
              .map((record) => (
                <article className="gr-card" key={record.id}>
                  <header className="gr-card-head">
                    <strong className="gr-grow">
                      {record.name}
                      <Tag size="sm" hue>
                        {record.type}
                      </Tag>
                    </strong>
                    <Tag
                      size="sm"
                      dot
                      tone={
                        record.status === "completed"
                          ? "success"
                          : record.status === "failed"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {record.status === "skipped"
                        ? "跳过"
                        : (statuses[record.status] ?? record.status)}
                    </Tag>
                  </header>
                  <p>由 {record.from_names?.join("、") || "—"} 合并</p>
                  <p className="gr-small">
                    {record.mention_count ?? 0} 条名字出处 ·{" "}
                    {record.relation_count ?? 0} 条关系重新归属 ·{" "}
                    {record.type_corrections ?? 0} 处类型纠正
                  </p>
                  {record.reason && (
                    <p className="gr-reason">{record.reason}</p>
                  )}
                </article>
              ))}
          </div>
        )}
      </div>

      {dialog && (
        <DetailDialog open title={dialog.title} onClose={() => setDialog(null)}>
          {dialog.body}
        </DetailDialog>
      )}
    </div>
  );
}

// 现在要写入的合并和上次写入的对比。没有变化（实体、名字都一样，也不用选名字）的不需要再确认；
// changes 是这次写入会改变图谱的地方：变化的结果 + 撤掉的旧结果。
function planChanges(
  report: GraphReviewReport,
  approved: string[],
  choices: Record<string, GraphReviewChoice>,
) {
  const groups = mergeComponents(report, approved);
  const { diffs, dropped } = diffPlan(
    groups.map((group) => ({
      entityIds: group.entityIds,
      naming:
        group.options.length === 1 ? group.options[0] : choices[group.key],
    })),
    report.applied?.groups ?? [],
  );
  const unchanged = groups.map(
    (group, index) =>
      diffs[index].change.kind === "same" &&
      !diffs[index].rename &&
      (group.options.length === 1 || !!choices[group.key]),
  );
  const changes = unchanged.filter((value) => !value).length + dropped.length;
  return { groups, diffs, dropped, unchanged, changes };
}

// 第 4 步「确认」的内容：已批准的建议按实际结果合起来；连在一起且名字不一致的，必须先选一个。
// 和上次已写入的对比（规则见 graphReviewDiff）：每条标出不变/新增/扩大/缩小/接成/拆出/改名，
// 只有和现在任何一条都不重叠的旧结果才单独列为「撤掉」（结果只取决于现在批准了哪些）。
function MergePlan({
  report,
  approved,
  choices,
  onChoose,
  onRemove,
  onView,
  busy = false,
  loading = null,
}: {
  report: GraphReviewReport;
  approved: string[];
  choices: Record<string, GraphReviewChoice>;
  onChoose: (key: string, choice: GraphReviewChoice) => void;
  // 打开「加入新实体」浮窗；传结果里的一个实体编号（结果的 key 加实体后可能变）。
  onView?: (entityId: string) => void;
  // 移除一个合并结果：撤销它对应的批准，建议回到第 3 步「待处理」。
  onRemove?: (proposalIds: string[]) => void;
  busy?: boolean;
  loading?: string | null;
}) {
  const entities = entityMap(report);
  const label = (ids: string[]) =>
    ids.map((id) => entities.get(id)?.names[0] ?? id).join("、");
  const { groups, diffs, dropped, unchanged, changes } = planChanges(
    report,
    approved,
    choices,
  );
  const changeTag = ({ change, rename }: PlanDiff) => {
    const tags: [string, Tone, string?][] = [];
    if (change.kind === "new") tags.push(["新增", "info"]);
    if (change.kind === "same") tags.push(["已在图谱中", "neutral"]);
    if (change.kind === "grow")
      tags.push([`扩大：+${label(change.added)}`, "info"]);
    if (change.kind === "shrink")
      tags.push([`缩小：−${label(change.removed)}（拆出）`, "warning"]);
    if (change.kind === "adjust")
      tags.push([
        `调整：+${label(change.added)}，−${label(change.removed)}（拆出）`,
        "warning",
      ]);
    if (change.kind === "join")
      tags.push([
        `合并了 ${change.sources.length} 个已有结果${change.added.length ? `，+${label(change.added)}` : ""}`,
        "info",
        change.sources.map(label).join(" ／ "),
      ]);
    if (change.kind === "split")
      tags.push([`从 ${label(change.source)} 拆出`, "warning"]);
    if (rename)
      tags.push([
        `改名：${rename.from.name}（${rename.from.type}）→ ${rename.to.name}（${rename.to.type}）`,
        "accent",
      ]);
    return tags.map(([text, tone, title]) => (
      <Tag key={text} size="sm" tone={tone} title={title}>
        {text}
      </Tag>
    ));
  };
  if (groups.length === 0 && dropped.length === 0)
    return (
      <p className="graph-note">还没有批准任何合并建议，去第 3 步决定。</p>
    );
  const kept = groups.filter((_, index) => unchanged[index]);
  const renderGroup = (group: MergeResult) => {
    const index = groups.indexOf(group);
    const choice = choices[group.key];
    return (
      <li key={group.key}>
        <span>
          {label(group.entityIds)}
          <span className="gr-arrow">→</span>
          {group.options.length === 1 ? (
            <strong>
              {group.options[0].name}（{group.options[0].type}）
            </strong>
          ) : (
            <span className="gr-choose">
              <span className="gr-warn-inline">名字不一致，请选一个：</span>
              {group.options.map((option) => (
                <label key={`${option.name}|${option.type}`}>
                  <input
                    type="radio"
                    name={`gr-choice-${group.key}`}
                    checked={
                      choice?.name === option.name &&
                      choice?.type === option.type
                    }
                    onChange={() => onChoose(group.key, option)}
                  />
                  {option.name}（{option.type}）
                </label>
              ))}
            </span>
          )}
          {changeTag(diffs[index])}
          {onView && (
            <button
              type="button"
              className="link-button gr-view"
              title="看这个结果里的实体，搜索别的实体加进来"
              onClick={() => onView(group.entityIds[0])}
            >
              加入新实体
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              className={`link-button gr-remove${loadingClass(loading === decideKey(group.proposalIds, null))}`}
              disabled={busy}
              title="撤销对应建议的批准，回到第 3 步待处理；写入后不会合并"
              onClick={() => onRemove(group.proposalIds)}
            >
              移除
            </button>
          )}
        </span>
        {group.proposalIds.length > 1 && (
          <small>
            来自 {group.proposalIds.length} 条建议：
            {group.proposalIds
              .map((id) =>
                id.startsWith("m")
                  ? `人工 ${id.split(":")[0]}`
                  : `#${id.split(":")[0]}`,
              )
              .join("、")}
          </small>
        )}
      </li>
    );
  };
  return (
    <>
      {changes === 0 ? (
        <p className="graph-note">和上次写入相比没有新改动，不需要再写入。</p>
      ) : (
        <ol className="gr-plan">
          {groups.filter((_, index) => !unchanged[index]).map(renderGroup)}
          {dropped.map((old) => (
            <li key={`drop-${old.key}`} className="gr-dropped">
              <span>
                {label(old.ids)}
                <span className="gr-arrow">→</span>
                <s>
                  {old.name}（{old.type}）
                </s>
                <Tag size="sm" tone="warning">
                  撤掉：写入后拆开
                </Tag>
              </span>
            </li>
          ))}
        </ol>
      )}
      {kept.length > 0 && (
        <details className="gr-kept">
          <summary>已写入图谱、没有变化的 {kept.length} 个合并</summary>
          <ol className="gr-plan">{kept.map(renderGroup)}</ol>
        </details>
      )}
    </>
  );
}

type MergeResult = ReturnType<typeof mergeComponents>[number];

// 搜全文档实体：搜索框 + 结果卡片，每张卡片的按钮由调用方给。两个人工合并浮窗共用。
function EntitySearch({
  documentId,
  action,
  note,
  muted,
}: {
  documentId: string;
  action: (entity: Entity) => ReactNode;
  note?: (entity: Entity) => ReactNode;
  muted?: (entity: Entity) => boolean;
}) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Entity[] | null>(null);
  const [searching, setSearching] = useState(false);

  async function search(event?: FormEvent) {
    event?.preventDefault();
    const keyword = query.trim();
    if (!keyword || searching) return;
    setSearching(true);
    try {
      const { items } = await searchGraphReviewEntities(documentId, keyword);
      setResults(items);
    } catch (reason) {
      toast("error", `搜索失败：${errorText(reason)}`);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="gr-picker-results">
      <form className="gr-picker-search" onSubmit={search}>
        <input
          type="search"
          placeholder="搜实体名或描述，例如：腾讯控股"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button
          type="submit"
          className={`secondary-button${loadingClass(searching)}`}
          disabled={searching || !query.trim()}
        >
          搜索
        </button>
      </form>
      {searching ? (
        <LoadingSkeleton label="正在搜索">
          {[0, 1, 2].map((index) => (
            <SkeletonBlock key={index} style={{ height: 64 }} />
          ))}
        </LoadingSkeleton>
      ) : results === null ? null : results.length === 0 ? (
        <p className="graph-note">没有匹配的实体。</p>
      ) : (
        <ul className="gr-entities">
          {results.map((entity) => (
            <EntityItem
              key={entity.id}
              entity={entity}
              actions={action(entity)}
              note={note?.(entity)}
              muted={muted?.(entity)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

// 每个实体现在在第 4 步的哪个合并结果里。
function ownersOf(groups: MergeResult[]) {
  const owners = new Map<string, MergeResult>();
  for (const item of groups)
    for (const id of item.entityIds) owners.set(id, item);
  return owners;
}
const ownerName = (item: MergeResult) =>
  item.options[0]?.name || item.entityIds[0];

// 「加入新实体」：上面是这个合并结果里的全部实体卡片，下面搜索；点「加入」先放到上面（标「手动加入」，可移除），
// 底部「确认加入」一次提交，浮窗关闭，第 4 步的合并结果随之更新。合并后的名字和类型沿用这个结果的。
function JoinEntities({
  report,
  documentId,
  group,
  target,
  groups,
  onAdd,
  onClose,
  busy,
  loading,
}: {
  report: GraphReviewReport;
  documentId: string;
  group: MergeResult;
  target: GraphReviewChoice;
  groups: MergeResult[];
  onAdd: (
    ids: string[],
    choice: GraphReviewChoice,
    key: string,
  ) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
  loading: string | null;
}) {
  const toast = useToast();
  const known = entityMap(report);
  const proposals = proposalsOf(report);
  const [added, setAdded] = useState<Entity[]>([]);
  const members = group.entityIds
    .map((id) => known.get(id))
    .filter((item) => !!item);
  // 之前已保存的手动加入：只出现在人工添加的合并里。
  const manualOnly = new Set(
    group.entityIds.filter((id) => {
      const sources = group.proposalIds.filter((pid) =>
        proposals.get(pid)?.ids.includes(id),
      );
      return sources.length > 0 && sources.every((pid) => pid.startsWith("m"));
    }),
  );
  const owners = ownersOf(groups);
  const inGroup = (id: string) =>
    group.entityIds.includes(id) || added.some((item) => item.id === id);
  const manualTag = (
    <Tag size="sm" tone="info">
      手动加入
    </Tag>
  );

  async function confirm() {
    const ok = await onAdd(
      [group.entityIds[0], ...added.map((item) => item.id)],
      target,
      "manual:join",
    );
    if (ok) {
      toast(
        "success",
        `已加入 ${added.length} 个实体，点「确认，写入图谱」后生效`,
      );
      onClose();
    }
  }

  return (
    <div className="gr-picker">
      <p className="gr-small">
        合并后叫 <strong>{target.name}</strong>（{target.type}
        ）。搜到要合进来的实体点「加入」，最后点「确认加入」。
      </p>
      <p className="gr-section-title">
        组内实体 {members.length + added.length}
      </p>
      <ul className="gr-entities">
        {members.map((entity) => (
          <EntityItem
            key={entity.id}
            entity={entity}
            actions={manualOnly.has(entity.id) ? manualTag : undefined}
          />
        ))}
        {added.map((entity) => (
          <EntityItem
            key={entity.id}
            entity={entity}
            actions={
              <>
                {manualTag}
                <button
                  type="button"
                  className="link-button button-sm gr-remove"
                  onClick={() =>
                    setAdded((items) =>
                      items.filter((item) => item.id !== entity.id),
                    )
                  }
                >
                  移除
                </button>
              </>
            }
          />
        ))}
      </ul>

      <EntitySearch
        documentId={documentId}
        muted={(entity) => inGroup(entity.id)}
        action={(entity) =>
          inGroup(entity.id) ? (
            <Tag size="sm" tone="neutral">
              已在组内
            </Tag>
          ) : (
            <button
              type="button"
              className="secondary-button button-sm"
              onClick={() => setAdded((items) => [...items, entity])}
            >
              加入
            </button>
          )
        }
        note={(entity) => {
          const owner = owners.get(entity.id);
          return owner && !inGroup(entity.id) ? (
            <p className="gr-small gr-owner">
              已在合并结果「{ownerName(owner)}」里，加入后两个结果会合成一个
            </p>
          ) : null;
        }}
      />

      <div className="gr-picker-foot">
        <button type="button" className="secondary-button" onClick={onClose}>
          取消
        </button>
        <button
          type="button"
          className={`primary-button${loadingClass(loading === "manual:join")}`}
          disabled={busy || added.length === 0}
          title={added.length === 0 ? "先搜索并加入实体" : undefined}
          onClick={() => void confirm()}
        >
          确认加入{added.length ? `（${added.length}）` : ""}
        </button>
      </div>
    </div>
  );
}

// 「新建人工合并」：上面是选中的实体卡片，下面搜索「选择」，底部填名字、类型后添加。
function NewMerge({
  report,
  documentId,
  groups,
  onAdd,
  onClose,
  busy,
  loading,
}: {
  report: GraphReviewReport;
  documentId: string;
  groups: MergeResult[];
  onAdd: (
    ids: string[],
    choice: GraphReviewChoice,
    key: string,
  ) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
  loading: string | null;
}) {
  const toast = useToast();
  const known = entityMap(report);
  const [picked, setPicked] = useState<Entity[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const owners = ownersOf(groups);
  const types = [
    ...new Set([
      ...picked.flatMap((item) => item.types),
      ...[...known.values()].flatMap((item) => item.types),
    ]),
  ];
  const isPicked = (id: string) => picked.some((item) => item.id === id);
  const ownerNote = (entity: Entity) => {
    const owner = owners.get(entity.id);
    return owner ? (
      <p className="gr-small gr-owner">已在合并结果「{ownerName(owner)}」里</p>
    ) : null;
  };

  function pick(entity: Entity) {
    setPicked((items) => [...items, entity]);
    if (!name) setName(entity.names[0] ?? "");
    if (!type) setType(entity.types[0] ?? "");
  }

  async function create() {
    const ok = await onAdd(
      picked.map((item) => item.id),
      { name: name.trim(), type },
      "manual:new",
    );
    if (ok) {
      toast(
        "success",
        `已添加人工合并「${name.trim()}」，点「确认，写入图谱」后生效`,
      );
      onClose();
    }
  }

  return (
    <div className="gr-picker">
      <p className="gr-small">
        搜索并选择至少 2 个实体，填合并后的名字和类型。
      </p>
      <p className="gr-section-title">已选 {picked.length}</p>
      {picked.length === 0 ? (
        <p className="graph-note">还没选实体，在下面搜索。</p>
      ) : (
        <ul className="gr-entities">
          {picked.map((entity) => (
            <EntityItem
              key={entity.id}
              entity={entity}
              note={ownerNote(entity)}
              actions={
                <button
                  type="button"
                  className="link-button button-sm gr-remove"
                  onClick={() =>
                    setPicked((items) =>
                      items.filter((item) => item.id !== entity.id),
                    )
                  }
                >
                  移除
                </button>
              }
            />
          ))}
        </ul>
      )}

      <EntitySearch
        documentId={documentId}
        muted={(entity) => isPicked(entity.id)}
        action={(entity) =>
          isPicked(entity.id) ? (
            <Tag size="sm" tone="neutral">
              已选
            </Tag>
          ) : (
            <button
              type="button"
              className="secondary-button button-sm"
              onClick={() => pick(entity)}
            >
              选择
            </button>
          )
        }
        note={ownerNote}
      />

      <div className="gr-picker-form">
        <label>
          合并后的名字
          <input
            value={name}
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          类型
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {!type && <option value="">请选择</option>}
            {types.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={`primary-button${loadingClass(loading === "manual:new")}`}
          disabled={busy || picked.length < 2 || !name.trim() || !type}
          title={picked.length < 2 ? "至少选 2 个实体" : undefined}
          onClick={() => void create()}
        >
          添加合并
        </button>
      </div>
    </div>
  );
}

const ACTIVE = ["queued", "running", "rewriting"];

export function formatClock(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

// 检查进行到哪了：已判断几组、失败几组、token；用时从开始检查算起，按已判断的平均耗时估算剩余。
export function checkProgress(report: GraphReviewReport, now = Date.now()) {
  const total = report.scan?.candidates.length ?? 0;
  const finished = report.judgments.filter((row) => row.status !== "running");
  const failed = finished.filter((row) => row.status === "failed").length;
  const durations = finished
    .map((row) => row.duration_ms ?? 0)
    .filter((value) => value > 0);
  const average = durations.length
    ? durations.reduce((sum, value) => sum + value, 0) / durations.length
    : 0;
  const started = report.started ? Date.parse(report.started) : NaN;
  return {
    total,
    done: finished.length,
    failed,
    elapsed: Number.isNaN(started) ? null : now - started,
    remaining: average ? average * Math.max(0, total - finished.length) : null,
    tokens: finished.reduce(
      (sum, row) => sum + (row.input_tokens ?? 0) + (row.output_tokens ?? 0),
      0,
    ),
  };
}

function CheckProgress({
  report,
  canControl,
  busy,
  action,
  onStop,
  onContinue,
}: {
  report: GraphReviewReport;
  canControl: boolean;
  busy: boolean;
  action: string | null;
  onStop: () => void;
  onContinue: () => void;
}) {
  const running = report.status === "queued" || report.status === "running";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const value = checkProgress(report, now);
  const scanned = !!report.scan;
  const percent = value.total ? (value.done / value.total) * 100 : 0;
  return (
    <div className={`gc-progress${running ? "" : " is-stopped"}`}>
      <div className="gc-progress-head">
        <span className="gc-progress-phases">
          <span className={scanned ? "" : "is-active"}>
            ① 找可疑项
            {scanned
              ? `：${value.total} 组（${((report.scan?.duration_ms ?? 0) / 1000).toFixed(1)} 秒）`
              : "…"}
          </span>
          <span className={scanned && running ? "is-active" : ""}>
            ② 模型判断{scanned ? `：${value.done} / ${value.total}` : ""}
          </span>
        </span>
        {canControl &&
          (running ? (
            <button
              type="button"
              className={`secondary-button button-sm${loadingClass(action === "stop")}`}
              disabled={busy}
              title="判断完的保留，没判断的留到「继续检查」"
              onClick={onStop}
            >
              停止
            </button>
          ) : (
            <button
              type="button"
              className={`primary-button button-sm${loadingClass(action === "continue")}`}
              disabled={busy}
              title="只判断还没判断的，已经判断的和你的决定都保留"
              onClick={onContinue}
            >
              继续检查
            </button>
          ))}
      </div>
      <div className="gc-progress-bar">
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="gc-progress-stats">
        <span>
          {running ? "检查中" : "已停止"} · 已判断 {value.done} / {value.total}
        </span>
        {value.failed > 0 && <span>失败 {value.failed}</span>}
        {value.elapsed !== null && running && (
          <span>已用时 {formatClock(value.elapsed)}</span>
        )}
        {value.remaining !== null && running && (
          <span>预计还要 {formatClock(value.remaining)}</span>
        )}
        <span>token {value.tokens.toLocaleString()}</span>
        {running && <span>判断完的会先出现在下面，可以先处理</span>}
      </div>
    </div>
  );
}

// 弹窗正文：读取最新报告；排队、判断、写入时自动刷新。图谱已经写好，这里的合并是可选的。
// 两处入口（实体关系、处理过程）共用。
export function GraphReviewBody({
  documentId,
  buildId,
  tick = 0,
  canRetry = true,
  fallback,
  onChanged,
  initialStep,
}: {
  documentId: string;
  buildId?: string;
  tick?: number;
  canRetry?: boolean;
  fallback?: GraphReviewReport | null;
  onChanged?: () => void;
  // 从别处跳进来时直接停在某一步（例如合并记录里标记撤销后去第 4 步确认）。
  initialStep?: ReviewStep;
}) {
  const [data, setData] = useState<Awaited<
    ReturnType<typeof getGraphReview>
  > | null>(null);
  const [choices, setChoices] = useState<Record<string, GraphReviewChoice>>({});
  // 操作反馈统一走 Toast（AGENTS.md「前端交互约束 · 操作反馈」），弹窗里不再放错误横幅。
  const toast = useToast();
  const loadFailed = useRef(false);
  // 正在执行的操作（null 表示空闲）：按钮据此显示加载图标。
  const [action, setAction] = useState<string | null>(null);
  const busy = action !== null;
  const [poll, setPoll] = useState(0);
  const [step, setStep] = useState<ReviewStep | null>(null);
  // 人工合并浮窗：看某个结果（按结果里的一个实体找）或新建。
  const [picker, setPicker] = useState<
    { mode: "group"; anchor: string } | { mode: "new" } | null
  >(null);
  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then((value) => {
        if (!cancelled) {
          setData(value);
          loadFailed.current = false;
        }
      })
      .catch((reason) => {
        // 轮询时连续失败只提示一次。
        if (cancelled || loadFailed.current) return;
        loadFailed.current = true;
        toast("error", `读取检查漏合并失败：${errorText(reason)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, tick, poll]);
  const live =
    data?.report && (!buildId || data.report.build_id === buildId)
      ? data.report
      : null;
  // 处理过程里看的是旧建图记录时，最新报告对不上，就展示步骤里存的快照（只读）。
  const report =
    live ??
    (fallback && (!data?.report || data.report.build_id !== fallback.build_id)
      ? fallback
      : null);
  const active = !!live && ACTIVE.includes(live.status);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setPoll((value) => value + 1), 3000);
    return () => window.clearTimeout(timer);
  }, [active, poll]);
  const wasActive = useRef(false);
  useEffect(() => {
    // 判断或写入刚结束：通知外面刷新（处理过程、实体关系页签）。
    if (wasActive.current && !active) onChanged?.();
    wasActive.current = active;
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // 第一次拿到报告时决定停在哪一步，之后由用户切换。
  useEffect(() => {
    if (report?.scan && step === null)
      setStep(initialStep ?? defaultStep(report));
  }, [report, step]);
  // 判断进行中、停止后也能先决定已经判断完的；写入（和人工合并）要等判断完或停止。
  const canDecide =
    !!live &&
    ["ready", "stopped", "scanned", "running", "queued"].includes(
      live.status,
    ) &&
    !!data?.can_confirm;
  const canWrite =
    !!live &&
    ["ready", "stopped", "scanned"].includes(live.status) &&
    !!data?.can_confirm;
  const decisions = report ? decisionsOf(report) : {};
  const approved = Object.keys(decisions)
    .filter((id) => decisions[id] === "approved")
    .sort();
  const pending = report ? pendingCount(report) : 0;
  const groups = report?.scan ? mergeComponents(report, approved) : [];
  const unresolved = groups.filter(
    (group) => group.options.length > 1 && !choices[group.key],
  );
  const changes = report?.scan
    ? planChanges(report, approved, choices).changes
    : 0;
  // 和上次写入相比有变化才需要写入；第一次写入时每条都算新增。
  const canRewrite = canWrite && changes > 0;
  const failedCount = (live?.judgments ?? []).filter(
    (item) => item.status === "failed",
  ).length;

  // 返回是否成功：失败已经用 Toast 提示过，调用方只在成功时接着做事。
  async function run(name: string, task: () => Promise<unknown>) {
    if (busy) return false;
    setAction(name);
    try {
      await task();
      return true;
    } catch (reason) {
      toast("error", errorText(reason));
      return false;
    } finally {
      setAction(null);
    }
  }

  async function decide(
    ids: string[],
    decision: "approved" | "rejected" | null | undefined,
  ) {
    if (!live) return false;
    return run(decideKey(ids, decision), async () => {
      const next = await decideGraphReview(
        documentId,
        live.build_id,
        ids,
        decision ?? null,
      );
      setData((value) => (value ? { ...value, report: next } : value));
    });
  }

  async function addManual(
    ids: string[],
    choice: GraphReviewChoice,
    key: string,
  ) {
    if (!live) return false;
    return run(key, async () => {
      const next = await addGraphReviewManual(
        documentId,
        live.build_id,
        ids,
        choice.name,
        choice.type,
      );
      setData((value) => (value ? { ...value, report: next } : value));
    });
  }
  const pickerGroup =
    picker?.mode === "group"
      ? (groups.find((group) => group.entityIds.includes(picker.anchor)) ??
        null)
      : null;

  async function rewrite() {
    if (!live) return;
    await run("rewrite", async () => {
      const resolutions = Object.fromEntries(
        groups
          .filter((group) => group.options.length > 1)
          .map((group) => [group.key, choices[group.key]]),
      );
      await rewriteGraphReview(documentId, live.build_id, resolutions);
      toast(
        "success",
        `已提交：按 ${groups.length} 个合并结果写入，完成后存为新版本（不自动生效，在「图谱版本」里设为生效）`,
      );
      setData(await getGraphReview(documentId));
      setStep(5);
      onChanged?.();
    });
  }

  async function retry() {
    await run("retry", async () => {
      await retryGraphReview(documentId);
      toast("success", "已开始找可疑项，找完会先告诉你要调用模型几次");
      setData(await getGraphReview(documentId));
      setStep(1);
      onChanged?.();
    });
  }

  async function stop() {
    await run("stop", async () => {
      await stopGraphReview(documentId);
      toast("success", "已停止：判断完的保留，可以继续检查");
      setData(await getGraphReview(documentId));
    });
  }

  async function resume() {
    await run("continue", async () => {
      await continueGraphReview(documentId);
      toast("success", "已开始让模型判断：只判断还没判断的组");
      setData(await getGraphReview(documentId));
    });
  }

  async function retryFailed() {
    await run("retryFailed", async () => {
      await retryFailedGraphReview(documentId);
      toast("success", `已排队重试 ${failedCount} 组`);
      setData(await getGraphReview(documentId));
      onChanged?.();
    });
  }

  const showRetry =
    canRetry &&
    !!data?.can_confirm &&
    (!live ||
      ["ready", "failed", "idle", "stopped", "scanned"].includes(live.status));

  // 已经有人工决定时，重新检查会把它们清掉，先在按钮旁边确认。
  const retryButton = showRetry && (
    <ConfirmPopover
      when={
        live?.status !== "idle" &&
        !!live?.decisions &&
        Object.keys(live.decisions).length > 0
      }
      message="重新检查会清掉模型判断和你的决定（图谱上已写入的合并保留，直到下次写入）。"
      confirmText="重新检查"
      onConfirm={retry}
    >
      <button
        type="button"
        className={`secondary-button${loadingClass(action === "retry")}`}
        disabled={busy}
      >
        {live?.status === "idle" || !report ? "开始检查" : "重新检查"}
      </button>
    </ConfirmPopover>
  );

  const judgeActions =
    (canDecide && failedCount > 0) || showRetry ? (
      <>
        {canDecide && failedCount > 0 && (
          <button
            type="button"
            className={`secondary-button${loadingClass(action === "retryFailed")}`}
            disabled={busy}
            title="只重新判断失败的组，其他组的判断和你的决定都保留"
            onClick={() => void retryFailed()}
          >
            重试失败的 {failedCount} 组
          </button>
        )}
        {retryButton}
      </>
    ) : null;

  const confirmPanel =
    report?.scan && canDecide && !canWrite ? (
      <p className="graph-note">
        模型还在判断，判断完或停止后才能确认写入；已经判断出的建议可以先在第 3
        步决定。
      </p>
    ) : report?.scan && canWrite ? (
      <div className="gr-confirm">
        <p className="gr-small">
          下面是这次写入会改变的合并：根据第 3
          步批准的建议整理，相关的几条会接成一个结果，并标出和上次写入相比的变化（新增、扩大、缩小、接成、拆出、改名等）；
          整条都不再批准的列为「撤掉」，写入后拆开。已写入且没有变化的收在下面，不用再确认。还有{" "}
          {pending} 条没处理，保持分开。
        </p>
        <MergePlan
          report={report}
          approved={approved}
          choices={choices}
          onChoose={(key, choice) =>
            setChoices((items) => ({ ...items, [key]: choice }))
          }
          busy={busy}
          loading={action}
          onView={(anchor) => setPicker({ mode: "group", anchor })}
          onRemove={(ids) =>
            void decide(ids, null).then(
              (ok) =>
                ok && toast("success", "已移除，对应建议回到第 3 步待处理"),
            )
          }
        />
        <div className="gr-actions">
          <button
            type="button"
            className="secondary-button gr-actions-start"
            disabled={busy}
            title="模型没找出来的，自己搜实体合并"
            onClick={() => setPicker({ mode: "new" })}
          >
            + 新建人工合并
          </button>
          {unresolved.length > 0 && (
            <span className="gr-warn-inline">
              有 {unresolved.length} 个合并结果要先选名字
            </span>
          )}
          <ConfirmPopover
            message={`写入 ${changes} 处变化？写入后图谱上共 ${groups.length} 个合并，从已保存的抽取结果重新写一遍，不调用模型。写入结果存为一个新版本，不会马上生效，要在「图谱版本」里设为生效。${pending > 0 ? `还有 ${pending} 条未处理，保持分开。` : ""}`}
            confirmText="写入图谱"
            onConfirm={rewrite}
          >
            <button
              type="button"
              className={`primary-button${loadingClass(action === "rewrite")}`}
              disabled={busy || unresolved.length > 0 || !canRewrite}
              title={canRewrite ? undefined : "和上次写入相比没有新改动"}
            >
              {`确认，写入图谱（${changes} 处变化）`}
            </button>
          </ConfirmPopover>
        </div>
      </div>
    ) : undefined;

  return (
    <div className="gr-body">
      {picker && report?.scan && canWrite && (
        <DetailDialog
          open
          title={picker.mode === "group" ? "加入新实体" : "新建人工合并"}
          className="gr-picker-dialog"
          onClose={() => setPicker(null)}
        >
          {picker.mode === "new" ? (
            <NewMerge
              report={report}
              documentId={documentId}
              groups={groups}
              onAdd={addManual}
              onClose={() => setPicker(null)}
              busy={busy}
              loading={action}
            />
          ) : pickerGroup ? (
            <JoinEntities
              report={report}
              documentId={documentId}
              group={pickerGroup}
              target={choices[pickerGroup.key] ?? pickerGroup.options[0]}
              groups={groups}
              onAdd={addManual}
              onClose={() => setPicker(null)}
              busy={busy}
              loading={action}
            />
          ) : (
            <p className="graph-note">这个合并结果已经移除。</p>
          )}
        </DetailDialog>
      )}
      {live?.stale && !ACTIVE.includes(live.status) && (
        <p className="gr-warn">
          前面的检查步骤写入了新结果，合并需要重新检查（点「重新检查」，在最新结果上找候选）。
        </p>
      )}
      {/* 后台检查任务本身失败是状态，不是这次操作的反馈，留在弹窗里说明。 */}
      {live?.status === "failed" && (
        <p className="gr-warn">
          检查漏合并失败：{live.error ?? "未知原因"}
          ，可以点「重新检查」再跑一次。
        </p>
      )}
      {report?.scan && step ? (
        <GraphReviewDetails
          report={report}
          step={step}
          onStep={setStep}
          onDecide={canDecide ? decide : undefined}
          busy={busy}
          loading={action}
          judgeActions={judgeActions}
          confirmPanel={confirmPanel}
          progress={
            live && ["queued", "running", "stopped"].includes(live.status) ? (
              <CheckProgress
                report={live}
                canControl={!!data?.can_confirm}
                busy={busy}
                action={action}
                onStop={() => void stop()}
                onContinue={() => void resume()}
              />
            ) : undefined
          }
          onStartJudge={
            live?.status === "scanned" && data?.can_confirm
              ? () => void resume()
              : undefined
          }
        />
      ) : (
        <>
          <p className="graph-note">
            {report?.status === "idle"
              ? "还没开始检查。图谱已经写好，不检查也能用；点「开始检查」后才会找候选、调用模型。"
              : !data
                ? "正在读取…"
                : report || live
                  ? "正在找可疑项（不调用模型），找完会列出来，确认后再让 AI 判断…"
                  : "这次建图还没有检查漏合并的记录。"}
          </p>
          {retryButton && <div className="gr-actions">{retryButton}</div>}
        </>
      )}
    </div>
  );
}

// 「实体关系」页签上的入口按钮：有待处理的建议时显示条数。
export function GraphReviewPanel({
  documentId,
  buildId,
  tick,
  canRetry,
  onChanged,
  openAt,
}: {
  documentId: string;
  buildId: string;
  tick: number;
  canRetry: boolean;
  onChanged: () => void;
  // 外面要求打开弹窗并停在合并这一步的某个小步骤；key 变了就打开一次。
  openAt?: { step: ReviewStep; key: number } | null;
}) {
  const [report, setReport] = useState<GraphReviewReport | null>(null);
  const [summary, setSummary] = useState<CheckSummaries | null>(null);
  const [open, setOpen] = useState(false);
  const [startStep, setStartStep] = useState<ReviewStep | undefined>();
  useEffect(() => {
    if (!openAt) return;
    setStartStep(openAt.step);
    setOpen(true);
  }, [openAt?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then(
        (value) =>
          !cancelled &&
          setReport(value.report?.build_id === buildId ? value.report : null),
      )
      .catch(() => undefined);
    getCheckSummary(documentId)
      .then((value) => !cancelled && setSummary(value.steps))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, tick, open]);
  const overview = checkOverview(summary, report);
  return (
    <>
      <button
        type="button"
        className={overview.pending > 0 ? "primary-button" : "secondary-button"}
        onClick={() => {
          setStartStep(undefined);
          setOpen(true);
        }}
      >
        {overview.pending > 0
          ? `图谱检查 · 待处理 ${overview.pending}`
          : overview.active
            ? "图谱检查 · 进行中"
            : "图谱检查"}
      </button>
      {open && (
        <DetailDialog
          open
          title="图谱检查"
          className="gr-dialog"
          onClose={() => setOpen(false)}
        >
          <GraphCheckDialogBody
            documentId={documentId}
            buildId={buildId}
            tick={tick}
            canRetry={canRetry}
            onChanged={onChanged}
            initialStep={startStep}
          />
        </DetailDialog>
      )}
    </>
  );
}

type CheckSummaries = Partial<Record<CheckStepName, CheckSummary>>;

// 5 步合起来的概况：每步一个状态，加上待处理数、是否进行中。
// 「实体关系」页签的入口按钮、处理流程里的「图谱检查」一行都用它。
export function checkOverview(
  summary: CheckSummaries | null,
  report: GraphReviewReport | null,
  now = Date.now(),
) {
  const pendingMerge =
    report && ["ready", "stopped", "running", "scanned"].includes(report.status)
      ? pendingCount(report)
      : 0;
  const early = CHECK_ORDER.map((step, index) =>
    checkStep(step, index + 1, summary?.[step], now),
  );
  const all = [...early, mergeStep(report, pendingMerge, now)];
  const currentIndex = all.findIndex(
    (item) => !["done", "skipped"].includes(item.state),
  );
  // 当前步骤：第一个还没做完（没写入、没跳过）的步骤；之后还没开始的显示「还没轮到」。
  const steps: CheckStep[] = all.map((item, index) =>
    currentIndex >= 0 &&
    index > currentIndex &&
    item.state === "current" &&
    item.text === "未开始"
      ? { ...item, state: "waiting" }
      : item,
  );
  const pending =
    CHECK_ORDER.reduce(
      (sum, step) => sum + (summary?.[step]?.pending ?? 0),
      0,
    ) + pendingMerge;
  const active =
    CHECK_ORDER.some((step) =>
      ["queued", "running", "rewriting"].includes(
        summary?.[step]?.status ?? "",
      ),
    ) ||
    (!!report && ACTIVE.includes(report.status));
  return {
    steps,
    pending,
    active,
    current: currentIndex >= 0 ? currentIndex + 1 : 5,
    done: currentIndex < 0,
    text: steps.map((item) => `${item.title}：${item.text}`).join(" · "),
  };
}

// 和后端 checks.summary 同一规则：从一步的完整报告算出步骤条要的概要（处理流程里拿到的是完整报告）。
export function summarizeCheck(value: CheckReport | null): CheckSummary {
  if (!value) return { status: "idle" };
  const items = value.items ?? [];
  const judgments = value.judgments ?? {};
  const decisions = value.decisions ?? {};
  return {
    status: value.status,
    stale: !!value.stale,
    count: items.length,
    judged: Object.values(judgments).filter((row) => row.status !== "running")
      .length,
    failed: Object.values(judgments).filter((row) => row.status === "failed")
      .length,
    pending: items.filter(
      (item) => judgments[item.id]?.decision?.suggest && !decisions[item.id],
    ).length,
    applied: !!value.applied && countItems(value.applied.items) > 0,
    accepted: Object.entries(decisions).filter(
      ([key, row]) =>
        row?.decision === "accept" && items.some((item) => item.id === key),
    ).length,
    unwritten: unwrittenOf(value),
    started: value.started ?? null,
    error: value.error ?? null,
  };
}

function countItems(items: unknown) {
  if (Array.isArray(items)) return items.length;
  if (items && typeof items === "object") return Object.keys(items).length;
  return 0;
}

// 图谱检查弹窗的正文：上面 5 步的箭头步骤条，下面是选中那一步的内容。
// 「实体关系」页签的入口和处理流程里的「图谱检查」一行共用。
export function GraphCheckDialogBody({
  documentId,
  buildId,
  tick = 0,
  canRetry = true,
  onChanged,
  initialStep,
}: {
  documentId: string;
  buildId?: string;
  tick?: number;
  canRetry?: boolean;
  onChanged?: () => void;
  // 指定时直接打开合并这一步的某个小步骤（例如合并记录里标记撤销后去确认）。
  initialStep?: ReviewStep;
}) {
  const [report, setReport] = useState<GraphReviewReport | null>(null);
  const [summary, setSummary] = useState<CheckSummaries | null>(null);
  const [selected, setSelected] = useState<number | null>(
    initialStep ? 5 : null,
  );
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then(
        (value) =>
          !cancelled &&
          setReport(
            !buildId || value.report?.build_id === buildId
              ? value.report
              : null,
          ),
      )
      .catch(() => undefined);
    getCheckSummary(documentId)
      .then((value) => !cancelled && setSummary(value.steps))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, tick, refresh]);
  const overview = checkOverview(summary, report, now);
  useEffect(() => {
    if (!overview.active) return;
    const timer = window.setTimeout(
      () => setRefresh((value) => value + 1),
      3000,
    );
    return () => window.clearTimeout(timer);
  }, [overview.active, refresh]);
  useEffect(() => {
    if (!overview.active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [overview.active]);
  const shownStep = selected ?? overview.current;
  const changed = () => {
    setRefresh((value) => value + 1);
    onChanged?.();
  };
  return (
    <>
      <GraphCheckSteps
        steps={overview.steps}
        selected={shownStep}
        onSelect={setSelected}
      />
      {shownStep === 5 ? (
        <GraphReviewBody
          documentId={documentId}
          buildId={buildId}
          tick={tick + refresh}
          canRetry={canRetry}
          onChanged={changed}
          initialStep={initialStep}
        />
      ) : (
        <GraphCheckStep
          key={shownStep}
          documentId={documentId}
          step={CHECK_ORDER[shownStep - 1]}
          onChanged={changed}
        />
      )}
    </>
  );
}

const CHECK_ORDER: CheckStepName[] = ["glean", "relation", "type", "split"];

// 前 4 步在步骤条上的状态。
function checkStep(
  step: CheckStepName,
  key: number,
  value: CheckSummary | undefined,
  now: number,
): CheckStep {
  const base = {
    key,
    title: CHECK_INFO[step].title,
    hint: CHECK_INFO[step].hint,
  };
  const status = value?.status ?? "idle";
  const count = value?.count ?? 0;
  const judged = value?.judged ?? 0;
  if (value?.stale && !["idle", "skipped"].includes(status))
    return { ...base, state: "recheck", text: "图已变化，需要重新检查" };
  if (status === "idle") return { ...base, state: "current", text: "未开始" };
  if (status === "skipped")
    return { ...base, state: "skipped", text: "已跳过" };
  if (status === "failed")
    return { ...base, state: "failed", text: "检查失败" };
  if (status === "rewriting")
    return { ...base, state: "current", text: "正在写入图谱" };
  if (status === "queued" || status === "running") {
    const started = value?.started ? Date.parse(value.started) : NaN;
    return {
      ...base,
      state: "current",
      text:
        value?.count === undefined || !count
          ? "找可疑项中"
          : `AI 判断 ${judged}/${count}`,
      elapsed: Number.isNaN(started) ? undefined : formatClock(now - started),
    };
  }
  if (status === "scanned")
    return {
      ...base,
      state: "current",
      text:
        step === "glean"
          ? `选出 ${count} 片，待确认补抽`
          : `找出 ${count} 项，待确认判断`,
    };
  if (status === "stopped")
    return { ...base, state: "current", text: `已停止 ${judged}/${count}` };
  if (value?.failed)
    return { ...base, state: "failed", text: `${value.failed} 项判断失败` };
  if (value?.pending)
    return { ...base, state: "current", text: `待处理 ${value.pending}` };
  // 采纳了但还没确认写入：还是当前步骤，不算完成，不跳到下一步。
  if (value?.unwritten)
    return {
      ...base,
      state: "current",
      text: value.accepted
        ? `采纳 ${value.accepted} 项，待写入`
        : "撤掉上次写入的内容，待写入",
    };
  if (!count)
    return {
      ...base,
      state: "done",
      text: step === "glean" ? "没有要补抽的分片" : "没有发现可疑项",
    };
  return {
    ...base,
    state: "done",
    text: value?.applied ? "已写入" : "已处理完，没有采纳",
  };
}

// 第 ⑤ 步（合并漏掉的）在步骤条上的状态。
function mergeStep(
  report: GraphReviewReport | null,
  pending: number,
  now: number,
): CheckStep {
  const base = {
    key: 5,
    title: "合并",
    hint: "合并漏掉的：向量相似的实体分组，让模型判断是不是同一个，你逐条决定。",
  };
  if (!report || report.status === "idle")
    return { ...base, state: "current", text: "未开始" };
  if (
    report.stale &&
    !["queued", "running", "rewriting"].includes(report.status)
  )
    return { ...base, state: "recheck", text: "图已变化，需要重新检查" };
  if (report.status === "failed")
    return { ...base, state: "failed", text: "检查失败" };
  if (report.status === "rewriting")
    return { ...base, state: "current", text: "正在写入图谱" };
  const value = checkProgress(report, now);
  if (report.status === "queued" || report.status === "running")
    return {
      ...base,
      state: "current",
      text: report.scan
        ? `模型判断 ${value.done}/${value.total}`
        : "找可疑项中",
      elapsed: value.elapsed !== null ? formatClock(value.elapsed) : undefined,
    };
  if (report.status === "scanned")
    return {
      ...base,
      state: "current",
      text: `找出 ${value.total} 组，待确认判断`,
    };
  if (report.status === "stopped")
    return {
      ...base,
      state: "current",
      text: `已停止 ${value.done}/${value.total}`,
    };
  if (value.failed > 0)
    return { ...base, state: "failed", text: `${value.failed} 组判断失败` };
  if (pending > 0)
    return { ...base, state: "current", text: `待处理 ${pending}` };
  return {
    ...base,
    state: "done",
    text: report.applied ? "已写入" : "已处理完，待写入",
  };
}
