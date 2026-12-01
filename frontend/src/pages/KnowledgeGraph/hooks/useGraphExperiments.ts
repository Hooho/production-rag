import { useEffect, useRef, useState } from "react";
import type { GraphChoice } from "../../../types/graphOptions";
import {
  createGraphExperiment,
  getGraphExperiment,
  getGraphExperimentOptions,
  listGraphExperiments,
  retryGraphExperiment,
} from "../../../dao/graphExperiments";
import type { GraphExperiment } from "../../../types/api/graphExperiments";
import { getPrompt } from "../../../dao/prompts";
import type { PromptDetail } from "../../../types/api/prompts";
import { errorText, useToast } from "../../../components/Toast/Toast";

export function useGraphExperiments() {
  const toast = useToast();
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<GraphChoice>({
    schema_id: null,
    provider: null,
    model: null,
  });
  const [prompt, setPrompt] = useState<PromptDetail | null>(null);
  const [version, setVersion] = useState("");
  const [references, setReferences] = useState<
    { id: string; title: string; number: number }[]
  >([]);
  const [reference, setReference] = useState("");
  const [history, setHistory] = useState<
    Omit<GraphExperiment, "data">[] | null
  >(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [runs, setRuns] = useState<GraphExperiment[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<{
    title: string;
    value: unknown;
  } | null>(null);
  const generation = useRef(0);
  async function refreshHistory() {
    const data = await listGraphExperiments();
    setHistory(data.items);
  }
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getPrompt("graph_extract"),
      getGraphExperimentOptions(),
      listGraphExperiments(),
    ])
      .then(([p, o, h]) => {
        if (cancelled) return;
        setPrompt(p);
        setReferences(o.references);
        setHistory(h.items);
      })
      .catch((reason) => !cancelled && toast("error", errorText(reason)));
    return () => {
      cancelled = true;
    };
  }, [toast]);
  useEffect(() => {
    const token = ++generation.current;
    setRuns([]);
    if (!selected.length) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(selected.map(getGraphExperiment))
      .then((values) => {
        if (token === generation.current) setRuns(values);
      })
      .catch((reason) => {
        if (token === generation.current) toast("error", errorText(reason));
      })
      .finally(() => {
        if (token === generation.current) setLoading(false);
      });
  }, [selected, toast]);
  const runningIds = runs
    .filter((run) => ["queued", "running"].includes(run.status))
    .map((run) => run.id)
    .join(",");
  useEffect(() => {
    if (!runningIds) return;
    let stopped = false,
      notified = false,
      inflight = false;
    const token = generation.current;
    const timer = window.setInterval(async () => {
      if (inflight) return;
      inflight = true;
      try {
        const values = await Promise.all(
          runningIds.split(",").map(getGraphExperiment),
        );
        if (stopped || token !== generation.current) return;
        setRuns((previous) =>
          previous.map(
            (run) => values.find((value) => value.id === run.id) ?? run,
          ),
        );
        await refreshHistory();
      } catch (reason) {
        if (!stopped && !notified) {
          notified = true;
          toast("error", errorText(reason));
        }
      } finally {
        inflight = false;
      }
    }, 2000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [runningIds, toast]);
  async function start() {
    setBusy("start");
    try {
      const run = await createGraphExperiment({
        text,
        schema_id: choice.schema_id,
        llm:
          choice.provider && choice.model
            ? { provider: choice.provider, model: choice.model }
            : null,
        prompt_version: version === "" ? null : Number(version),
        reference_id: reference || null,
      });
      setSelected([run.id]);
      await refreshHistory();
      toast("success", "实验已加入队列");
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setBusy(null);
    }
  }
  async function retry(id: string) {
    setBusy(id);
    try {
      const run = await retryGraphExperiment(id);
      setRuns((previous) =>
        previous.map((item) => (item.id === id ? run : item)),
      );
      await refreshHistory();
      toast("success", "已从失败步骤重试");
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setBusy(null);
    }
  }
  return {
    text,
    setText,
    choice,
    setChoice,
    prompt,
    version,
    setVersion,
    references,
    reference,
    setReference,
    history,
    selected,
    setSelected,
    runs,
    busy,
    loading,
    detail,
    setDetail,
    start,
    retry,
  };
}
export type ExperimentState = ReturnType<typeof useGraphExperiments>;
