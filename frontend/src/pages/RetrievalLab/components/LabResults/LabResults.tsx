import styles from "./LabResults.module.css";
import layout from "../../RetrievalLab.module.css";
import type { LabResult } from "../../../../types/api/retrievalLab";
import Table from "../../../../components/Table/Table";

const methodNames: Record<string, string> = {
  dense: "向量",
  keyword: "关键词",
  graph: "图谱",
};

export function LabResults({
  result,
  title,
  onOpen,
}: {
  result: LabResult;
  title: string;
  onOpen: (id: string) => void;
}) {
  return (
    <section className={layout.section}>
      <h2>{title}</h2>
      <p>
        图检索{result.graph ? "开启" : "关闭"} ·{" "}
        {result.token_budget === null
          ? `基础返回上限 ${result.return_limit} 条`
          : `预算 ${result.token_budget} Token`}{" "}
        · 返回 {result.items.length} 条
      </p>
      {result.items.length === 0 ? (
        <p>未找到符合条件的原文分片。</p>
      ) : (
        <Table className={styles.results}>
          <thead>
            <tr>
              <th>排名</th>
              <th>文档</th>
              <th>召回通道</th>
              <th>摘要</th>
              <th>原文</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item, index) => (
              <tr key={item.chunk_id}>
                <td>{index + 1}</td>
                <td>{item.title}</td>
                <td>
                  {item.methods
                    .map((method) => methodNames[method] ?? method)
                    .join("、")}
                </td>
                <td>{item.summary}</td>
                <td>
                  <button
                    className="link-button"
                    onClick={() => onOpen(item.chunk_id)}
                  >
                    查看原文
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
