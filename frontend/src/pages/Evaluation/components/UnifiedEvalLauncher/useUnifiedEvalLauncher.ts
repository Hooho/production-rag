import { useEffect, useState } from "react";
import {
  listEvalConfigTemplates,
  saveEvalConfigTemplate,
} from "../../../../dao/evalTemplates";
import type { EvalConfigTemplate } from "../../../../types/api/evalTemplates";
import { getEvalParamOptions } from "../../../../dao/evalRunConfig";
import type { EvalLaunchBody } from "../../../../types/api/evalRunConfig";
import { listEvalCorpus } from "../../../../dao/evalCorpus";
import { listEvalSuites } from "../../../../dao/evalSuites";
import { startEvalBatch } from "../../../../dao/evalBatches";
import type { EvalMode } from "../../../../types/api/evalAgentResults";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import { visibleParams } from "../../utils/evaluationParams";
import { empty, type Config, type Method } from "./evalLauncherConfig";

export function useUnifiedEvalLauncher({
  onStarted,
  initialTemplate,
}: {
  onStarted: (id: string) => void;
  initialTemplate?: EvalConfigTemplate | null;
}) {
  const toast = useToast();
  const [data, setData] = useState<{
    params: Awaited<ReturnType<typeof getEvalParamOptions>>;
    corpus: Awaited<ReturnType<typeof listEvalCorpus>>;
    suites: Awaited<ReturnType<typeof listEvalSuites>>;
  } | null>(null);
  const [templates, setTemplates] = useState<EvalConfigTemplate[]>([]);
  const [pendingTemplate, setPendingTemplate] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [templateBusy, setTemplateBusy] = useState<string | null>(null);
  const [templateBaseline, setTemplateBaseline] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [configs, setConfigs] = useState<Config[]>([]);
  function reorder(from: number, to: number) {
    if (from === to || to < 0 || to >= configs.length) return;
    const next = [...configs];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setConfigs(next);
    setEditing((current) => {
      if (current === from) return to;
      if (from < current && current <= to) return current - 1;
      if (to <= current && current < from) return current + 1;
      return current;
    });
  }
  const [draft, setDraft] = useState<Config>(empty(0));
  const [editing, setEditing] = useState(0);
  const [source, setSource] = useState("dev");
  const [suiteIds, setSuiteIds] = useState<string[]>([]);
  const [corpusIds, setCorpusIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getEvalParamOptions(), listEvalCorpus(), listEvalSuites()])
      .then(([params, corpus, suites]) => {
        if (!cancelled) {
          setData({ params, corpus, suites });
          if (!initialTemplate)
            setCorpusIds(
              corpus.items
                .filter((item) => !item.missing)
                .map((item) => item.id),
            );
        }
      })
      .catch((reason) => {
        if (!cancelled) {
          setLoadError(true);
          toast("error", errorText(reason));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [toast, reload]);
  useEffect(() => {
    listEvalConfigTemplates()
      .then((result) => setTemplates(result.items))
      .catch((reason) => toast("error", errorText(reason)));
  }, [toast]);
  useEffect(() => {
    if (initialTemplate && data) applyTemplate(initialTemplate);
  }, [initialTemplate, data]);
  function applyTemplate(template: EvalConfigTemplate) {
    const c = template.config;
    if (template.issues?.length)
      toast("error", `模板需要修正：${template.issues.join("；")}`);
    if (data) {
      const invalidCorpus = (c.corpus_ids ?? []).filter(
        (id) =>
          !data.corpus.items.some((item) => item.id === id && !item.missing),
      );
      const invalidSuites = (c.suite_ids ?? []).filter(
        (id) => !data.suites.items.some((item) => item.id === id),
      );
      if (invalidCorpus.length || invalidSuites.length) {
        toast("error", "模板中的题集或语料已失效，请重新选择并更新配置模板");
      }
    }
    setPendingTemplate(null);
    const next: Config = {
      label: template.name,
      kind: c.kind === "generation" ? "generation" : "retrieval",
      mode: c.mode,
      methods: c.methods,
      params: c.params ?? {},
    };
    setDraft(next);
    setTemplateId(template.id);
    if (editing === 0 || configs.length === 0) {
      setSource(c.suite_ids?.length ? "suite" : (c.split ?? "dev"));
      setSuiteIds(c.suite_ids ?? []);
      setCorpusIds(c.corpus_ids ?? []);
    } else toast("success", "已加载执行配置；题目和语料沿用第一组");
    setTemplateBaseline(
      JSON.stringify({
        draft: next,
        source:
          editing === 0 || !configs.length
            ? c.suite_ids?.length
              ? "suite"
              : (c.split ?? "dev")
            : source,
        suiteIds:
          editing === 0 || !configs.length ? (c.suite_ids ?? []) : suiteIds,
        corpusIds:
          editing === 0 || !configs.length ? (c.corpus_ids ?? []) : corpusIds,
      }),
    );
  }
  async function persistTemplate(update: boolean) {
    if (
      !draft.label.trim() ||
      !draft.methods.length ||
      !corpusIds.length ||
      (source === "suite" && !suiteIds.length)
    ) {
      toast("error", "请填写名称、检索方式、题集和语料");
      return;
    }
    setTemplateBusy(update ? "update" : "save");
    try {
      const result = await saveEvalConfigTemplate(
        draft.label.trim(),
        {
          version: 2,
          label: draft.label,
          kind: draft.kind,
          mode: draft.mode,
          modes: [draft.mode],
          methods: draft.methods,
          split: source === "suite" ? "all" : source,
          suite_ids: source === "suite" ? suiteIds : [],
          corpus_ids: corpusIds,
          params: draft.params,
        },
        update ? templateId : undefined,
      );
      setTemplates((await listEvalConfigTemplates()).items);
      setTemplateId(result.id);
      setTemplateBaseline(
        JSON.stringify({ draft, source, suiteIds, corpusIds }),
      );
      toast("success", update ? "配置模板已更新" : "配置模板已保存");
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setTemplateBusy(null);
    }
  }
  const dirty =
    JSON.stringify(draft) !==
    JSON.stringify(configs[editing] ?? empty(editing));
  const sharedDisabled = editing !== 0 && configs.length > 0;
  function save() {
    if (!draft.label.trim() || !draft.methods.length) {
      toast("error", "请填写配置名称并至少选择一种检索方式");
      return;
    }
    const next = [...configs];
    next[editing] = { ...draft, label: draft.label.trim() };
    setConfigs(next);
    // 保存完就把表单重置：接着填下一组，不再停在刚存好的这一份上。
    // 最多 4 组，存满后就留在最后一份上。
    if (next.length < 4) {
      setEditing(next.length);
      setDraft(empty(next.length));
      setTemplateId("");
      setTemplateBaseline("");
    } else {
      setEditing(editing);
      setDraft(next[editing]);
    }
  }
  async function launch() {
    if (!data || !configs.length) {
      toast("error", "请先将当前配置加入本次运行");
      return;
    }
    if (!corpusIds.length || (source === "suite" && !suiteIds.length)) {
      toast("error", "请选择题集和评测语料");
      return;
    }
    if (configs.some((config) => config.methods.includes("graph"))) {
      const missing = data.corpus.items.filter(
        (item) => corpusIds.includes(item.id) && !item.graph_ready,
      );
      if (missing.length) {
        toast(
          "error",
          `请先为这些文档建立生效图谱，或取消图检索：${missing.map((item) => item.title).join("、")}`,
        );
        return;
      }
    }
    setBusy(true);
    try {
      const bodies: (EvalLaunchBody & {
        version: 2;
        mode: EvalMode;
        methods: Method[];
      })[] = configs.map((config) => ({
        version: 2,
        label: config.label,
        kind: config.kind,
        mode: config.mode,
        modes: [config.mode],
        methods: config.methods,
        split: source === "suite" ? "all" : source,
        suite_ids: source === "suite" ? suiteIds : [],
        corpus_ids: corpusIds,
        params: visibleParams(
          config.params,
          data.params,
          ["common", config.mode],
          config.kind === "generation",
        ),
      }));
      const result = await startEvalBatch("", bodies);
      toast("success", `${configs.length} 组配置已提交，将依次排队运行`);
      onStarted(result.id);
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  return {
    applyTemplate,
    busy,
    configs,
    corpusIds,
    data,
    dirty,
    draft,
    dragging,
    editing,
    launch,
    loadError,
    loading,
    pendingTemplate,
    persistTemplate,
    reorder,
    save,
    setConfigs,
    setCorpusIds,
    setDraft,
    setDragging,
    setEditing,
    setPendingTemplate,
    setReload,
    setSource,
    setSuiteIds,
    setTemplateBaseline,
    setTemplateId,
    sharedDisabled,
    source,
    suiteIds,
    templateBaseline,
    templateBusy,
    templateId,
    templates,
  };
}
export type LoadedEvalLauncher = ReturnType<typeof useUnifiedEvalLauncher> & {
  data: NonNullable<ReturnType<typeof useUnifiedEvalLauncher>["data"]>;
};
