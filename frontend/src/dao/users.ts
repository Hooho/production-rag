import type { Group } from "../types/api/users";
import type { AuthUser } from "../types/api/auth";
import { request } from "./request";

export function listGroups() {
  return request<{ groups: Group[] }>("/groups");
}

export function listUsers() {
  return request<{ users: AuthUser[] }>("/admin/users");
}

export function createUser(payload: {
  username: string;
  password: string;
  is_admin: boolean;
  groups: string[];
}) {
  return request<AuthUser>("/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  username: string,
  payload: {
    password?: string;
    is_admin?: boolean;
    disabled?: boolean;
    groups?: string[];
  },
) {
  return request<AuthUser>(`/admin/users/${encodeURIComponent(username)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function createGroup(payload: Pick<Group, "name">) {
  return request<Group>("/admin/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateGroup(id: string, payload: Pick<Group, "name">) {
  return request<Group>(`/admin/groups/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteGroup(id: string) {
  return request<{ id: string }>(`/admin/groups/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
