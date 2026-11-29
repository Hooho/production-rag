import { empty } from "../../evalLauncherConfig";
import type { LoadedEvalLauncher } from "../../useUnifiedEvalLauncher";

export function EvalTemplatePicker({ model }: { model: LoadedEvalLauncher }) {
  const {
    data,
    pendingTemplate,
    templateId,
    templateBusy,
    templateBaseline,
    draft,
    source,
    suiteIds,
    corpusIds,
    editing,
    templates,
    applyTemplate,
    setPendingTemplate,
    setTemplateId,
    setDraft,
    setTemplateBaseline,
    setSuiteIds,
    setCorpusIds,
  } = model;
  return (
    <div className="unified-eval-row">
      <span>选择配置模板</span>
      <div className="unified-eval-options">
        <select
          aria-label="选择配置模板"
          value={pendingTemplate ?? templateId}
          disabled={templateBusy !== null}
          onChange={(event) => {
            const id = event.target.value;
            if (
              (templateId &&
                templateBaseline !==
                  JSON.stringify({ draft, source, suiteIds, corpusIds })) ||
              (!templateId &&
                (JSON.stringify(draft) !== JSON.stringify(empty(editing)) ||
                  source !== "dev" ||
                  suiteIds.length > 0 ||
                  JSON.stringify(corpusIds) !==
                    JSON.stringify(
                      data.corpus.items
                        .filter((item) => !item.missing)
                        .map((item) => item.id),
                    )))
            ) {
              setPendingTemplate(id);
              return;
            }
            const template = templates.find((item) => item.id === id);
            if (template) applyTemplate(template);
            else {
              setTemplateId("");
              setDraft(empty(editing));
              setTemplateBaseline("");
            }
          }}
        >
          <option value="">新建配置模板</option>
          {templates.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {pendingTemplate !== null && (
          <>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                const template = templates.find(
                  (item) => item.id === pendingTemplate,
                );
                if (template) applyTemplate(template);
                else {
                  setTemplateId("");
                  setDraft(empty(editing));
                  setPendingTemplate(null);
                }
              }}
            >
              加载选中模板
            </button>
            <button
              type="button"
              className="link-button"
              onClick={() => setPendingTemplate(null)}
            >
              取消切换
            </button>
          </>
        )}

        {(suiteIds.some(
          (id) => !data.suites.items.some((item) => item.id === id),
        ) ||
          corpusIds.some(
            (id) =>
              !data.corpus.items.some(
                (item) => item.id === id && !item.missing,
              ),
          )) && (
          <>
            <small>存在失效的题集或语料选择</small>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setSuiteIds((ids) =>
                  ids.filter((id) =>
                    data.suites.items.some((item) => item.id === id),
                  ),
                );
                setCorpusIds((ids) =>
                  ids.filter((id) =>
                    data.corpus.items.some(
                      (item) => item.id === id && !item.missing,
                    ),
                  ),
                );
              }}
            >
              移除失效选择
            </button>
          </>
        )}
      </div>
    </div>
  );
}
