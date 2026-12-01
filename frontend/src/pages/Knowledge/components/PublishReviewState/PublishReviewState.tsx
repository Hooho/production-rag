import { formatShortTime } from "../../../../utils/format";
import type { Group } from "../../../../types/api/users";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { visibilityLabel } from "../../utils/visibility";

export function PublishReviewNote({
  document,
  isAdmin,
  allGroups,
  busy,
  onWithdraw,
}: {
  document: DocumentStatus;
  isAdmin: boolean;
  allGroups: Group[];
  busy: boolean;
  onWithdraw: () => void;
}) {
  return (
    <>
      <InjectionScanNote document={document} isAdmin={isAdmin} />
      <PublishReviewState
        document={document}
        isAdmin={isAdmin}
        allGroups={allGroups}
        busy={busy}
        onWithdraw={onWithdraw}
      />
    </>
  );
}

// 导入时注入扫描发现可疑内容：提醒上传者。仅自己可见只提示；共享给部门或公开时要管理员审核。
function InjectionScanNote({
  document,
  isAdmin,
}: {
  document: DocumentStatus;
  isAdmin: boolean;
}) {
  const scan = document.document_metadata?.injection_scan;
  if (!scan || scan.rule_hits + scan.model_hits === 0) return null;
  const where = [...new Set(scan.hits.map((hit) => hit.position))]
    .slice(0, 5)
    .map((position) => `第 ${position} 片`)
    .join("、");
  const effect = isAdmin
    ? ""
    : document.visibility === "private"
      ? "现在只有你能看到，不影响别人；有这些内容时不能共享给部门，申请公开时管理员会看到。"
      : "共享或公开前需要管理员审核。";
  return (
    <p className="permission-review is-rejected">
      导入时检测到疑似注入指令（规则命中 {scan.rule_hits} 处，模型命中{" "}
      {scan.model_hits} 处，在{where}）。{effect}
    </p>
  );
}

function PublishReviewState({
  document,
  isAdmin,
  allGroups,
  busy,
  onWithdraw,
}: {
  document: DocumentStatus;
  isAdmin: boolean;
  allGroups: Group[];
  busy: boolean;
  onWithdraw: () => void;
}) {
  const review = document.publish_review;
  if (review?.status === "pending") {
    return (
      <p className="permission-review is-pending">
        已申请公开，等待管理员审核（{formatShortTime(review.created)}{" "}
        提交）。审核通过前保持「
        {visibilityLabel(document.visibility, document.groups, allGroups)}」。
        <button
          type="button"
          className="link-text"
          disabled={busy}
          onClick={onWithdraw}
        >
          撤回申请
        </button>
      </p>
    );
  }
  if (review?.status === "rejected") {
    return (
      <p className="permission-review is-rejected">
        公开申请没有通过：{review.note || "没有填写原因"}（
        {review.reviewed_by ?? "管理员"} · {formatShortTime(review.reviewed)}
        ）。修改内容后可以重新申请。
      </p>
    );
  }
  if (document.visibility === "public" && !isAdmin) {
    return (
      <p className="permission-review">
        这是公开文档，上传新版本后要管理员审核通过才会替换当前版本。
      </p>
    );
  }
  return null;
}

// 展示 Worker 持久化的文档处理阶段和每一步结果。
// 处理进度只在“处理流程”标签页上显示一次；以前内容区还有面板标题和组件自带标题两处进度，
// 三处分母算法不同（1/2 与 1/7 同时出现），看起来像三个不同的流程。
// 文档处理步骤结果里一个字段的显示文字。
