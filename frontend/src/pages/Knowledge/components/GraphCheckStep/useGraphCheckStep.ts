import { useEffect, useRef, useState } from "react";
import {
  checkAction,
  decideCheck,
  getCheckDetail,
  startCheck,
} from "../../../../dao/graphChecks";
import type {
  CheckReport,
  CheckStepName,
} from "../../../../types/api/graphChecks";
import { getLLMSettings } from "../../../../dao/modelSettings";
import type { LLMProfile } from "../../../../types/api/modelSettings";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import { GRAPH_CHECK_ACTIVE_STATUSES } from "../../utils/graphCheckOverview";

// 打开时停在哪一小步。
function defaultSub(report: CheckReport | null) {
  if (!report?.items || report.status === "scanned") return 1;
  if (["queued", "running", "stopped"].includes(report.status)) return 2;
  const decisions = report.decisions ?? {};
  const pending = report.items.filter(
    (item) =>
      report.judgments?.[item.id]?.decision?.suggest && !decisions[item.id],
  ).length;
  return pending > 0 ? 3 : 4;
}

export function useGraphCheckStep(
  documentId: string,
  step: CheckStepName,
  onChanged?: () => void,
) {
  const toast = useToast();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof getCheckDetail>
  > | null>(null);
  const [poll, setPoll] = useState(0);
  const [action, setAction] = useState<string | null>(null);
  const [sub, setSub] = useState<number | null>(null);
  const [scope, setScope] = useState<"few" | "all">("few");
  const [sample, setSample] = useState(0);
  // 检查用的模型：空 = 和建图时一样。
  const [profiles, setProfiles] = useState<LLMProfile[]>([]);
  const [provider, setProvider] = useState("");
  useEffect(() => {
    getLLMSettings()
      .then((value) => setProfiles(value?.profiles ?? []))
      .catch(() => undefined);
  }, []);
  const [now, setNow] = useState(() => Date.now());
  const busy = action !== null;
  const report = data?.report ?? null;
  const active =
    !!report && GRAPH_CHECK_ACTIVE_STATUSES.includes(report.status);

  useEffect(() => {
    let cancelled = false;
    getCheckDetail(documentId, step)
      .then((value) => !cancelled && setData(value))
      .catch((reason) => !cancelled && toast("error", errorText(reason)));
    return () => {
      cancelled = true;
    };
  }, [documentId, step, poll]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setPoll((value) => value + 1), 3000);
    return () => window.clearTimeout(timer);
  }, [active, poll]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  useEffect(() => setSub(null), [step]);
  useEffect(() => {
    if (sub === null && data) setSub(defaultSub(report));
  }, [data, sub, report]);
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !active) onChanged?.();
    wasActive.current = active;
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(
    name: string,
    task: () => Promise<unknown>,
    done?: string,
  ) {
    if (busy || !data?.build_id) return;
    setAction(name);
    try {
      await task();
      if (done) toast("success", done);
      setData(await getCheckDetail(documentId, step));
      onChanged?.();
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setAction(null);
    }
  }
  const buildId = data?.build_id ?? "";
  const canEdit = !!data?.can_confirm;
  const start = () =>
    run(
      "start",
      async () => {
        const profile = profiles.find((item) => item.provider === provider);
        await startCheck(documentId, step, buildId, {
          ...(step === "glean" ? { scope } : {}),
          ...(step === "relation" && sample > 0 ? { sample } : {}),
          ...(profile
            ? { llm: { provider: profile.provider, model: profile.model } }
            : {}),
        });
        setSub(1);
      },
      "已开始找可疑项（不调用模型），找完会列出来",
    );
  const act = (
    name: "judge" | "stop" | "write" | "skip" | "retry-failed" | "rejudge",
    done: string,
  ) => run(name, () => checkAction(documentId, step, name, buildId), done);
  const decide = (
    ids: string[],
    decision: "accept" | "reject" | null,
    edit?: Record<string, unknown> | null,
  ) =>
    run(`decide:${ids.join(",")}:${decision}`, () =>
      decideCheck(documentId, step, buildId, ids, decision, edit),
    );

  return {
    data,
    report,
    now,
    busy,
    action,
    sub,
    setSub,
    scope,
    setScope,
    sample,
    setSample,
    profiles,
    provider,
    setProvider,
    canEdit,
    start,
    act,
    decide,
  };
}
