import { useState } from "react";
import type {
  GraphReviewChoice,
  GraphReviewEntity,
  GraphReviewReport,
} from "../../../../types/api/graphReviews";
import { Tag } from "../../../../components/Tag/Tag";
import { useToast } from "../../../../components/Toast/Toast";
import { ReviewEntityItem } from "../ReviewEntityItem/ReviewEntityItem";
import { ReviewEntitySearch } from "../ReviewEntitySearch/ReviewEntitySearch";
import {
  entityMap,
  ownerName,
  ownersOf,
  proposalsOf,
  type MergeResult,
} from "../../utils/graphMergePlan";

// 「加入新实体」：上面是这个合并结果里的全部实体卡片，下面搜索；点「加入」先放到上面（标「手动加入」，可移除），
// 底部「确认加入」一次提交，浮窗关闭，第 4 步的合并结果随之更新。合并后的名字和类型沿用这个结果的。
export function JoinEntities({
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
  const [added, setAdded] = useState<GraphReviewEntity[]>([]);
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
          <ReviewEntityItem
            key={entity.id}
            entity={entity}
            actions={manualOnly.has(entity.id) ? manualTag : undefined}
          />
        ))}
        {added.map((entity) => (
          <ReviewEntityItem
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

      <ReviewEntitySearch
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
          className={`primary-button${loading === "manual:join" ? " is-loading" : ""}`}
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
