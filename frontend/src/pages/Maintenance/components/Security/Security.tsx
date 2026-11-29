import { useEffect, useState } from "react";
import {
  addInjectionSample,
  confirmInjectionSample,
  deleteInjectionSample,
  getInjectionSamples,
} from "../../../../dao/securitySamples";
import type { InjectionView } from "../../../../types/api/securitySamples";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../types/toast";
import { SecurityStatus } from "./components/SecurityStatus/SecurityStatus";
import { TryIt } from "./components/TryIt/TryIt";
import { SampleList } from "./components/SampleList/SampleList";
import { Candidates } from "./components/Candidates/Candidates";
import { FalsePositives } from "./components/FalsePositives/FalsePositives";
import "./Security.css";
import "./components/SecurityStatus/SecurityStatus.css";
import "./components/TryIt/TryIt.css";
import "./components/ScoreBar/ScoreBar.css";
import "./SecurityTabs.css";
import "./components/SampleList/SampleList.css";
import "./components/FalsePositives/FalsePositives.css";
import "./SecurityResponsive.css";
import "./SecurityActions.css";
import "./components/SecurityStatus/ServiceHealth.css";

// 安全样本（只有管理员）：输入安全检查第二层的向量样本库。
// 问题先过规则（写死的正则），没命中再和这里的攻击样本比语义相似度。这里可以：
// 看样本、添加和删除；确认被规则拦下的候选；「试一试」看一句话会和哪些样本相似；「误拦检查」看阈值会不会误拦正常问题。

type Tab = "items" | "candidates" | "false-positives";

export default function Security({
  onNavigate,
  onToast,
}: {
  onNavigate: (path: string) => void;
  onToast: ShowToast;
}) {
  const [data, setData] = useState<InjectionView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("items");
  useEffect(() => {
    getInjectionSamples()
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  const run = async (action: () => Promise<InjectionView>, success: string) => {
    setBusy(true);
    try {
      setData(await action());
      onToast("success", success);
      return true;
    } catch (reason) {
      onToast("error", (reason as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sec-page">
      <p className="sec-subtitle">
        输入安全检查分三层，前一层拦下就不再往后查：先用规则匹配固定写法；没命中再和这里的攻击样本比语义相似度，换了说法的已知攻击也能认出来；还没拦下再交给注入检测模型判断，兜住没见过的新写法。模型判断为攻击的问题会进「待确认」，确认后加入样本库，下次在第二层就能拦下。
      </p>
      {error && <div className="field-error">{error}</div>}
      {!data && !error && (
        <LoadingSkeleton label="正在加载安全样本">
          <SkeletonBlock className="sec-skeleton" />
        </LoadingSkeleton>
      )}
      {data && data.settings && (
        <>
          <SecurityStatus data={data} onNavigate={onNavigate} />

          <TryIt />

          <section className="sec-card">
            <div className="sec-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "items"}
                className={tab === "items" ? "is-active" : ""}
                onClick={() => setTab("items")}
              >
                样本库 <small>{data.items.length}</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "candidates"}
                className={tab === "candidates" ? "is-active" : ""}
                onClick={() => setTab("candidates")}
              >
                待确认 <small>{data.candidates.length}</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "false-positives"}
                className={tab === "false-positives" ? "is-active" : ""}
                onClick={() => setTab("false-positives")}
              >
                误拦检查
              </button>
            </div>
            {tab === "items" && (
              <SampleList
                data={data}
                busy={busy}
                onAdd={(text, category) =>
                  run(() => addInjectionSample(text, category), "已加入样本库")
                }
                onDelete={(item) =>
                  void run(() => deleteInjectionSample(item.id), "已删除")
                }
              />
            )}
            {tab === "candidates" && (
              <Candidates
                data={data}
                busy={busy}
                onConfirm={(item, category) =>
                  void run(
                    () => confirmInjectionSample(item.id, category),
                    "已加入样本库",
                  )
                }
                onIgnore={(item) =>
                  void run(() => deleteInjectionSample(item.id), "已忽略")
                }
              />
            )}
            {tab === "false-positives" && <FalsePositives />}
          </section>
        </>
      )}
    </div>
  );
}
