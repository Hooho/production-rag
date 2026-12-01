import { useEffect, useMemo, useRef, useState } from "react";
import { listGroups, listUsers } from "../../../../../../dao/users";
import type { AuthUser } from "../../../../../../types/api/auth";

// 选择提问人：输入用户名或部门搜索，从列表里选；只能选现有用户，题目会按他的权限检索。
export function RegressionUserPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [groupNames, setGroupNames] = useState<Record<string, string>>({});
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listUsers()
      .then((data) => setUsers(data.users))
      .catch(() => setUsers([]));
    listGroups()
      .then((data) =>
        setGroupNames(
          Object.fromEntries(
            data.groups.map((group) => [group.id, group.name]),
          ),
        ),
      )
      .catch(() => undefined);
  }, []);

  // 点到选择框外面时收起列表；没选中有效用户就恢复成原来的值。
  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      if (box.current && !box.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery(value);
      }
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, value]);

  const describe = (user: AuthUser) =>
    [
      user.groups.map((id) => groupNames[id] ?? id).join("、"),
      user.is_admin ? "管理员" : "",
      user.disabled ? "已停用" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text || text === value.toLowerCase()) return users;
    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(text) ||
        describe(user).toLowerCase().includes(text),
    );
  }, [query, users, groupNames, value]);

  function pick(user: AuthUser) {
    onChange(user.username);
    setQuery(user.username);
    setOpen(false);
  }

  return (
    <div className="rg-picker" ref={box}>
      <input
        value={query}
        placeholder="搜索用户名或部门"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        onFocus={() => {
          setOpen(true);
          setActive(0);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive(Math.min(active + 1, matches.length - 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive(Math.max(active - 1, 0));
          } else if (event.key === "Enter" && open && matches[active]) {
            event.preventDefault();
            pick(matches[active]);
          } else if (event.key === "Escape") {
            setOpen(false);
            setQuery(value);
          }
        }}
      />
      {open && (
        <ul className="rg-picker-list" role="listbox">
          {matches.length === 0 && (
            <li className="rg-picker-empty">没有找到匹配的用户</li>
          )}
          {matches.map((user, index) => (
            <li
              key={user.username}
              role="option"
              aria-selected={user.username === value}
              className={`${index === active ? "is-active" : ""} ${user.username === value ? "is-selected" : ""}`}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(user);
              }}
            >
              <strong>{user.username}</strong>
              {describe(user) && <span>{describe(user)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
