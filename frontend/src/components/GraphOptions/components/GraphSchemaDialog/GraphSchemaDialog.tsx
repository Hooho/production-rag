import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import type { GraphSchema } from "../../../../types/api/graphBuild";
import Table from "../../../Table/Table";

export function GraphSchemaDialog({
  schema,
  onClose,
}: {
  schema: GraphSchema;
  onClose: () => void;
}) {
  return (
    <DetailDialog
      open
      title={`清单内容 · ${schema.name} v${schema.version}`}
      onClose={onClose}
    >
      {schema.note && <p className="graph-note">{schema.note}</p>}
      <section>
        <h4 className="graph-drawer-title">实体类型</h4>
        <Table className="graph-table">
          <thead>
            <tr>
              <th>类型</th>
              <th>说明</th>
              <th>例子</th>
            </tr>
          </thead>
          <tbody>
            {schema.entity_types.map((item) => (
              <tr key={item.name}>
                <td>{item.name}</td>
                <td>{item.description}</td>
                <td>{(item.examples ?? []).join("、")}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
      <section>
        <h4 className="graph-drawer-title">关系分类</h4>
        <p className="graph-note">关系本身用一句话描述，分类只用来筛选。</p>
        <Table className="graph-table">
          <tbody>
            {schema.relation_categories.map((item) => (
              <tr key={item.name}>
                <td>{item.name}</td>
                <td>{item.description}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
    </DetailDialog>
  );
}
