type ExperimentRow = Record<string, unknown>;
const mergeMethods: Record<string, string> = {
  exact: "同名匹配",
  normalized: "规范化匹配",
  canonical: "标准名匹配",
  alias: "别名匹配",
  new: "新实体",
};
function ResultTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <div className="gx-table">
      <h4>
        {title} · {rows.length}
      </h4>
      {rows.length ? (
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="graph-note">无</p>
      )}
    </div>
  );
}
export function StepOutput({
  value,
  stage,
  onSource,
}: {
  value: unknown;
  stage: number;
  onSource: (entity: string, evidence: string) => void;
}) {
  if (!value || typeof value !== "object") return null;
  const data = value as ExperimentRow;
  const result = (data.result ?? data) as ExperimentRow;
  const rows = (key: string): ExperimentRow[] =>
    Array.isArray(result[key]) ? (result[key] as ExperimentRow[]) : [];
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const source = (row: ExperimentRow) => (
    <button
      className="link-button button-sm"
      onClick={() => onSource(text(row.name ?? row.source), text(row.evidence))}
    >
      原文
    </button>
  );
  const relations = () => (
    <ResultTable
      title={stage === 0 ? "抽取关系" : "最终关系"}
      columns={["起点 → 关系类型 → 终点", "关系描述", "原文引用", "操作"]}
      rows={rows("relations").map((row) => [
        `${text(row.source)} → ${text(row.category)} → ${text(row.target)}`,
        text(row.description) || "—",
        text(row.evidence) || "—",
        source(row),
      ])}
    />
  );
  if (stage === 1) {
    const mentions = rows("mentions");
    const merges = rows("merges");
    const scopes: Record<string, string> = {
      new: "本次新建",
      document: "本段实体",
      global: "已有图谱实体",
    };
    return (
      <ResultTable
        title="实体合并过程"
        columns={["原实体", "类型", "合并到", "处理方式", "匹配范围", "操作"]}
        rows={mentions.map((row) => {
          const merge = merges.find((item) => item.mention_id === row.id);
          const detail = (merge?.detail ?? {}) as ExperimentRow;
          const method = text(row.resolve_method);
          return [
            text(row.name),
            text(row.type),
            text(row.resolved_name ?? row.canonical ?? row.name),
            mergeMethods[method] ?? method,
            scopes[text(detail.scope)] ?? "—",
            source(row),
          ];
        })}
      />
    );
  }
  const entities = rows("entities");
  const finalEntities =
    stage === 2
      ? [
          ...new Map(
            entities.map((row, index) => [row.entity_id ?? index, row]),
          ).values(),
        ]
      : entities;
  return (
    <>
      <ResultTable
        title={stage === 0 ? "抽取实体" : "最终实体"}
        columns={
          stage === 0
            ? ["实体名称", "标准名", "实体类型", "描述", "操作"]
            : ["实体名称", "实体类型", "描述", "操作"]
        }
        rows={finalEntities.map((row) =>
          stage === 0
            ? [
                text(row.name),
                text(row.canonical) || text(row.name),
                text(row.type),
                text(row.description) || "—",
                source(row),
              ]
            : [
                text(row.resolved_name ?? row.canonical ?? row.name),
                text(row.type),
                text(row.description) || "—",
                source(row),
              ],
        )}
      />
      {relations()}
      {stage === 0 && rows("dropped").length > 0 && (
        <ResultTable
          title="丢弃内容"
          columns={["内容类型", "原始内容", "丢弃原因"]}
          rows={rows("dropped").map((row) => [
            row.kind === "entity" ? "实体" : "关系",
            JSON.stringify(row.item),
            text(row.reason),
          ])}
        />
      )}
    </>
  );
}
