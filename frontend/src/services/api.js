const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error("Backend health check failed");
  return res.json();
}

export async function fetchSamples() {
  const res = await fetch(`${API_BASE}/api/samples`);
  if (!res.ok) throw new Error("Unable to load sample snippets");
  const data = await res.json();
  return data.samples || [];
}

export async function analyzeCode({ code, framework, apiTitle, baseUrl }) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, framework, apiTitle, baseUrl }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.error || `Analysis failed (HTTP ${res.status})`);
  }
  return data;
}

export async function analyzeUploadedFile(file, { framework, apiTitle, baseUrl }) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("framework", framework || "auto");
  if (apiTitle) formData.append("apiTitle", apiTitle);
  if (baseUrl) formData.append("baseUrl", baseUrl);

  const res = await fetch(`${API_BASE}/api/analyze/upload`, {
    method: "POST",
    body: formData,
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.error || `File upload analysis failed (HTTP ${res.status})`);
  }
  return data;
}
