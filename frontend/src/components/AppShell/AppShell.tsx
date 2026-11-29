import type { ComponentProps, ReactNode } from "react";
import { Sidebar } from "../Sidebar/Sidebar";

export function AppShell({
  children,
  ...sidebar
}: ComponentProps<typeof Sidebar> & { children: ReactNode }) {
  return (
    <div
      className={`shell ${sidebar.sidebarCollapsed ? "sidebar-collapsed" : ""}`}
    >
      <Sidebar {...sidebar} />
      <main
        className={`main-panel ${sidebar.page === "chat" ? "main-panel-chat" : ""}`}
      >
        {children}
      </main>
    </div>
  );
}
