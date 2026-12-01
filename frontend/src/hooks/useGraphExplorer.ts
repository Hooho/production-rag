import { useState } from "react";
import type { GraphExploration } from "../types/graphHistory";

export function useGraphExplorer(
  expansionCategory?: { entityId: string; category: string | null } | null,
) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [center, setCenter] = useState<string | null>(null);
  const [focus, setFocus] = useState<string[]>([]);
  const [limit, setLimit] = useState(20);
  const [entitySearch, setEntitySearch] =
    useState<GraphExploration["entitySearch"]>(null);
  function find() {
    setSearch(query.trim());
    setCenter(null);
    setFocus([]);
  }
  function choose(id: string) {
    setCenter(id);
    setFocus([]);
  }
  function reset() {
    setQuery("");
    setSearch("");
    setCenter(null);
    setFocus([]);
    setLimit(20);
    setEntitySearch(null);
  }
  return {
    snapshot: { query, search, center, focus, limit, entitySearch },
    restore: (value: GraphExploration) => {
      setEntitySearch(value.entitySearch ?? null);
      setQuery(value.query);
      setSearch(value.search);
      setCenter(value.center);
      setFocus(value.focus);
      setLimit(value.limit);
    },
    entitySearch,
    setEntitySearch,
    showMatches: (id: string, query: string, category: string | null) =>
      setFocus((items) =>
        items.length < 300
          ? [
              ...items,
              `${id}|${encodeURIComponent(category ?? "")}|${encodeURIComponent(query)}`,
            ]
          : items,
      ),
    expansionCategory,
    query,
    setQuery,
    search,
    center,
    focus,
    setFocus,
    limit,
    setLimit,
    find,
    choose,
    reset,
    expand: (id: string) =>
      setFocus((items) =>
        items.length < 300
          ? [
              ...items,
              expansionCategory?.entityId === id && expansionCategory.category
                ? `${id}|${encodeURIComponent(expansionCategory.category)}`
                : id,
            ]
          : items,
      ),
    collapse: (id: string) =>
      setFocus((items) => items.filter((item) => item.split("|")[0] !== id)),
  };
}
