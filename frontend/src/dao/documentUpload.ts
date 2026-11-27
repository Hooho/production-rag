import { request } from "./request";
import type { DocumentListing, DocumentVisibility } from "./documentTypes";
import type { UploadGraphOption } from "./graphChunkTypes";

// replaceDocumentId 指定后作为该文档的新版本上传；内容与已有版本相同时返回 status=duplicate。
// visibility 和 groups 只对新文档生效；替换为新版本时沿用原来的可见范围。
export function uploadDocument(
  file: File,
  title: string,
  replaceDocumentId?: string | null,
  versionNote?: string,
  visibility: DocumentVisibility = "private",
  groups: string[] = [],
  graph?: UploadGraphOption | null,
) {
  const form = new FormData();
  form.append("file", file);
  // 图检索：on 时处理完自动建图；新版本不传时沿用上一版的设置。
  if (graph) {
    form.append("graph", graph.enabled ? "on" : "off");
    if (graph.enabled) {
      if (graph.schema_id) form.append("graph_schema_id", graph.schema_id);
      if (graph.provider) form.append("graph_provider", graph.provider);
      if (graph.model) form.append("graph_model", graph.model);
    }
  }
  form.append("visibility", visibility);
  if (groups.length > 0) form.append("groups", groups.join(","));
  if (title.trim()) form.append("title", title.trim());
  if (replaceDocumentId) form.append("replace_document_id", replaceDocumentId);
  if (versionNote?.trim()) form.append("version_note", versionNote.trim());
  // review_pending：publish 表示提交了公开申请（普通用户选了所有人），version 表示这是公开文档的新版本，处理完要等审核。
  return request<{
    document_id: string;
    status: string;
    filename: string;
    version?: number;
    review_pending?: "publish" | "version" | null;
  }>("/documents/upload", {
    method: "POST",
    body: form,
  });
}

// 上传前查内容是否已经存在：own 是自己文档里内容完全相同的当前版本，readable 是别人上传、自己本来就能看到的。
export type ContentMatch = {
  document_id: string;
  doc_key: string;
  title: string;
  version: number;
  owner: string;
  listing?: DocumentListing;
  visibility?: DocumentVisibility;
  groups?: string[];
};
export type ContentMatches = { own: ContentMatch[]; readable: ContentMatch[] };

export function getContentMatches(sha256: string) {
  return request<ContentMatches>(`/documents/content-matches?sha256=${sha256}`);
}

// 在浏览器里算文件的 sha256（和服务端判断重复用的一致），文件不用先上传。
// 只有 https 或 localhost 才有 crypto.subtle；拿不到时返回 null，上传后服务端照样会判断重复。
export async function fileSha256(file: File) {
  if (!globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}
