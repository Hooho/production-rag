import { GraphOptions } from "../../../../components/GraphOptions/GraphOptions";
import type { ExperimentState } from "../../hooks/useGraphExperiments";

export function ExperimentForm({ state }: { state: ExperimentState }) {
  const {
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
    busy,
    start,
  } = state;
  return (
    <section className="gx-compose">
      <div className="gx-heading">
        <div>
          <h2>分片提取实验</h2>
          <p className="graph-note">
            粘贴一段文字，查看实体、关系与合并过程。实验独立保存，不写入正式图谱。
          </p>
        </div>
        <span className="gx-badge">独立实验</span>
      </div>
      <label className="gx-input">
        分片原文
        <textarea
          aria-label="实验分片原文"
          value={text}
          maxLength={100000}
          onChange={(event) => setText(event.target.value)}
          placeholder="粘贴要提取实体和关系的文字"
        />
      </label>
      <div className="gx-config">
        <GraphOptions value={choice} onChange={setChoice} />
        <div className="gx-selects">
          <label>
            抽取提示词
            <select
              value={version}
              onChange={(event) => setVersion(event.target.value)}
            >
              <option value="">
                当前配置{prompt ? ` · ${prompt.active_label}` : ""}
              </option>
              {prompt?.versions.map((item) => (
                <option value={item.version} key={item.version}>
                  {item.label}
                  {item.note ? ` · ${item.note}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            参照图谱
            <select
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            >
              <option value="">不参照已有图谱</option>
              {references.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} · v{item.number}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="gx-actions">
        <span className="graph-note">
          {text.length.toLocaleString()} 字符 · 作为一个分片处理
        </span>
        <button
          className={`primary-button${busy === "start" ? " is-loading" : ""}`}
          disabled={!!busy || !text.trim() || !prompt}
          onClick={start}
        >
          开始实验
        </button>
      </div>
    </section>
  );
}
