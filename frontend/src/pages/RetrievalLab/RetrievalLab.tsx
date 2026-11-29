import { useCallback, useRef, useState } from "react";
import { runRetrievalLab } from "../../dao/retrievalLab";
import type { LabResult } from "../../types/api/retrievalLab";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../components/LoadingSkeleton/LoadingSkeleton";
import { errorText, useToast } from "../../components/Toast/Toast";
import { LabForm } from "./components/LabForm/LabForm";
import { LabOriginal } from "./components/LabOriginal/LabOriginal";
import { LabComparison } from "./components/LabComparison/LabComparison";
import { LabResults } from "./components/LabResults/LabResults";
import styles from "./RetrievalLab.module.css";

export default function RetrievalLab() {
  const [question, setQuestion] = useState("");
  const [baseline, setBaseline] = useState<LabResult | null>(null);
  const [comparison, setComparison] = useState<LabResult | null>(null);
  const [pending, setPending] = useState<"baseline" | "comparison" | null>(
    null,
  );
  const [original, setOriginal] = useState<string | null>(null);
  const running = useRef(false);
  const toast = useToast();
  const closeOriginal = useCallback(() => setOriginal(null), []);

  function changeQuestion(value: string) {
    setQuestion(value);
    setBaseline(null);
    setComparison(null);
    closeOriginal();
  }

  async function run(options?: { graph: boolean; limit?: number }) {
    if (!question.trim() || running.current || (options && !baseline)) return;
    running.current = true;
    setPending(options ? "comparison" : "baseline");
    setComparison(null);
    if (!options) setBaseline(null);
    try {
      const result = await runRetrievalLab(
        question.trim(),
        options && baseline
          ? {
              baseline: baseline.baseline,
              graph: options.graph,
              return_limit: options.limit,
            }
          : undefined,
      );
      if (options) setComparison(result);
      else setBaseline(result);
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setPending(null);
      running.current = false;
    }
  }

  return (
    <div className={styles.page}>
      <header className="topbar">
        <div>
          <h1>检索试验台</h1>
          <p>查看问题能找到哪些原文，对比不同检索配置的结果。</p>
        </div>
      </header>
      <LabForm
        question={question}
        onQuestion={changeQuestion}
        baseline={baseline}
        pending={pending}
        onBaseline={() => void run()}
        onCompare={(graph, limit) => void run({ graph, limit })}
      />
      {pending && (
        <LoadingSkeleton label="正在检索原文">
          <SkeletonBlock />
          <SkeletonBlock />
        </LoadingSkeleton>
      )}
      {comparison && baseline && (
        <LabComparison before={baseline.items} after={comparison.items} />
      )}
      {baseline && (
        <LabResults result={baseline} title="基准结果" onOpen={setOriginal} />
      )}
      {comparison && (
        <LabResults result={comparison} title="对比结果" onOpen={setOriginal} />
      )}
      {original && (
        <LabOriginal
          key={original}
          id={original}
          question={question}
          onClose={closeOriginal}
        />
      )}
    </div>
  );
}
