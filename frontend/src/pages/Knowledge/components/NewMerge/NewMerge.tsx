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
  type MergeResult,
} from "../../utils/graphMergePlan";

// 「新建人工合并」：上面是选中的实体卡片，下面搜索「选择」，底部填名字、类型后添加。
export function NewMerge({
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
  const [picked, setPicked] = useState<GraphReviewEntity[]>([]);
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
  const ownerNote = (entity: GraphReviewEntity) => {
    const owner = owners.get(entity.id);
    return owner ? (
      <p className="gr-small gr-owner">已在合并结果「{ownerName(owner)}」里</p>
    ) : null;
  };

  function pick(entity: GraphReviewEntity) {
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
            <ReviewEntityItem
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

      <ReviewEntitySearch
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
          className={`primary-button${loading === "manual:new" ? " is-loading" : ""}`}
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
