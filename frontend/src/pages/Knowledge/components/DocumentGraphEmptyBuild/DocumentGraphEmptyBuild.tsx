export function DocumentGraphEmptyBuild({
  autoBuild,
  processed,
  canManage,
  canStart,
  onStart,
}: {
  autoBuild: boolean;
  processed: boolean;
  canManage: boolean;
  canStart: boolean;
  onStart: () => void;
}) {
  return (
    <div className="document-panel-empty">
      <p>这个版本还没有建过图。</p>
      <p className="graph-note">
        建图会让模型逐片抽出实体和关系，再和其他文档里的同一个实体合并。只影响「实体关系」和「知识图谱」页面，不影响问答和评测。
        {autoBuild ? "这份文档上传时开启了图检索，处理完会自动建图。" : ""}
      </p>
      {canStart ? (
        <button className="primary-button" onClick={onStart}>
          建图
        </button>
      ) : !processed ? (
        <p className="graph-note">文档处理完成后才能建图。</p>
      ) : !canManage ? (
        <p className="graph-note">只有上传者和管理员可以建图。</p>
      ) : null}
    </div>
  );
}
