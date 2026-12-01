import type { EvalPreludeTurn } from "../../../../types/api/evalDataset";
import { ScoringItems } from "../ScoringItems/ScoringItems";
import type { EvalItem } from "../../../../types/api/evalDataset";
import { HueTag } from "../HueTag/HueTag";
import { Tag } from "../../../../components/Tag/Tag";
import { SPLIT_LABELS } from "../../utils/runScope";

const DATASET_TYPE_CARD_DETAILS: Record<string, string> = {
  事实: "能不能找回原文计分项。",
  同义改写: "换了说法还能不能找到。",
  关键词: "靠专有名词能不能找到。",
  多轮追问: "能不能接上上一轮补全问题。",
  无法回答: "应该拒答，不返回误导性来源。",
};

export function DatasetQuestionCard({
  item,
  reviewingId,
  reviewItem,
  setContextTarget,
  setContextDraft,
}: {
  item: EvalItem;
  reviewingId: string | null;
  reviewItem: (id: string) => Promise<void>;
  setContextTarget: (value: EvalItem | null) => void;
  setContextDraft: (value: EvalPreludeTurn[]) => void;
}) {
  return (
    <article className="ev-item">
      <div className="ev-item-head">
        <span className="ev-qid">{item.id}</span>
        <span className="tag-row">
          <HueTag label={item.type} size="sm" />
          {item.pair_id && (
            <Tag size="sm" tone="info" outline>
              {item.pair_id} ·{" "}
              {item.pair_role === "original" ? "原问题" : "改写问题"}
            </Tag>
          )}
          <Tag size="sm" outline plain>
            {item.answerable ? "可回答" : "无法回答"}
          </Tag>
          <Tag size="sm" outline plain>
            {SPLIT_LABELS[item.split] ?? item.split}
          </Tag>
          {item.reviewed !== true ? (
            <Tag size="sm" dot tone="warning">
              待人工审核
            </Tag>
          ) : (
            <Tag size="sm" dot tone="success">
              已审核
            </Tag>
          )}
        </span>
      </div>
      <div className="ev-item-purpose">
        <span>评测目标</span>
        <p>
          {DATASET_TYPE_CARD_DETAILS[item.type] ??
            "检验系统能否从语料中找回与问题相关的计分项。"}
        </p>
      </div>
      {item.history && item.history.length > 0 && (
        <div className="ev-item-context">
          <span>对话上下文 · 第 {item.history.length + 1} 轮</span>
          <p>{item.history.join(" → ")}</p>
        </div>
      )}
      {item.prelude?.length ? (
        <details>
          <summary>已确认前置对话（{item.prelude.length} 轮）</summary>
          {item.prelude.map((turn, index) => (
            <div key={index}>
              <p>问：{turn.question}</p>
              <p>答：{turn.answer}</p>
            </div>
          ))}
        </details>
      ) : null}
      <button
        type="button"
        className="secondary-button button-sm"
        onClick={() => {
          setContextTarget(item);
          setContextDraft(
            structuredClone(
              item.prelude ??
                (item.history ?? []).map((question) => ({
                  question,
                  answer: "",
                  confirmed: false,
                })),
            ),
          );
        }}
      >
        编辑前置对话
      </button>
      <h4>问题：{item.question}</h4>
      {item.answerable ? (
        <ScoringItems items={item.evidence_groups ?? []} />
      ) : (
        <p className="ev-muted">无法回答题，不设置计分分片。</p>
      )}
      <div className="ev-item-answer">
        <span>标准答案（给AI参考判断）</span>
        <p>{item.reference_answer}</p>
      </div>
      {/* 审核按钮放在题目底部的独立操作栏，和状态标签分离，避免用户误以为标签可以点击。 */}
      {item.reviewed !== true && (
        <div className="ev-item-actions" aria-label="题目操作">
          <span className="ev-item-actions-label">操作</span>
          <button
            className="ev-review-button"
            type="button"
            disabled={reviewingId === item.id}
            onClick={() => void reviewItem(item.id)}
          >
            {reviewingId === item.id ? "审核中…" : "审核通过"}
          </button>
        </div>
      )}
    </article>
  );
}
