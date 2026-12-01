import { RetrievalDiagnostics } from "../../../../components/RetrievalDiagnostics/RetrievalDiagnostics";
import type { RetrievalDiagnosticsProps } from "../../../../components/RetrievalDiagnostics/types";
import { StackTag } from "../StackTag/StackTag";

export function TraceRetrievalDiagnostics(props: RetrievalDiagnosticsProps) {
  return <RetrievalDiagnostics {...props} TechnologyTag={StackTag} />;
}
