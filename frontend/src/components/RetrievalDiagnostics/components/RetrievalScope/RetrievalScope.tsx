import type { ReactNode } from "react";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import { InfoPopover } from "../../../InfoPopover/InfoPopover";

export function RetrievalScope({
  scope,
  hasGraph,
  storeLabel,
}: {
  scope: RetrievalDiagnosticsData["scope"];
  hasGraph: boolean;
  storeLabel: ReactNode;
}) {
  return scope ? (
    <div className="diag-part">
      <p className="diag-part-lead">
        <span>
          <strong>可检索 {scope.total} 份文档</strong>（每份只取当前版本）
        </span>
        <small>
          {[
            scope.own > 0 ? `自己上传 ${scope.own} 份` : "",
            scope.shared > 0
              ? `共享给我 ${scope.shared} 份${scope.groups.length > 0 ? `（${scope.groups.join("、")}）` : ""}`
              : "",
            scope.public > 0 ? `公开 ${scope.public} 份` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "没有可检索的文档"}
        </small>
        {scope.graph_versions && (
          <small>
            图检索范围：
            {scope.graph_versions.length > 0
              ? `${scope.graph_versions.length} 份文档的生效图谱（${scope.graph_versions
                  .map((item) => `${item.title} v${item.number}`)
                  .join(" · ")}）`
              : "没有建了图的文档"}
            {scope.total > scope.graph_versions.length
              ? `，另 ${scope.total - scope.graph_versions.length} 份没有建图`
              : ""}
          </small>
        )}
      </p>
      {scope.documents.length > 0 && (
        <InfoPopover
          title={`可检索文档（${scope.documents.length} 份）`}
          content={() => (
            <>
              <ul className="scope-list">
                {scope.documents.map((item) => {
                  const graphVersion = scope.graph_versions?.find(
                    (version) => version.document_id === item.document_id,
                  );
                  return (
                    <li key={item.document_id}>
                      {item.title}
                      <em>v{item.version}</em>
                      <span>
                        {item.source === "own"
                          ? "自己上传"
                          : item.source === "public"
                            ? `公开 · ${item.owner}`
                            : `共享 · ${item.owner}${item.groups.length > 0 ? ` · ${item.groups.join("、")}` : ""}`}
                      </span>
                      {scope.graph_versions && (
                        <span className="scope-graph">
                          {graphVersion
                            ? `图谱 v${graphVersion.number} 生效`
                            : "没有建图"}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {scope.total > scope.documents.length && (
                <small>只列出前 {scope.documents.length} 份</small>
              )}
            </>
          )}
        >
          <button type="button" className="link-button button-sm">
            查看文档列表
          </button>
        </InfoPopover>
      )}
      <small className="diag-part-note">
        范围由服务端按登录身份从 {storeLabel}
        查出，作为查询条件交给向量、关键词{hasGraph ? "、图检索三路" : "两路"}
        ，模型和前端都改不了
      </small>
    </div>
  ) : (
    <p className="diag-part-lead">这条记录没有保存权限范围</p>
  );
}
