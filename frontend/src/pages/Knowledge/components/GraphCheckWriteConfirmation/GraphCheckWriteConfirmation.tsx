import type { ReactNode } from "react";
import type {
  CheckJudgment,
  CheckReport,
  CheckStepName,
} from "../../../../types/api/graphChecks";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { Tag } from "../../../../components/Tag/Tag";
import { formatShortTime } from "../../../../utils/format";
import { countApplied } from "../../utils/graphCheckOverview";
import {
  text,
  type Decision,
  type Item,
} from "../GraphCheckItemCard/checkItemDisplay";
import { getCheckWriteChanges } from "./getCheckWriteChanges";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

export function GraphCheckWriteConfirmation({
  step,
  report,
  items,
  accepted,
  unwritten,
  canDecide,
  canWrite,
  showWritten,
  onToggleWritten,
  onRemove,
  onWrite,
  action,
  busy,
}: {
  step: CheckStepName;
  report: CheckReport;
  items: Item[];
  accepted: Item[];
  unwritten: boolean;
  canDecide: boolean;
  canWrite: boolean;
  showWritten: boolean;
  onToggleWritten: () => void;
  onRemove: (id: string) => void;
  onWrite: () => Promise<unknown>;
  action: string | null;
  busy: boolean;
}) {
  const status = report.status;
  const judgments = report.judgments ?? {};
  const decisions = report.decisions ?? {};
  const { written, added, dropped, changeText } = getCheckWriteChanges(
    report,
    items,
    accepted,
  );
  const removeButton = (item: Item) =>
    canDecide && (
      <button
        type="button"
        className={`link-button gr-remove${loadingClass(action === `decide:${item.id}:null`)}`}
        disabled={busy}
        title="撤销采纳，回到第 3 步待处理；写入时不包含这一项"
        onClick={() => onRemove(item.id)}
      >
        移除
      </button>
    );
  return (
    <div className="gr-confirm">
      <p className="gr-small">
        确认后，按「抽取结果 + 各步已写入的决定」重算整份图谱，存成一个新版本，
        <strong>不会马上生效</strong>，要在「图谱版本」里设为生效。
        {DEPENDENT[step]}
      </p>
      {report.applied && (
        <div className="gc-written">
          <span>
            已写入：{report.applied.by} · {formatShortTime(report.applied.at)}
            ，共 {countApplied(report.applied.items)} 项，已经在新版本里。
            {unwritten
              ? "下面是之后的改动，确认写入后再存成一个新版本。"
              : "移除某一项或回到第 3 步改了决定后，才需要再写入。"}
          </span>
          {written.length > 0 && (
            <button
              type="button"
              className="link-button"
              onClick={onToggleWritten}
            >
              {showWritten ? "收起" : "查看已经写入的实体关系"}
            </button>
          )}
          {showWritten && (
            <ol className="gr-plan">
              {written.map((item) => (
                <li key={item.id}>
                  <span>
                    {summaryLine(
                      step,
                      item,
                      judgments[item.id],
                      decisions[item.id],
                    )}
                    {removeButton(item)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {/* 新增的（采纳了还没写入的）和要撤掉的（写入过、现在不采纳了）才列在这里。 */}
      {added.length > 0 || dropped.length > 0 ? (
        <ol className="gr-plan">
          {added.map((item) => (
            <li key={item.id}>
              <span>
                <Tag size="sm" tone="info">
                  新增
                </Tag>
                {summaryLine(
                  step,
                  item,
                  judgments[item.id],
                  decisions[item.id],
                )}
                {removeButton(item)}
              </span>
            </li>
          ))}
          {dropped.map((item) => (
            <li key={item.id}>
              <span>
                <Tag size="sm" tone="warning">
                  撤掉
                </Tag>
                {summaryLine(
                  step,
                  item,
                  judgments[item.id],
                  decisions[item.id],
                )}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        !report.applied && <p className="graph-note">还没有采纳任何建议。</p>
      )}
      {canWrite && unwritten && (
        <div className="gr-actions">
          <ConfirmPopover
            message={`写入改动（${changeText}）？写入后共 ${accepted.length} 项，结果存成新版本，不会马上生效。`}
            confirmText="写入"
            onConfirm={onWrite}
          >
            <button
              type="button"
              className={`primary-button${loadingClass(action === "write")}`}
              disabled={busy}
            >
              确认写入（{changeText}）
            </button>
          </ConfirmPopover>
        </div>
      )}
      {status === "rewriting" && (
        <p className="gr-hint">正在写入图谱（不调用模型）…</p>
      )}
    </div>
  );
}

const DEPENDENT: Record<CheckStepName, string> = {
  glean: "写入后，后面的关系核对、类型核对、拆分、合并都要重新检查。",
  relation: "只删关系，不影响后面的步骤。",
  type: "写入后，后面的拆分、合并要重新检查。",
  split: "写入后，后面的合并要重新检查。",
};

function summaryLine(
  step: CheckStepName,
  item: Item,
  judgment: CheckJudgment | undefined,
  decision: Decision | undefined,
): ReactNode {
  const value = judgment?.decision ?? {};
  const edit = decision?.edit ?? {};
  if (step === "glean") {
    const entities = (value.entities as { name: string }[] | undefined) ?? [];
    const relations = (value.relations as unknown[] | undefined) ?? [];
    return `第 ${Number(item.position) + 1} 片：补 ${entities.length} 个实体（${entities
      .map((row) => row.name)
      .join("、")}）、${relations.length} 条关系`;
  }
  if (step === "relation")
    return `删除：${text(item.source)} → ${text(item.target)}（${text(item.description)}）`;
  if (step === "type")
    return `${(item.names as string[]).join(" / ")} 改成「${text(edit.type ?? value.type)}」`;
  const groups =
    (edit.groups as { name: string }[] | undefined) ??
    (value.groups as { name: string }[] | undefined) ??
    [];
  return `${text(item.name)} 拆成：${groups.map((row) => row.name).join("、")}`;
}
