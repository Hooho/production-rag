import layout from "../../RetrievalLab.module.css";
import type { LabItem } from "../../../../types/api/retrievalLab";
import Table from "../../../../components/Table/Table";

export function LabComparison({
  before,
  after,
}: {
  before: LabItem[];
  after: LabItem[];
}) {
  const ranks = (items: LabItem[]) =>
    new Map(items.map((item, index) => [item.chunk_id, index + 1]));
  const oldRanks = ranks(before);
  const newRanks = ranks(after);
  const changes = [
    ...after,
    ...before.filter((item) => !newRanks.has(item.chunk_id)),
  ].filter(
    (item) => oldRanks.get(item.chunk_id) !== newRanks.get(item.chunk_id),
  );
  return (
    <section className={layout.section}>
      <h2>分片变化</h2>
      {changes.length === 0 ? (
        <p>分片及排名均未变化。</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>文档</th>
              <th>分片</th>
              <th>基准</th>
              <th>对比</th>
              <th>变化</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((item) => {
              const from = oldRanks.get(item.chunk_id);
              const to = newRanks.get(item.chunk_id);
              return (
                <tr key={item.chunk_id}>
                  <td>{item.title}</td>
                  <td>{item.chunk_id}</td>
                  <td>{from ?? "—"}</td>
                  <td>{to ?? "—"}</td>
                  <td>
                    {from === undefined
                      ? "新进入"
                      : to === undefined
                        ? "掉出"
                        : "排名变化"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </section>
  );
}
