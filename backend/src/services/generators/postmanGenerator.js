import crypto from "node:crypto";

export function generatePostmanCollection(parsed, options = {}) {
  const title = options.apiTitle || "SpecFlow Analyzed API";
  const baseUrl =
    options.baseUrl ||
    (parsed.framework === "fastapi"
      ? "http://localhost:8000"
      : parsed.framework === "flask"
      ? "http://localhost:5000"
      : "http://localhost:4000");

  // Group requests by tag folder
  const foldersMap = new Map();

  for (const ep of parsed.endpoints) {
    const folderName = ep.tag || "General";
    if (!foldersMap.has(folderName)) {
      foldersMap.set(folderName, []);
    }

    const postmanPath = ep.path.replace(/\{([a-zA-Z_]\w*)\}/g, ":$1");
    const pathSegments = postmanPath.split("/").filter(Boolean);
    const variable = ep.pathParams.map((p) => ({
      key: p.name,
      value: `sample_${p.name}_01`,
      description: p.description || "",
    }));

    const query = ep.queryParams.map((q) => ({
      key: q.name,
      value: "",
      disabled: !q.required,
      description: q.description || "",
    }));

    const headers = [];
    if (["post", "put", "patch"].includes(ep.method)) {
      headers.push({ key: "Content-Type", value: "application/json", type: "text" });
    }

    const bodyObj = {};
    for (const f of ep.bodyFields) {
      bodyObj[f.name] = f.example;
    }

    const request = {
      method: ep.method.toUpperCase(),
      header: headers,
      url: {
        raw: `{{baseUrl}}${postmanPath}`,
        host: ["{{baseUrl}}"],
        path: pathSegments,
        ...(query.length ? { query } : {}),
        ...(variable.length ? { variable } : {}),
      },
      description: ep.summary,
      ...(ep.requiresAuth
        ? {
            auth: {
              type: "bearer",
              bearer: [{ key: "token", value: "{{authToken}}", type: "string" }],
            },
          }
        : {}),
      ...(["post", "put", "patch"].includes(ep.method) && ep.bodyFields.length
        ? {
            body: {
              mode: "raw",
              raw: JSON.stringify(bodyObj, null, 2),
              options: { raw: { language: "json" } },
            },
          }
        : {}),
    };

    const expectedStatus = ep.statusCodes[0] || (ep.method === "post" ? 201 : ep.method === "delete" ? 204 : 200);

    foldersMap.get(folderName).push({
      name: `${ep.method.toUpperCase()} ${ep.summary}`,
      request,
      event: [
        {
          listen: "test",
          script: {
            type: "text/javascript",
            exec: [
              `pm.test("Status code is ${expectedStatus}", function () {`,
              `  pm.response.to.have.status(${expectedStatus});`,
              `});`,
              `pm.test("Response time < 800ms", function () {`,
              `  pm.expect(pm.response.responseTime).to.be.below(800);`,
              `});`,
            ],
          },
        },
      ],
      response: [],
    });
  }

  return {
    info: {
      _postman_id: crypto.randomUUID(),
      name: `${title} — SpecFlow Collection`,
      description: `Auto-generated Postman v2.1.0 collection from ${parsed.framework} source code.`,
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    variable: [
      { key: "baseUrl", value: baseUrl, type: "string" },
      { key: "authToken", value: "REPLACE_WITH_VALID_JWT", type: "string" },
    ],
    item: [...foldersMap.entries()].map(([name, item]) => ({ name, item })),
  };
}
