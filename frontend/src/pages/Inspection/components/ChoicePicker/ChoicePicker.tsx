type PickerOption<T extends string> = { key: T; label: string; hint: string };

// 标记"无需处理"选原因、标记"已处理"选修复方式；系统推测的一项标"推荐"并默认选中，选"其他"要先写备注。
export function ChoicePicker<T extends string>({
  title,
  name,
  options,
  value,
  suggested,
  onChange,
  busy,
  noteEmpty,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  name: string;
  options: PickerOption<T>[];
  value: T;
  suggested: T;
  onChange: (value: T) => void;
  busy: boolean;
  noteEmpty: boolean;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const needNote = value === "other" && noteEmpty;
  return (
    <div className="inspection-close">
      <div className="inspection-close-title">{title}</div>
      <div className="inspection-close-options" role="radiogroup">
        {options.map((option) => (
          <label
            key={option.key}
            className={`inspection-close-option ${value === option.key ? "is-selected" : ""}`}
          >
            <input
              type="radio"
              name={name}
              checked={value === option.key}
              onChange={() => onChange(option.key)}
            />
            <span className="inspection-close-label">
              {option.label}
              {option.key === suggested && <em>推荐</em>}
            </span>
            <span className="inspection-close-hint">{option.hint}</span>
          </label>
        ))}
      </div>
      {needNote && (
        <p className="inspection-hint inspection-close-warning">
          选择「其他」时，请先在上面的备注里写明。
        </p>
      )}
      <div className="inspection-action-buttons">
        <button
          type="button"
          className="secondary-button"
          onClick={onCancel}
          disabled={busy}
        >
          取消
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={onConfirm}
          disabled={busy || needNote}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

// 页面顶部统计：最近 N 天没答上来的问答里，多少是合理拒答、多少已解决、多少还要处理。
