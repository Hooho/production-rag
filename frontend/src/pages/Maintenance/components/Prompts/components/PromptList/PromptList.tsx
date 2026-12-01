import { Tag } from "../../../../../../components/Tag/Tag";
import type {
  PromptBrief,
  PromptGroup,
} from "../../../../../../types/api/prompts";

export function PromptList({
  groups,
  items,
  selected,
  onNavigate,
}: {
  groups: PromptGroup[];
  items: PromptBrief[];
  selected: string | null;
  onNavigate: (path: string) => void;
}) {
  return (
    <nav className="pr-list" aria-label="提示词列表">
      {groups.map((group) => (
        <section key={group.key}>
          <h2>{group.label}</h2>
          <p>{group.description}</p>
          {items
            .filter((item) => item.group === group.key)
            .map((item) => (
              <button
                type="button"
                key={item.id}
                className={
                  item.id === selected ? "pr-item is-active" : "pr-item"
                }
                onClick={() => onNavigate(`/maintenance/prompts/${item.id}`)}
              >
                <strong>{item.label}</strong>
                <span>
                  <Tag
                    size="sm"
                    plain
                    tone={item.active_version ? "info" : "neutral"}
                  >
                    {item.active_label}
                  </Tag>
                  {item.versions > 0 && ` · 共 ${item.versions} 个版本`}
                </span>
              </button>
            ))}
        </section>
      ))}
    </nav>
  );
}
