import { useMemo } from "react";

/**
 * Lightweight line-by-line LCS diff for side-by-side comparison.
 */
function computeSideBySideDiff(leftText, rightText) {
  const left = (leftText || "").split("\n");
  const right = (rightText || "").split("\n");

  // Cap LCS matrix on very large snippets to keep UI instantaneous
  if (left.length > 350 || right.length > 350) {
    const maxLen = Math.max(left.length, right.length);
    return Array.from({ length: maxLen }, (_, i) => ({
      leftNum: i < left.length ? i + 1 : null,
      rightNum: i < right.length ? i + 1 : null,
      leftLine: left[i] ?? "",
      rightLine: right[i] ?? "",
      status: left[i] === right[i] ? "same" : left[i] === undefined ? "added" : right[i] === undefined ? "removed" : "changed",
    }));
  }

  const m = left.length;
  const n = right.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = left[i] === right[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (left[i] === right[j]) {
      rows.push({ leftNum: i + 1, rightNum: j + 1, leftLine: left[i], rightLine: right[j], status: "same" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ leftNum: i + 1, rightNum: null, leftLine: left[i], rightLine: "", status: "removed" });
      i++;
    } else {
      rows.push({ leftNum: null, rightNum: j + 1, leftLine: "", rightLine: right[j], status: "added" });
      j++;
    }
  }
  while (i < m) {
    rows.push({ leftNum: i + 1, rightNum: null, leftLine: left[i], rightLine: "", status: "removed" });
    i++;
  }
  while (j < n) {
    rows.push({ leftNum: null, rightNum: j + 1, leftLine: "", rightLine: right[j], status: "added" });
    j++;
  }

  return rows;
}

export default function DiffViewer({ leftTitle, rightTitle, leftContent, rightContent }) {
  const rows = useMemo(
    () => computeSideBySideDiff(leftContent, rightContent),
    [leftContent, rightContent]
  );

  const addedCount = rows.filter((r) => r.status === "added" || r.status === "changed").length;
  const removedCount = rows.filter((r) => r.status === "removed" || r.status === "changed").length;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 bg-surface-850 border border-surface-700/80 rounded-t-xl text-xs">
        <div className="flex items-center gap-4 text-slate-300 font-medium">
          <span>{leftTitle}</span>
          <span className="text-slate-600">→</span>
          <span className="text-cyan-300">{rightTitle}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
            +{addedCount}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
            -{removedCount}
          </span>
        </div>
      </div>

      <div className="border-x border-b border-surface-700/80 rounded-b-xl overflow-auto bg-surface-950 max-h-[520px]">
        <table className="w-full border-collapse code-surface">
          <tbody>
            {rows.map((row, idx) => {
              const leftBg =
                row.status === "removed" || row.status === "changed"
                  ? "bg-rose-500/10 text-rose-200"
                  : "text-slate-300";
              const rightBg =
                row.status === "added" || row.status === "changed"
                  ? "bg-emerald-500/10 text-emerald-200"
                  : "text-slate-300";

              return (
                <tr key={idx} className="border-b border-surface-800/40 last:border-0">
                  <td className={`w-10 px-2 py-0.5 text-right text-slate-600 select-none ${leftBg}`}>
                    {row.leftNum ?? ""}
                  </td>
                  <td className={`w-1/2 px-2.5 py-0.5 whitespace-pre border-r border-surface-800 ${leftBg}`}>
                    {row.status === "removed" ? `- ${row.leftLine}` : row.leftLine || " "}
                  </td>
                  <td className={`w-10 px-2 py-0.5 text-right text-slate-600 select-none ${rightBg}`}>
                    {row.rightNum ?? ""}
                  </td>
                  <td className={`w-1/2 px-2.5 py-0.5 whitespace-pre ${rightBg}`}>
                    {row.status === "added" ? `+ ${row.rightLine}` : row.rightLine || " "}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
