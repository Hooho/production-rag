import { useMemo } from "react";

// 按分句对比：提示词大多是一整段中文，没有换行，按行对比只能看出「整段变了」。
function split(text: string) {
  return text.match(/[^。；！？\n]+[。；！？\n]?/g) ?? [];
}

type Piece = { kind: "same" | "added" | "removed"; text: string };

function diffPieces(before: string, after: string): Piece[] {
  const a = split(before);
  const b = split(after);
  const table = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] =
        a[i] === b[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const pieces: Piece[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      pieces.push({ kind: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (
      j < b.length &&
      (i >= a.length || table[i][j + 1] >= table[i + 1][j])
    ) {
      pieces.push({ kind: "added", text: b[j] });
      j += 1;
    } else {
      pieces.push({ kind: "removed", text: a[i] });
      i += 1;
    }
  }
  return pieces;
}

export function Diff({ before, after }: { before: string; after: string }) {
  const pieces = useMemo(() => diffPieces(before, after), [before, after]);
  if (before === after) return <p className="pr-help">内容相同。</p>;
  return (
    <>
      <p className="pr-diff">
        {pieces.map((piece, index) =>
          piece.kind === "same" ? (
            <span key={index}>{piece.text}</span>
          ) : piece.kind === "added" ? (
            <ins key={index}>{piece.text}</ins>
          ) : (
            <del key={index}>{piece.text}</del>
          ),
        )}
      </p>
      <p className="pr-legend">
        <ins>新增</ins>
        <del>删除</del>
      </p>
    </>
  );
}
