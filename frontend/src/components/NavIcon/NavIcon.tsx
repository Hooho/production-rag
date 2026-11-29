import type { ReactNode } from "react";

type NavIconName =
  | "spark"
  | "library"
  | "table"
  | "target"
  | "pulse"
  | "graph"
  | "chart"
  | "memory"
  | "prompt"
  | "shield"
  | "wrench"
  | "sliders";

// 原来侧栏使用 Unicode 字符图标，不同字体下的字重、基线和边框风格不一致；统一成内联 SVG 后，图标在收起和展开状态都保持同一套线性视觉。
export function NavIcon({ name }: { name: NavIconName }) {
  const shapes: Record<NavIconName, ReactNode> = {
    spark: <path d="M10 2.2 12 8l5.8 2-5.8 2-2 5.8L8 12l-5.8-2L8 8l2-5.8Z" />,
    library: (
      <>
        <path d="M4 4.5h10.5A1.5 1.5 0 0 1 16 6v10H5.5A1.5 1.5 0 0 1 4 14.5v-10Z" />
        <path d="M7 4.5v10A1.5 1.5 0 0 0 8.5 16H16" />
        <path d="M8 8h5M8 11h5" />
      </>
    ),
    table: (
      <>
        <rect x="3" y="3" width="14" height="14" rx="1.5" />
        <path d="M3 7h14M3 11h14M3 15h14M8 7v10M13 7v10" />
      </>
    ),
    target: (
      <>
        <circle cx="10" cy="10" r="7" />
        <circle cx="10" cy="10" r="3" />
        <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2" />
      </>
    ),
    pulse: (
      <>
        <path d="M2 10h3.5l2-5 3 10 2-6 1.5 1H18" />
      </>
    ),
    graph: (
      <>
        <circle cx="5" cy="5" r="2.2" />
        <circle cx="15" cy="6" r="2.2" />
        <circle cx="9" cy="15" r="2.2" />
        <path d="M7.1 5.3 12.8 5.8M6 6.9l2.1 6.1M13.9 8l-3.6 5.3" />
      </>
    ),
    chart: (
      <>
        <path d="M3 3v14h14" />
        <path d="M6.5 13V9.5M10 13V6M13.5 13v-5" />
      </>
    ),
    memory: (
      <>
        <path d="M4 5.5h12v7.5H9l-3.5 3v-3H4z" />
        <path d="M7 8.5h6M7 11h4" />
      </>
    ),
    prompt: (
      <>
        <path d="M5 3h7l3 3v11H5z" />
        <path d="M12 3v3h3" />
        <path d="m7.5 10 2 1.5-2 1.5M10.5 14h2.5" />
      </>
    ),
    wrench: (
      <path d="M12.6 3.2a4 4 0 0 0-4.9 5.1l-4.9 4.9a1.6 1.6 0 0 0 2.3 2.3l4.9-4.9a4 4 0 0 0 5.1-4.9l-2.4 2.4-2.1-.4-.4-2.1 2.4-2.4Z" />
    ),
    shield: (
      <>
        <path d="M10 2.5 16 5v4.5c0 3.8-2.6 6.6-6 8-3.4-1.4-6-4.2-6-8V5l6-2.5Z" />
        <path d="m7.3 10 1.9 1.9 3.6-3.8" />
      </>
    ),
    sliders: (
      <>
        <path d="M3 5h14M3 10h14M3 15h14" />
        <circle cx="7" cy="5" r="1.7" fill="currentColor" stroke="none" />
        <circle cx="13" cy="10" r="1.7" fill="currentColor" stroke="none" />
        <circle cx="9" cy="15" r="1.7" fill="currentColor" stroke="none" />
      </>
    ),
  };
  return (
    <svg
      className="nav-svg"
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      {shapes[name]}
    </svg>
  );
}
