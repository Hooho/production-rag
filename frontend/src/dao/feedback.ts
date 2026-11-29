import type { FeedbackReason, FeedbackRecord } from "../types/api/feedback";
import { request } from "./request";

// 提交或修改对一次回答的反馈，重复提交覆盖上一次。
export function submitFeedback(payload: {
  request_id: string;
  rating: 1 | -1;
  reason?: FeedbackReason | null;
  comment?: string | null;
}) {
  return request<FeedbackRecord>("/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
