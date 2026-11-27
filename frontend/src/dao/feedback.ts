import { request } from "./request";

// 点踩原因，与后端 FEEDBACK_REASONS 保持一致。
export type FeedbackReason =
  | "wrong"
  | "incomplete"
  | "missed"
  | "citation"
  | "other";
export type FeedbackRecord = {
  request_id: string;
  rating: 1 | -1;
  reason: FeedbackReason | null;
  reason_label?: string | null;
  comment: string | null;
  created: string;
  updated: string;
};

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
