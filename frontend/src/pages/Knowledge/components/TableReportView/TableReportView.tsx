import type { TableReport } from "../../../../types/api/documentTypes";

export function TableReportView({ report }: { report: TableReport }) {
  const lines = report.sheets.map((sheet, index) => {
    const name = sheet.sheet ? `工作表「${sheet.sheet}」` : "表格";
    if (sheet.empty)
      return { key: index, name, text: "空工作表，已跳过", warn: false };
    if (sheet.text_only)
      return {
        key: index,
        name,
        text: "没有表格，只有文字，按普通文字处理",
        warn: false,
      };
    const tables = sheet.tables.map((table, tableIndex) => {
      const label =
        sheet.tables.length > 1
          ? `表 ${tableIndex + 1}${table.title ? `「${table.title}」` : ""}`
          : table.title
            ? `「${table.title}」`
            : "";
      const range = `第 ${table.first_row}–${table.last_row} 行，${table.rows} 行数据 × ${table.columns} 列`;
      if (table.header_depth > 0) {
        const header =
          table.header_depth > 1
            ? `表头在第 ${table.header_rows.join("、")} 行（${table.header_depth} 层）`
            : `表头在第 ${table.header_rows[0]} 行`;
        return {
          text: `${label}${label ? "：" : ""}${header}，${range}${table.confidence === "low" ? "；整张表都是文字，表头是推测的" : ""}`,
          warn: table.confidence === "low",
        };
      }
      if (table.single_column)
        return {
          text: `${label}${label ? "：" : ""}单列清单，${range}`,
          warn: false,
        };
      return {
        text: `${label}${label ? "：" : ""}没认出表头，按列字母输出（A=…；B=…），${range}`,
        warn: true,
      };
    });
    return {
      key: index,
      name,
      text: tables.map((item) => item.text).join("；"),
      warn: tables.some((item) => item.warn),
    };
  });
  const warned = lines.some((line) => line.warn);
  return (
    <div className="table-report">
      <h4>表格识别</h4>
      <ul>
        {lines.map((line) => (
          <li key={line.key} className={line.warn ? "is-warn" : ""}>
            <strong>{line.name}</strong>
            {line.text}
          </li>
        ))}
      </ul>
      {report.hidden_sheets.length > 0 && (
        <p>隐藏的工作表已跳过：{report.hidden_sheets.join("、")}</p>
      )}
      {warned && (
        <p className="is-warn">
          橙色的表没有可靠的表头，回答时可能分不清每列是什么。建议把表头整理到表格第一行、一张工作表只放一张表，再重新上传。
        </p>
      )}
    </div>
  );
}

export const PARSER_NOTES: Record<string, string> = {
  unstructured:
    "开源文档解析库 Unstructured，把 PDF、Word 拆成标题、正文、表格等一个个元素",
  spreadsheet:
    "按工作表读取表格：找出每张表和表头，每一行转成「列名：值」，按整行切分，分片记下工作表和行号",
};
export const PARSE_STRATEGY_LABELS: Record<string, string> = {
  hi_res: "高精度模式（hi_res）",
  fast: "快速模式（fast）",
  ocr_only: "纯 OCR 模式（ocr_only）",
  default: "默认模式",
};
export const PARSE_STRATEGY_NOTES: Record<string, string> = {
  hi_res: "高精度模式用版面识别模型判断标题、段落和表格，结构更准但速度慢",
  fast: "快速模式直接读取 PDF 的文字层，不做版面识别",
  ocr_only: "纯 OCR 模式把每页当图片识别文字，用于扫描件",
};
export const OCR_LANGUAGE_LABELS: Record<string, string> = {
  chi_sim: "简体中文",
  eng: "英文",
};
export const CHUNKING_LABELS: Record<string, string> = {
  heading_paragraph_sentence: "按标题 → 段落 → 句子切分",
};
// 分块页顶部：有分片缺少上下文说明时说明原因并给出"补全"按钮。
// 以前只能在处理流程里、且只有导入时记下失败数才出现按钮；说明里混进思考过程、或导入时没开开关的，没有地方补。
