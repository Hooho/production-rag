import { useEffect, useState } from "react";
import { Tag } from "../../../../../../components/Tag/Tag";
import type { Tone } from "../../../../../../types/tags";
import { getDocumentReviews } from "../../../../../../dao/documentReviews";
import type { DocumentReviewList } from "../../../../../../types/api/documentReviews";
import { formatShortTime } from "../../../../../../utils/format";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { VISIBILITY_LABELS } from "../../visibilityLabels";

type ListStatus = "pending" | "done";

// 列表里标题右侧的类型标签（简短）；完整说明在详情里。
const KIND_TAGS: Record<string, string> = {
  publish: "申请公开",
  version: "公开文档新版本",
  flagged: "扫描有问题",
  share: "共享文档可疑",
};
// 审核类型的颜色：扫描有问题、共享可疑是要注意的，其余按普通申请。
const KIND_TONES: Record<string, Tone> = {
  publish: "success",
  version: "accent",
  flagged: "danger",
  share: "warning",
};

export function ReviewList({ onOpen }: { onOpen: (id: string) => void }) {
  const [status, setStatus] = useState<ListStatus>("pending");
  const [list, setList] = useState<DocumentReviewList | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setList(null);
    getDocumentReviews(status)
      .then((result) => {
        setList(result);
        setError("");
      })
      .catch((reason: Error) => setError(reason.message));
  }, [status]);
  return (
    <div className="dr-page">
      <p className="dr-subtitle">
        文档上传后先做安全扫描，没问题的自动上架。三种情况要在这里审核：普通用户申请公开（公开文档进入所有人的检索结果，里面藏的注入指令会影响所有人）；公开文档的新版本；安全扫描发现疑似注入指令、上传者说明情况后提交的版本。审核期间文档保持原来的可见范围，旧版本继续服务。管理员上传的文档不需要审核。
      </p>
      <section className="dr-card">
        <div className="dr-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={status === "pending"}
            className={status === "pending" ? "is-active" : ""}
            onClick={() => setStatus("pending")}
          >
            待审核{list && <small>{list.pending}</small>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={status === "done"}
            className={status === "done" ? "is-active" : ""}
            onClick={() => setStatus("done")}
          >
            已处理
          </button>
        </div>
        {error && <div className="field-error">{error}</div>}
        {!list && !error && (
          <LoadingSkeleton label="正在加载审核列表">
            <SkeletonBlock className="dr-skeleton" />
          </LoadingSkeleton>
        )}
        {list &&
          (list.items.length === 0 ? (
            <div className="dr-empty">
              {status === "pending" ? "没有待审核的文档" : "还没有处理过的审核"}
            </div>
          ) : (
            <div className="dr-list">
              {list.items.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="dr-item"
                  onClick={() => onOpen(item.id)}
                >
                  <span className="dr-item-copy">
                    <strong>
                      {item.title}
                      <Tag size="sm" outline plain mono className="is-after">
                        v{item.version ?? 1}
                      </Tag>
                      <Tag
                        size="sm"
                        plain
                        className="is-after"
                        tone={KIND_TONES[item.kind] ?? "neutral"}
                      >
                        {KIND_TAGS[item.kind] ?? item.kind_label}
                      </Tag>
                    </strong>
                    <small>
                      {item.owner} 上传 · {formatShortTime(item.created)} 提交 ·
                      现在
                      {VISIBILITY_LABELS[item.visibility] ?? item.visibility}
                      可见{item.chunk_count ? ` · ${item.chunk_count} 段` : ""}
                      {item.request_note ? ` · 说明：${item.request_note}` : ""}
                    </small>
                  </span>
                  {status === "done" && (
                    <Tag
                      dot
                      tone={
                        item.status === "approved"
                          ? "success"
                          : item.status === "rejected"
                            ? "danger"
                            : "neutral"
                      }
                      title={item.request_note ?? item.note ?? ""}
                    >
                      {item.requested_by === item.reviewed_by &&
                      item.status === "approved"
                        ? "管理员直接上架"
                        : item.status_label}
                      {item.reviewed_by ? ` · ${item.reviewed_by}` : ""}
                    </Tag>
                  )}
                  <span className="dr-arrow">›</span>
                </button>
              ))}
            </div>
          ))}
      </section>
    </div>
  );
}
