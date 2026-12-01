import { useEffect, useState } from "react";
import { generateEvalPrelude } from "../../../../dao/evalDataset";
import type { EvalPreludeTurn } from "../../../../types/api/evalDataset";
import { listEvalCorpus } from "../../../../dao/evalCorpus";
import type { Source } from "../../../../types/api/chat";
import { useToast, errorText } from "../../../../components/Toast/Toast";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { HighlightedText } from "../../../../components/HighlightedText/HighlightedText";
import { PreludeTurn } from "./components/PreludeTurn/PreludeTurn";

export default function EvalPreludeEditor({
  value,
  onChange,
}: {
  value: EvalPreludeTurn[];
  onChange: (turns: EvalPreludeTurn[]) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [corpus, setCorpus] = useState<Awaited<
    ReturnType<typeof listEvalCorpus>
  > | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [sources, setSources] = useState<Record<number, Source[]>>({});
  const [original, setOriginal] = useState<Source | null>(null);
  useEffect(() => {
    let cancelled = false;
    listEvalCorpus()
      .then((data) => {
        if (!cancelled) {
          setCorpus(data);
          setPicked(
            data.items.filter((item) => !item.missing).map((item) => item.id),
          );
        }
      })
      .catch((reason) => toast("error", errorText(reason)));
    return () => {
      cancelled = true;
    };
  }, [toast]);
  function update(index: number, change: Partial<EvalPreludeTurn>) {
    setSources((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => Number(key) < index),
      ),
    );
    onChange(
      value.map((turn, i) =>
        i < index
          ? turn
          : i === index
            ? { ...turn, ...change, confirmed: false }
            : { ...turn, confirmed: false },
      ),
    );
  }
  async function answer(index: number) {
    if (!picked.length) {
      toast("error", "请先选择用于生成答案的语料");
      return;
    }
    setBusy(index);
    try {
      const result = await generateEvalPrelude(
        value[index].question,
        value.slice(0, index),
        picked,
      );
      update(index, { answer: result.answer });
      setSources((current) => ({
        ...Object.fromEntries(
          Object.entries(current).filter(([key]) => Number(key) < index),
        ),
        [index]: result.sources,
      }));
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setBusy(null);
    }
  }
  function move(index: number, offset: number) {
    const next = [...value];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(
      next.map((turn, i) =>
        i < Math.min(index, index + offset)
          ? turn
          : { ...turn, confirmed: false },
      ),
    );
    setSources({});
  }
  // 确认本轮：这一轮锁定为只读展示，后续轮次不受影响。
  function confirmTurn(index: number) {
    onChange(
      value.map((turn, i) =>
        i === index ? { ...turn, confirmed: true } : turn,
      ),
    );
  }
  // 重新编辑：解锁这一轮，本轮之后的轮次也要重新确认。
  function reopen(index: number) {
    onChange(
      value.map((turn, i) =>
        i < index ? turn : { ...turn, confirmed: false },
      ),
    );
  }
  return (
    <div className="eval-prelude-editor">
      <div className="unified-eval-prelude-heading">
        <strong>前置对话（可选）</strong>
        <small>问答确认后固定保存，评测时只运行目标问题。</small>
        <button
          type="button"
          className="secondary-button button-sm"
          disabled={value.length >= 20 || busy !== null}
          onClick={() =>
            onChange([...value, { question: "", answer: "", confirmed: false }])
          }
        >
          添加一轮
        </button>
      </div>
      {value.length > 0 && (
        <details className="eval-prelude-corpus">
          <summary>AI 回答使用的语料</summary>
          {corpus?.items
            .filter((item) => !item.missing)
            .map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  disabled={busy !== null}
                  checked={picked.includes(item.id)}
                  onChange={(e) =>
                    setPicked(
                      e.target.checked
                        ? [...picked, item.id]
                        : picked.filter((id) => id !== item.id),
                    )
                  }
                />
                {item.title}
              </label>
            ))}
        </details>
      )}
      {value.map((turn, index) => (
        <PreludeTurn
          key={index}
          value={value}
          turn={turn}
          index={index}
          busy={busy}
          update={update}
          answer={answer}
          reopen={reopen}
          confirmTurn={confirmTurn}
          move={move}
          onChange={onChange}
          setSources={setSources}
          sources={sources}
          setOriginal={setOriginal}
        />
      ))}
      {original && (
        <DetailDialog
          open
          title={`前置回答出处 · ${original.title}`}
          onClose={() => setOriginal(null)}
        >
          <HighlightedText text={original.text} />
        </DetailDialog>
      )}
    </div>
  );
}
