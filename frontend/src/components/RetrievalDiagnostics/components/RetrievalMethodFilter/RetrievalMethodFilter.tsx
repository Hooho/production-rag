import { METHOD_LABELS } from "../../constants";

export function RetrievalMethodFilter({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (methods: string[]) => void;
}) {
  return (
    <div className="diag-method-filters" role="group" aria-label="筛选召回方式">
      {["keyword", "dense", "graph"].map((method) => (
        <button
          key={method}
          type="button"
          className={`secondary-button button-sm method-${method}`}
          aria-pressed={selected.includes(method)}
          onClick={() =>
            onChange(
              selected.includes(method)
                ? selected.filter((value) => value !== method)
                : [...selected, method],
            )
          }
        >
          {selected.includes(method) ? "✓ " : ""}
          {METHOD_LABELS[method]}
        </button>
      ))}
    </div>
  );
}
