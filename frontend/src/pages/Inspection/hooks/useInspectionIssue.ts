import { useEffect, useState } from "react";
import {
  verifyInspectionIssue,
  getInspectionIssue,
  updateInspectionIssue,
} from "../../../dao/inspection";
import type {
  InspectionCloseReason,
  InspectionFixType,
  InspectionIssueFull,
} from "../../../types/api/inspection";
import type { ShowToast } from "../../../types/toast";

export function useInspectionIssue({
  issueId,
  onChanged,
  onToast,
}: {
  issueId: string;
  onChanged: (issue: InspectionIssueFull) => void;
  onToast: ShowToast;
}) {
  const [issue, setIssue] = useState<InspectionIssueFull | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getInspectionIssue(issueId)
      .then((value) => {
        if (cancelled) return;
        setIssue(value);
        setNote(value.note ?? "");
      })
      .catch((reason: Error) => onToast("error", reason.message));
    return () => {
      cancelled = true;
    };
  }, [issueId]);

  // 重新检索：按提问人现在的权限重跑检索，结果直接写回问题，状态可能随之改变。
  const [verifying, setVerifying] = useState(false);
  async function verify() {
    if (!issue) return;
    setVerifying(true);
    try {
      const value = await verifyInspectionIssue(issue.id);
      setIssue(value);
      const result = value.verify_result ?? {};
      if (issue.kind === "parse_quality") {
        if (value.status === "resolved")
          onToast("success", "检查通过：当前版本解析正常，已自动标为已解决");
        else
          onToast(
            "error",
            value.detail.problems?.length
              ? `仍有问题：${value.detail.problems.map((item) => item.label).join("、")}`
              : "已重新检查",
          );
        onChanged(value);
        return;
      }
      if (issue.kind === "system_error") {
        if (result.system_resolved)
          onToast("success", "已恢复：重新提问正常回答了，已自动标为已解决");
        else
          onToast(
            "error",
            value.detail.recheck?.message
              ? `${value.detail.recheck.message}，问题保持打开`
              : "重新提问后仍未恢复",
          );
        onChanged(value);
        return;
      }
      if (result.verified || result.auto_resolved)
        onToast("success", "验证通过：问题现在都能处理了，已自动标为已解决");
      else if (result.verification_failed)
        onToast("error", "验证未通过：仍有问题没解决，已重新打开");
      else if (result.recheck_resolved)
        onToast(
          "success",
          "权限已放开：提问人现在能检索到资料，已自动标为已解决",
        );
      else if (result.recheck_reopened)
        onToast(
          "error",
          "当初那份资料已经找不到了，保密的理由不成立，已重新打开",
        );
      else
        onToast(
          "success",
          `已重新检索，诊断结论：${value.detail.diagnosis?.label ?? "无法判断"}`,
        );
      onChanged(value);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setVerifying(false);
    }
  }

  // 标记"无需处理"前先选原因、标记"已处理"前先选修复方式，默认选中系统推测的一项。
  const [picking, setPicking] = useState<"ignored" | "handled" | "eval" | null>(
    null,
  );
  const [closeReason, setCloseReason] =
    useState<InspectionCloseReason>("other");
  const [fixType, setFixType] = useState<InspectionFixType>("other");

  async function save(
    status?: "open" | "handled" | "ignored",
    choice?: {
      close_reason?: InspectionCloseReason;
      fix_type?: InspectionFixType;
    },
  ) {
    if (!issue) return;
    setBusy(true);
    try {
      const value = await updateInspectionIssue(issue.id, {
        status,
        note,
        ...choice,
      });
      setPicking(null);
      setIssue(value);
      onToast(
        "success",
        status ? `已标记为${value.status_label}` : "备注已保存",
      );
      onChanged(value);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return {
    issue,
    setIssue,
    note,
    setNote,
    busy,
    verifying,
    verify,
    picking,
    setPicking,
    closeReason,
    setCloseReason,
    fixType,
    setFixType,
    save,
  };
}
