import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import type { GraphSchemas } from "../../../../types/api/graphBuild";

export function GraphMatchingDialog({
  schemas,
  onClose,
}: {
  schemas: GraphSchemas;
  onClose: () => void;
}) {
  return (
    <DetailDialog open title="如何匹配" onClose={onClose}>
      <section>
        <h4 className="graph-drawer-title">名字规范化</h4>
        <ol className="graph-drawer-list">
          {schemas.matching.normalize.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </section>
      <section>
        <h4 className="graph-drawer-title">合并规则</h4>
        <ol className="graph-drawer-list">
          {schemas.matching.merge.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </section>
      <section>
        <h4 className="graph-drawer-title">
          系统提示词
          <small>{schemas.prompt.tag}，在「系统管理 → 提示词」里修改</small>
        </h4>
        <pre className="graph-prompt">{schemas.prompt.system}</pre>
      </section>
      <section>
        <h4 className="graph-drawer-title">
          用户消息示例<small>清单在建图时填进来</small>
        </h4>
        <pre className="graph-prompt">{schemas.prompt.example_user}</pre>
      </section>
    </DetailDialog>
  );
}
