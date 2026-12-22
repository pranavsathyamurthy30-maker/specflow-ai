import JSZip from "jszip";

export function downloadTextFile(content, fileName, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildReviewMarkdown(result, apiTitle) {
  const { review, meta } = result;
  const lines = [
    `# ${apiTitle || "SpecFlow API"} — Code Review & Optimization Report`,
    "",
    `- **Readiness Score:** ${review.score}/100 (Grade **${review.grade}**)`,
    `- **Framework Detected:** ${meta.framework}`,
    `- **Endpoints Analyzed:** ${meta.endpointsDetected} (${meta.protectedEndpoints} protected)`,
    `- **Analysis Mode:** ${meta.mode} (${meta.provider})`,
    "",
    "## Findings",
    "",
  ];

  if (!review.findings.length) {
    lines.push("No issues detected. Great job!");
  } else {
    review.findings.forEach((f, idx) => {
      lines.push(
        `### ${idx + 1}. [${f.severity.toUpperCase()}] ${f.title}`,
        `- **Category:** ${f.category} | **Line:** ${f.line || "-"}`,
        `- **Why it matters:** ${f.description}`,
        `- **Recommendation:** ${f.recommendation}`,
        ""
      );
      if (f.snippet) {
        lines.push("```", f.snippet, "```", "");
      }
    });
  }

  return lines.join("\n");
}

export async function exportRepoBundleZip(result, originalCode, apiTitle = "specflow-api") {
  const zip = new JSZip();
  const slug = apiTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "specflow-api";

  zip.file("docs/openapi.yaml", result.openapi.yaml);
  zip.file("docs/openapi.json", JSON.stringify(result.openapi.json, null, 2));
  zip.file("docs/postman_collection.json", JSON.stringify(result.postman, null, 2));
  zip.file(`tests/${result.tests.fileName}`, result.tests.code);
  zip.file("docs/CODE_REVIEW.md", buildReviewMarkdown(result, apiTitle));
  zip.file("src/original_input.txt", originalCode);
  zip.file("src/hardened_suggestion.txt", result.review.hardenedCode);

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}-specflow-bundle.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
