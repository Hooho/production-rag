import type { DocumentListing, DocumentVisibility } from "./documentTypes";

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
