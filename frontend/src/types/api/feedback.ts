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
