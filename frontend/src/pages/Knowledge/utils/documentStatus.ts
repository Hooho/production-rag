import type {
  DocumentStatus,
  DocumentStep,
} from "../../../types/api/documentTypes";

export type DetailTab = "chunks" | "trace" | "versions" | "graph";
// 后端 STAGE_ORDER 固定为接收、解析、切分、上下文、向量、索引、完成 7 个阶段；不能用当前已返回的步骤条数当分母。
// 上传、解析、切分、上下文、向量、索引、写入校验、安全扫描、完成，共 9 步。
const DOCUMENT_PROCESS_STEP_TOTAL = 9;

// 处理进度标签。以前显示"已完成步数 / 7"，第 2 步正在跑时仍显示 1 / 7，容易被读成"还在第 1 步"；
// 现在处理中显示当前步骤序号（第 4 步进行中显示 4 / 7），失败时指出失败在哪一步，完成后显示 7 / 7。
// 完成时不按已完成步数计算：关闭 Contextual Retrieval 时不会写"生成分片上下文"这一步，按步数算只有 6 / 7。
export function documentProcessLabel(document: {
  status: string;
  steps: DocumentStep[];
}) {
  const total = DOCUMENT_PROCESS_STEP_TOTAL;
  // 知识图谱的两步（抽取实体关系、合并实体）排在「完成」之后，不算进文档处理进度，进度在「实体关系」页签里看。
  const steps = document.steps.filter((step) => step.step_order <= total);
  const failed = steps.find((step) => step.status === "failed");
  if (document.status === "failed")
    return failed ? `第 ${failed.step_order} 步失败` : "处理失败";
  const running = steps.find((step) => step.status === "running");
  // 只显示"当前步骤 / 总步数"，步骤名在下方列表里已经能看到，标签页上再写一遍太长。
  if (running) return `${running.step_order} / ${total}`;
  // worker 遇到暂时性错误会先把当前步骤记为失败、等几秒再重试，这时文档本身还在处理中，不能显示成失败。
  if (failed) return `第 ${failed.step_order} 步重试中`;
  if (
    document.status.startsWith("ready") ||
    document.status === "superseded" ||
    document.status.startsWith("review:") ||
    document.status.startsWith("staged:") ||
    document.status.startsWith("flagged:") ||
    document.status === "rejected"
  )
    return `${total} / ${total}`;
  if (document.status === "queued") return "排队中";
  const completed = steps.filter((step) => step.status === "completed").length;
  return `${completed} / ${total}`;
}

// 版本排队或处理中，或者有更新的版本还在处理，都需要继续刷新状态。
export function isDocumentBusy(document: DocumentStatus) {
  const busyStatus = (status: string) =>
    status === "queued" || status.startsWith("processing");
  if (busyStatus(document.status)) return true;
  if (document.pending && busyStatus(document.pending.status)) return true;
  if ((document.versions ?? []).some((version) => busyStatus(version.status)))
    return true;
  // 补全上下文时文档本身已经完成，只有"生成分片上下文"这一步在进行中，也要继续轮询才能看到结果。
  return (document.steps ?? []).some((step) => step.status === "running");
}

// 从列表上传时，按标题（未填标题时按文件名）查找同名文档，用于提示"作为新版本还是新文档"。
export function findSameTitle(
  documents: DocumentStatus[],
  title: string,
  file: File | null,
) {
  const name = (
    title.trim() || (file ? file.name.replace(/\.[^.]+$/, "") : "")
  ).trim();
  if (!name) return null;
  return documents.find((document) => document.title === name) ?? null;
}

// 计算文档版本的状态文案。
export function documentStatusLabel(document: {
  status: string;
  steps?: DocumentStep[];
}) {
  if (document.status === "queued") return "排队中";
  if (document.status.startsWith("processing")) {
    const current = (document.steps ?? []).find(
      (step) => step.status === "running",
    );
    return current ? `解析中 · ${current.title}` : "解析中";
  }
  if (document.status.startsWith("ready:"))
    return `已完成 · ${document.status.split(":")[1]} 段`;
  if (document.status === "failed") return "处理失败";
  if (document.status === "superseded") return "已被取代";
  // 公开文档的新版本处理完以后等管理员审核，没通过的数据已清理。
  if (document.status.startsWith("staged:"))
    return `待上架 · ${document.status.split(":")[1]} 段`;
  if (document.status.startsWith("flagged:")) return "扫描有问题，不能上架";
  if (document.status.startsWith("review:"))
    return `待管理员审核 · ${document.status.split(":")[1]} 段`;
  if (document.status === "rejected") return "审核未通过";
  return document.status;
}

// 列表里「v2 ……」那行新版本后面的说明。
export function pendingVersionHint(status: string) {
  if (status === "failed" || status === "rejected") return "，当前版本不受影响";
  if (status.startsWith("review:")) return "，管理员审核通过后替换当前版本";
  if (status.startsWith("staged:")) return "，上架后替换当前版本";
  if (status.startsWith("flagged:")) return "，需要处理，当前版本不受影响";
  return "，完成后自动替换";
}

// 文档处理状态对应的标签颜色见 tags.ts 的 documentStatusTone。

// 版本角标：当前版本、处理中的新版本或已被取代的旧版本。
export function versionBadge(document: DocumentStatus) {
  const version = `v${document.version ?? 1}`;
  if (document.is_current) return `${version} · 当前版本`;
  if (document.status === "superseded") return `${version} · 已被取代`;
  if (document.status === "failed") return `${version} · 未生效`;
  if (document.status.startsWith("review:")) return `${version} · 待审核`;
  if (document.status.startsWith("staged:")) return `${version} · 待上架`;
  if (document.status.startsWith("flagged:")) return `${version} · 扫描有问题`;
  if (document.status === "rejected") return `${version} · 审核未通过`;
  return `${version} · 尚未生效`;
}

// 从处理步骤或最终状态中读取分块数量。
export function documentChunkCount(document: DocumentStatus) {
  if (document.status.startsWith("ready:"))
    return Number(document.status.split(":")[1]) || 0;
  const step = document.steps.find((item) => item.stage === "chunking");
  return Number(step?.result?.chunk_count ?? 0) || 0;
}

// 生成分页按钮，长文档只保留当前页附近和最后一页。
export function pageNumbers(totalPages: number, currentPage: number) {
  const pages: Array<number | "ellipsis"> = [];
  if (totalPages <= 5) {
    for (let page = 1; page <= totalPages; page += 1) pages.push(page);
    return pages;
  }
  pages.push(1);
  if (currentPage > 3) pages.push("ellipsis");
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let page = start; page <= end; page += 1) pages.push(page);
  if (currentPage < totalPages - 2) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

// 文档列表首次读取时先复刻标题、工具栏和列表行；原来的空列表文案会把“还没加载完”误导成“没有文档”。
