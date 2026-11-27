import type { DocumentVisibility } from "../../../../dao/documentTypes";

export const VISIBILITY_LABELS: Record<DocumentVisibility, string> = {
  private: "仅自己",
  shared: "指定部门",
  public: "所有人",
};
