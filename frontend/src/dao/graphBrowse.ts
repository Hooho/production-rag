import type {
  GraphView,
  GraphVersion,
  DocumentGraphData,
  GraphEntityDetail,
  GraphOverview,
  GraphRelationDetail,
} from "../types/api/graphBrowse";
import { request } from "./request";
import { graphQuery } from "./graphQuery";

export function getDocumentGraph(
  documentId: string,
  params: {
    view: GraphView;
    page?: number;
    q?: string;
    type?: string | null;
    category?: string | null;
    focus?: string[];
    center?: string | null;
    limit?: number;
    version?: string | null;
  },
) {
  return request<DocumentGraphData>(
    `/documents/${documentId}/graph${graphQuery({
      view: params.view,
      page: params.page,
      q: params.q,
      type: params.type,
      category: params.category,
      focus: params.focus?.join(","),
      center: params.center,
      limit: params.limit,
      version: params.version,
    })}`,
  );
}

export function activateGraphVersion(documentId: string, versionId: string) {
  return request<{ versions: GraphVersion[] }>(
    `/documents/${documentId}/graph/versions/${versionId}/activate`,
    { method: "POST" },
  );
}

export function noteGraphVersion(
  documentId: string,
  versionId: string,
  note: string,
) {
  return request<{ ok: boolean }>(
    `/documents/${documentId}/graph/versions/${versionId}/note`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    },
  );
}

export function getGraphEntity(
  entityId: string,
  documentId?: string | null,
  version?: string | null,
) {
  return request<GraphEntityDetail>(
    `/graph/entities/${entityId}${graphQuery({ document_id: documentId, version: documentId ? version : null })}`,
  );
}

export function getGraphRelations(
  sourceId: string,
  targetId: string,
  documentId?: string | null,
  category?: string | null,
  version?: string | null,
) {
  return request<{ items: GraphRelationDetail[] }>(
    `/graph/relations${graphQuery({ source_id: sourceId, target_id: targetId, document_id: documentId, category, version: documentId ? version : null })}`,
  );
}

export function getGraphOverview(params: {
  document_id?: string | null;
  type?: string | null;
  category?: string | null;
  q?: string;
  focus?: string[];
  center?: string | null;
  limit?: number;
}) {
  return request<GraphOverview>(
    `/graph/overview${graphQuery({ ...params, focus: params.focus?.join(",") })}`,
  );
}
