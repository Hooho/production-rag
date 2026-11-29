import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, posix } from "node:path";
import { parseSync } from "vite";

const src = new URL("../src/", import.meta.url);
const maxLines = 300;
const layers = new Set([
  "components",
  "dao",
  "hooks",
  "pages",
  "routing",
  "styles",
  "types",
  "utils",
]);
const commonLayers = new Set(["components", "dao", "hooks", "types", "utils"]);
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".css"]);
const generatedStyles = "styles/theme.css";
const violations = [];

async function sourceFiles(directory = "") {
  const entries = await readdir(new URL(directory, src), {
    withFileTypes: true,
  });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = directory + entry.name;
      return entry.isDirectory() ? sourceFiles(path + "/") : [path];
    }),
  );
  return files.flat();
}

const files = new Set(await sourceFiles());
const rootNames = new Set(["App.tsx", "main.tsx", "vite-env.d.ts"]);
for (const file of [...files].sort()) {
  const parts = file.split("/");
  const [layer, page] = parts;
  if (
    (parts.length === 1 && !rootNames.has(file)) ||
    (parts.length > 1 && !layers.has(layer))
  ) {
    violations.push(`${file} 应归入已有的前端目录。`);
  }
  const extension = extname(file);
  if (!sourceExtensions.has(extension)) continue;
  if (
    (extension === ".tsx" || extension === ".jsx") &&
    parts.at(-2) === "components"
  ) {
    violations.push(`${file} 应放在自己的组件目录中。`);
  }
  const source = await readFile(new URL(file, src), "utf8");
  const lines =
    source === "" ? 0 : source.replace(/\r?\n$/, "").split("\n").length;
  if (file !== generatedStyles && lines > maxLines) {
    violations.push(`${file} 有 ${lines} 行，上限为 ${maxLines} 行。`);
  }
  if (extension === ".css") continue;
  const { module, errors } = parseSync(file, source);
  if (errors.length) {
    violations.push(`${file} 无法解析导入关系。`);
    continue;
  }
  if (
    layer === "dao" &&
    module.staticExports.some(({ entries }) =>
      entries.some((entry) => entry.isType),
    )
  ) {
    violations.push(`${file} 的公开接口类型应放在 types/api/。`);
  }
  const requests = [
    ...module.staticImports.map(({ moduleRequest }) => moduleRequest.value),
    ...module.staticExports.flatMap(({ entries }) =>
      entries.flatMap(({ moduleRequest }) => moduleRequest?.value ?? []),
    ),
    ...module.dynamicImports.flatMap(({ moduleRequest }) => {
      const specifier = source.slice(moduleRequest.start, moduleRequest.end);
      return specifier.match(/^(["'`])([^$]*?)\1$/)?.[2] ?? [];
    }),
  ];
  for (const request of new Set(requests)) {
    if (!request.startsWith(".") && !request.startsWith("/src/")) continue;
    const base = request.startsWith("/src/")
      ? request.slice(5)
      : posix.normalize(posix.join(dirname(file), request));
    const target = [
      base,
      ...[".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"].map(
        (suffix) => base + suffix,
      ),
    ].find((candidate) => files.has(candidate));
    if (!target || !/\.[jt]sx?$/.test(target)) continue;
    const [targetLayer, targetPage] = target.split("/");
    if (
      layer === "types" &&
      (targetLayer !== "types" || (page === "api" && targetPage !== "api"))
    ) {
      violations.push(
        `${file} 不应导入 ${target}。请将依赖归入对应的公共类型目录。`,
      );
      continue;
    }
    if (
      targetLayer === "pages" &&
      (commonLayers.has(layer) || (layer === "pages" && page !== targetPage))
    ) {
      violations.push(`${file} 不应导入 ${target}。`);
    }
  }
}

if (violations.length) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log("前端目录检查通过。");
}
