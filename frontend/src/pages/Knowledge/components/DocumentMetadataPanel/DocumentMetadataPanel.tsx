import Table from "../../../../components/Table/Table";
import { formatDuration } from "../../../../utils/format";
import type { DocumentStatus } from "../../../../types/api/documentTypes";
import { TableReportView } from "../TableReportView/TableReportView";
import { PARSER_NOTES } from "../TableReportView/TableReportView";
import { PARSE_STRATEGY_LABELS } from "../TableReportView/TableReportView";
import { PARSE_STRATEGY_NOTES } from "../TableReportView/TableReportView";
import { OCR_LANGUAGE_LABELS } from "../TableReportView/TableReportView";
import { CHUNKING_LABELS } from "../TableReportView/TableReportView";
import { formatHistoryDate } from "../../../../utils/formatHistoryDate";

function formatFileSize(size?: number | null) {
  if (size == null) return "未记录";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

// 汇总展示文档级文件、解析器和向量模型信息。
export function DocumentMetadataPanel({
  document,
}: {
  document: DocumentStatus;
}) {
  const metadata = document.document_metadata ?? {};
  // 解析、切分、向量化的字段都要等 worker 处理到对应阶段才写入。以前处理中也一律显示"未记录"，
  // 看起来像解析失败；现在按文档状态区分：处理中显示"处理中…"，处理失败显示"处理失败，未生成"，完成后仍为空才是"未记录"。
  const processing =
    document.status === "queued" || document.status.startsWith("processing");
  const missing = processing
    ? "处理中…"
    : document.status === "failed"
      ? "处理失败，未生成"
      : "未记录";
  // 第三项是值下面的一行解释；解析工具、解析策略、切分规则对所有分片都一样，只在这里说明，分片里不再重复。
  const rows: Array<[string, string, string?]> = [
    ["文档 ID", document.document_id],
    ["文件类型", metadata.mime_type ?? "未记录"],
    ["文件大小", formatFileSize(metadata.file_size_bytes)],
    ["SHA-256", metadata.sha256 ?? "未记录"],
    [
      "上传时间",
      document.created ? formatHistoryDate(document.created, true) : "未记录",
    ],
    [
      "解析工具",
      metadata.parser
        ? `${metadata.parser}${metadata.parser_version ? ` · ${metadata.parser_version}` : ""}`
        : missing,
      metadata.parser ? PARSER_NOTES[metadata.parser] : undefined,
    ],
    [
      "解析策略",
      metadata.parse_strategy
        ? (PARSE_STRATEGY_LABELS[metadata.parse_strategy] ??
          metadata.parse_strategy)
        : processing
          ? missing
          : "不适用 / 未记录",
      metadata.parse_strategy
        ? PARSE_STRATEGY_NOTES[metadata.parse_strategy]
        : undefined,
    ],
    [
      "表格结构识别",
      metadata.table_structure_inference == null
        ? missing
        : metadata.table_structure_inference
          ? "已启用"
          : "未启用",
    ],
    ...(metadata.parse_strategy === "hi_res"
      ? [
          [
            "OCR 语言",
            metadata.ocr_languages?.length
              ? metadata.ocr_languages
                  .map((code) => OCR_LANGUAGE_LABELS[code] ?? code)
                  .join(" + ")
              : "英文（未设置，导入时的默认值）",
            metadata.ocr_languages?.length
              ? "PDF 里没有文字层的部分（扫描件、图片）按这些语言识别；有文字层的直接取文字"
              : "这份 PDF 导入时还没设置 OCR 语言，扫描件里的中文可能识别不出；重新上传同一个文件会按中文重新识别",
          ] as [string, string, string],
        ]
      : []),
    ["页数", metadata.page_count ? String(metadata.page_count) : missing],
    [
      "解析耗时",
      metadata.parse_duration_ms != null
        ? formatDuration(metadata.parse_duration_ms)
        : missing,
    ],
    [
      "完整处理耗时",
      metadata.processing_duration_ms != null
        ? formatDuration(metadata.processing_duration_ms)
        : missing,
    ],
    [
      "切分规则",
      metadata.chunking_strategy
        ? (CHUNKING_LABELS[metadata.chunking_strategy] ??
          metadata.chunking_strategy)
        : missing,
      metadata.chunking_strategy === "heading_paragraph_sentence"
        ? "先按标题把文档分成章节，章节内把段落依次合并到长度上限，单个段落太长再按句子切开"
        : undefined,
    ],
    [
      "目标长度 / 重叠",
      metadata.chunk_size != null
        ? `${metadata.chunk_size} 字符 / ${metadata.overlap ?? 0} 字符`
        : missing,
      metadata.chunk_size != null
        ? "每片正文最多这么长，有标题路径时扣掉标题路径占的长度；和上一片重叠这么多字符，避免一句话被切断，章节的第一片不重叠"
        : undefined,
    ],
    [
      "向量模型",
      metadata.embedding_model
        ? `${metadata.embedding_model} · ${metadata.embedding_dimension ?? "?"} 维`
        : missing,
    ],
    [
      "作者",
      metadata.author ?? (processing ? missing : "未从文档元数据中识别"),
    ],
    ["作者来源", metadata.author_source ?? missing],
  ];
  // 信息项较多且说明长度不一，改用带表头的表格后，字段、值和说明能稳定对应，避免三列散排造成阅读跳跃。
  return (
    <details className="document-metadata-panel">
      <summary>文档与解析信息</summary>
      <Table
        containerProps={{ className: "document-metadata-table-wrap" }}
        className="document-metadata-table"
      >
        <thead>
          <tr>
            <th scope="col">信息项</th>
            <th scope="col">内容</th>
            <th scope="col">说明</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value, note]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="document-metadata-value">{value}</td>
              <td>
                {note ? (
                  <small>{note}</small>
                ) : (
                  <span className="document-metadata-empty">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {metadata.table_report && (
        <TableReportView report={metadata.table_report} />
      )}
      {!metadata.sha256 && (
        <p className="document-metadata-note">
          这是较早导入的文档，尚未保存文件和解析信息；重新上传处理后会记录这些信息。
        </p>
      )}
    </details>
  );
}

// Excel、CSV 的表格识别结果：每个工作表一行，列出识别到的表、表头位置；认不出表头的标橙色，提示整理后重新上传。
