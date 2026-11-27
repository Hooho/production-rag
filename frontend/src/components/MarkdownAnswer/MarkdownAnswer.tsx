import { useEffect, useState, type ReactNode } from "react";
import Table from "../Table/Table";
import styles from "./MarkdownAnswer.module.css";

// 将回答中的常用 Markdown 语法转换成安全的 React 节点，避免把 Markdown 原文直接展示给用户。
function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g,
  );
  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**"))
      return <strong key={index}>{token.slice(2, -2)}</strong>;
    if (token.startsWith("`") && token.endsWith("`"))
      return <code key={index}>{token.slice(1, -1)}</code>;
    if (token.startsWith("*") && token.endsWith("*"))
      return <em key={index}>{token.slice(1, -1)}</em>;
    const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link)
      return (
        <a key={index} href={link[2]} target="_blank" rel="noreferrer">
          {link[1]}
        </a>
      );
    return token;
  });
}

// 按段落、标题和列表拆分回答，支持当前回答模型实际使用的常见 Markdown 格式。
// 推理模型把思考过程放在 <think>…</think> 里，以前原样显示在回答开头，和正式回答混在一起。
// 这里把思考过程放进"模型思考过程"折叠块，正文照常渲染。
// 生成过程中（streaming）折叠块展开，能看到模型正在想什么；以前一开始就收起，思考阶段的几十秒里什么都看不到。
// 回答完成后收起，只留正式回答；用户在生成过程中手动收起也照办。
export function MarkdownAnswer({
  content,
  streaming = false,
}: {
  content: string;
  streaming?: boolean;
}) {
  const [open, setOpen] = useState(streaming);
  useEffect(() => {
    setOpen(streaming);
  }, [streaming]);
  const match = content.match(/<think>([\s\S]*?)(<\/think>|$)/);
  if (!match) return <MarkdownBody content={content} />;
  const thinking = match[1].trim();
  const answer = (
    content.slice(0, match.index) +
    content.slice((match.index ?? 0) + match[0].length)
  ).trim();
  return (
    <>
      {thinking && (
        <details
          className={styles.thinking}
          open={open}
          onToggle={(event) => setOpen(event.currentTarget.open)}
        >
          <summary>
            模型思考过程{streaming && !match[2] ? "（思考中…）" : ""}
          </summary>
          <p>{thinking}</p>
        </details>
      )}
      <MarkdownBody content={answer} />
    </>
  );
}

// Markdown 表格的一行：去掉两端的竖线后按竖线拆成单元格（\| 是单元格里的竖线，不拆）。
function tableCells(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

function MarkdownBody({ content }: { content: string }) {
  const blocks: ReactNode[] = [];
  const lines = content.split(/\r?\n/);
  let paragraph: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let listItems: string[] = [];
  // 表格：表头一行 + 分隔行（|---|---|）+ 数据行。以前不认表格，各行被当成一段拼在一起，满屏都是竖线。
  let tableLines: string[] = [];

  function flushTable() {
    if (tableLines.length === 0) return;
    if (tableLines.length >= 2 && TABLE_DIVIDER.test(tableLines[1])) {
      const header = tableCells(tableLines[0]);
      const aligns = tableCells(tableLines[1]).map((cell) =>
        cell.endsWith(":")
          ? cell.startsWith(":")
            ? "center"
            : "right"
          : "left",
      ) as Array<"left" | "center" | "right">;
      const rows = tableLines.slice(2).map(tableCells);
      blocks.push(
        <div className="answer-table" key={`table-${blocks.length}`}>
          <Table>
            <thead>
              <tr>
                {header.map((cell, index) => (
                  <th
                    key={index}
                    style={{ textAlign: aligns[index] ?? "left" }}
                  >
                    {renderInlineMarkdown(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {header.map((_, index) => (
                    <td
                      key={index}
                      style={{ textAlign: aligns[index] ?? "left" }}
                    >
                      {renderInlineMarkdown(row[index] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </div>,
      );
    } else {
      // 只有竖线、没有分隔行的不是表格（或者生成到一半还没输出分隔行），按普通文字显示。
      for (const line of tableLines)
        blocks.push(
          <p key={`paragraph-${blocks.length}`}>
            {renderInlineMarkdown(line.trim())}
          </p>,
        );
    }
    tableLines = [];
  }

  function flushParagraph() {
    if (paragraph.length === 0) return;
    blocks.push(
      <p key={`paragraph-${blocks.length}`}>
        {renderInlineMarkdown(paragraph.join(" "))}
      </p>,
    );
    paragraph = [];
  }

  function flushList() {
    if (!listType || listItems.length === 0) return;
    const items = listItems.map((item, index) => (
      <li key={index}>{renderInlineMarkdown(item)}</li>
    ));
    blocks.push(
      listType === "ol" ? (
        <ol key={`list-${blocks.length}`}>{items}</ol>
      ) : (
        <ul key={`list-${blocks.length}`}>{items}</ul>
      ),
    );
    listType = null;
    listItems = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (
      TABLE_ROW.test(line) ||
      (tableLines.length === 1 && TABLE_DIVIDER.test(line))
    ) {
      flushParagraph();
      flushList();
      tableLines.push(line);
      continue;
    }
    flushTable();
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading =
      line.match(/^#{1,3}\s+(.+)$/) ?? line.match(/^\*\*(.+)\*\*$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push(
        <p className="answer-heading" key={`heading-${blocks.length}`}>
          <strong>{renderInlineMarkdown(heading[1])}</strong>
        </p>,
      );
      continue;
    }
    const orderedItem = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const unorderedItem = line.match(/^\s*[-*]\s+(.+)$/);
    if (orderedItem || unorderedItem) {
      flushParagraph();
      const nextType = orderedItem ? "ol" : "ul";
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push((orderedItem ?? unorderedItem)?.[1] ?? "");
      continue;
    }
    const quote = line.match(/^>\s*(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push(
        <blockquote key={`quote-${blocks.length}`}>
          {renderInlineMarkdown(quote[1])}
        </blockquote>,
      );
      continue;
    }
    paragraph.push(line.trim());
  }
  flushTable();
  flushParagraph();
  flushList();
  return <>{blocks}</>;
}
