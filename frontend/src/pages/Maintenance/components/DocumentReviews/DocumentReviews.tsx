import type { ShowToast } from "../../../../components/Toast/Toast";
import { ReviewList } from "./components/ReviewList/ReviewList";
import { ReviewDetail } from "./components/ReviewDetail/ReviewDetail";
import "./DocumentReviews.css";
import "./components/ReviewList/ReviewList.css";
import "./components/ReviewDetail/ReviewDetail.css";
import "./components/ReviewChunks/ReviewChunks.css";
import "./components/ReviewActions/ReviewActions.css";

// 文档审核（只有管理员）：普通用户申请公开、公开文档上传的新版本都在这里审核，通过后才对所有人生效。
// 公开文档会进入所有人的检索结果，里面藏的注入指令会影响所有人，所以要看过内容再通过。
// 详情列出分片正文和注入规则的检查结果；规则只认常见写法，没命中不代表安全，还是要看一遍正文。

// reviewId 为空时显示列表，点一条进入详情页（/maintenance/reviews/<id>），详情页可以返回列表。
export default function DocumentReviews({
  reviewId,
  onNavigate,
  onToast,
}: {
  reviewId: string | null;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
}) {
  if (reviewId) {
    return (
      <div className="dr-page">
        <button
          type="button"
          className="dr-back"
          onClick={() => onNavigate("/maintenance/reviews")}
        >
          ‹ 返回审核列表
        </button>
        <ReviewDetail
          key={reviewId}
          reviewId={reviewId}
          onToast={onToast}
          onDecided={async () => onNavigate("/maintenance/reviews")}
        />
      </div>
    );
  }
  return (
    <ReviewList
      onOpen={(id) =>
        onNavigate(`/maintenance/reviews/${encodeURIComponent(id)}`)
      }
    />
  );
}
