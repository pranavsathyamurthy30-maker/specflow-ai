/**
 * Deterministic static code analyzer for Express.js, FastAPI, and Flask routes.
 * Powers Demo Mode directly and serves as a structural baseline alongside LLM analysis.
 */

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "options", "head"];

export function detectFramework(code, hint = "auto") {
  if (hint && hint !== "auto") return hint;
  if (/from\s+fastapi|APIRouter\(|FastAPI\(/i.test(code)) return "fastapi";
  if (/from\s+flask|Blueprint\(|@[\w.]+\.route\(/i.test(code)) return "flask";
  if (/express|router\.(get|post|put|patch|delete)|app\.(get|post|put|patch|delete)/i.test(code)) {
    return "express";
  }
  if (/@\w+\.(get|post|put|patch|delete)\s*\(/.test(code)) return "fastapi";
  return "express";
}

function normalizePath(rawPath, prefix = "") {
  let combined = `${prefix || ""}/${rawPath || ""}`.replace(/\/+/g, "/");
  if (!combined.startsWith("/")) combined = `/${combined}`;
  if (combined.length > 1 && combined.endsWith("/")) combined = combined.slice(0, -1);
  // Convert Express :param and Flask <type:param> / <param> to OpenAPI {param}
  combined = combined
    .replace(/<(?:\w+:)?(\w+)>/g, "{$1}")
    .replace(/:([a-zA-Z_][\w]*)/g, "{$1}");
  return combined;
}

function extractPathParams(openApiPath) {
  const matches = [...openApiPath.matchAll(/\{([a-zA-Z_][\w]*)\}/g)];
  return matches.map((m) => ({
    name: m[1],
    in: "path",
    required: true,
    type: /id$/i.test(m[1]) ? "string" : "string",
    description: `Identifier parameter \`${m[1]}\``,
  }));
}

function inferTagFromPath(openApiPath) {
  const segments = openApiPath
    .split("/")
    .filter((s) => s && !s.startsWith("{") && !/^v\d+$/i.test(s) && s !== "api");
  if (!segments.length) return "General";
  const tag = segments[0].replace(/[-_]/g, " ");
  return tag.charAt(0).toUpperCase() + tag.slice(1);
}

function buildSummary(method, openApiPath) {
  const segments = openApiPath
    .split("/")
    .filter((s) => s && !/^v\d+$/i.test(s) && s !== "api");
  const hasId = segments.some((s) => s.startsWith("{"));
  const resource = segments.find((s) => !s.startsWith("{")) || "resource";
  const singular = resource.endsWith("s") ? resource.slice(0, -1) : resource;
  const verbs = {
    get: hasId ? `Get ${singular} by ID` : `List ${resource}`,
    post: `Create ${singular}`,
    put: `Replace ${singular}`,
    patch: `Update ${singular}`,
    delete: `Delete ${singular}`,
    options: `Options for ${resource}`,
    head: `Check ${resource}`,
  };
  return verbs[method] || `${method.toUpperCase()} ${openApiPath}`;
}

function guessFieldType(fieldName, explicitType = "") {
  const t = explicitType.toLowerCase();
  if (/int|long|number|float|double|decimal/.test(t)) return /int|long/.test(t) ? "integer" : "number";
  if (/bool/.test(t)) return "boolean";
  if (/list|array/.test(t)) return "array";
  if (/dict|object|map/.test(t)) return "object";

  const n = fieldName.toLowerCase();
  if (/(count|qty|quantity|page|limit|age|port)/.test(n)) return "integer";
  if (/(amount|price|total|rate|score|lat|lng|balance)/.test(n)) return "number";
  if (/^(is_|has_|can_|active|enabled|verified)/.test(n)) return "boolean";
  if (/(items|tags|ids|roles|list)/.test(n)) return "array";
  if (/(address|meta|metadata|payload|config|settings)/.test(n)) return "object";
  return "string";
}

function parsePydanticModels(code) {
  const models = {};
  const classRegex = /class\s+(\w+)\s*\(\s*(?:pydantic\.)?BaseModel\s*\)\s*:([\s\S]*?)(?=\n(?:class|def|async\s+def|@)\b|$)/g;
  let match;
  while ((match = classRegex.exec(code)) !== null) {
    const modelName = match[1];
    const body = match[2];
    const fields = [];
    for (const line of body.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith('"""')) continue;
      const fMatch = trimmed.match(/^([a-zA-Z_][\w]*)\s*:\s*([^=]+?)(?:\s*=\s*(.+))?$/);
      if (fMatch) {
        const name = fMatch[1];
        const rawType = fMatch[2].trim();
        const defaultVal = fMatch[3]?.trim() || "";
        const isOptional = /Optional\[|\|\s*None|None\s*\|/i.test(rawType) || (defaultVal && !defaultVal.includes("..."));
        fields.push({
          name,
          type: guessFieldType(name, rawType),
          required: !isOptional,
          example: sampleValueForField(name, guessFieldType(name, rawType)),
        });
      }
    }
    models[modelName] = fields;
  }
  return models;
}

export function sampleValueForField(name, type = "string") {
  const n = name.toLowerCase();
  if (n.includes("email")) return "user@example.com";
  if (n.includes("password")) return "Str0ng!Passw0rd";
  if (n.includes("url") || n.includes("link")) return "https://example.com";
  if (n.includes("currency")) return "INR";
  if (n.includes("status")) return "active";
  if (n.includes("priority")) return "high";
  if (n.includes("date")) return "2026-12-22";
  if (n.includes("phone")) return "+91-9876543210";
  if (n.includes("coupon")) return "SAVE20";
  if (n.includes("tracking")) return "TRK-904821";
  if (n.includes("reason")) return "Customer requested cancellation";
  if (n.includes("title")) return "Implement OpenAPI exporter";
  if (n.includes("name")) return "Sample Item";
  if (n.includes("id")) return "ord_12345";
  if (type === "integer") return n.includes("limit") ? 20 : 1;
  if (type === "number") return 499.0;
  if (type === "boolean") return true;
  if (type === "array") return [{ sku: "SKU-101", price: 249.5, qty: 2 }];
  if (type === "object") return { city: "Bengaluru", country: "IN" };
  return `sample_${name}`;
}

function parseExpressRoutes(code) {
  const routes = [];
  const lines = code.split("\n");
  const routeRegex = /\b(?:router|app)\.(get|post|put|patch|delete|options|head)\s*\(\s*['"`]([^'"`]+)['"`]\s*,([\s\S]*?)\)\s*;?/gi;
  let match;

  while ((match = routeRegex.exec(code)) !== null) {
    const method = match[1].toLowerCase();
    const rawPath = match[2];
    const openApiPath = normalizePath(rawPath);
    const startIndex = match.index;
    const endIndex = match.index + match[0].length;
    const lineNumber = code.slice(0, startIndex).split("\n").length;

    // Extract middleware before async/function handler
    const rest = match[3];
    const handlerSplit = rest.split(/(?:async\s*)?\(\s*req\b|(?:async\s*)?function\b/);
    const middlewareText = handlerSplit[0] || "";
    const middlewares = middlewareText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && /^[a-zA-Z_][\w.()'"\s-]*$/.test(s));

    // Extract body slice up to next route or 1200 chars
    const blockSnippet = code.slice(startIndex, Math.min(code.length, Math.max(endIndex + 100, startIndex + 1200)));
    const nextRouteIdx = blockSnippet.slice(match[0].length).search(/\n\s*(?:router|app)\.(get|post|put|patch|delete)\s*\(/i);
    const body = nextRouteIdx > -1 ? blockSnippet.slice(0, match[0].length + nextRouteIdx) : blockSnippet;

    // Auth detection
    const requiresAuth = /auth|jwt|verifyToken|protect|session|passport/i.test(middlewareText);
    const requiresAdmin = /admin|role|rbac|requireRole|permission/i.test(middlewareText);

    // Query params
    const querySet = new Set();
    for (const qm of body.matchAll(/const\s*\{([^}]+)\}\s*=\s*req\.query/g)) {
      qm[1].split(",").forEach((p) => {
        const clean = p.split("=")[0].trim();
        if (/^[a-zA-Z_]\w*$/.test(clean)) querySet.add(clean);
      });
    }
    for (const qm of body.matchAll(/req\.query\.([a-zA-Z_]\w*)/g)) {
      querySet.add(qm[1]);
    }

    // Body fields
    const bodySet = new Set();
    for (const bm of body.matchAll(/const\s*\{([^}]+)\}\s*=\s*req\.body/g)) {
      bm[1].split(",").forEach((p) => {
        const clean = p.split("=")[0].trim();
        if (/^[a-zA-Z_]\w*$/.test(clean)) bodySet.add(clean);
      });
    }
    for (const bm of body.matchAll(/req\.body\.([a-zA-Z_]\w*)/g)) {
      bodySet.add(bm[1]);
    }

    const statusCodes = new Set();
    for (const sm of body.matchAll(/\.status\(\s*(\d{3})\s*\)/g)) {
      statusCodes.add(Number(sm[1]));
    }
    if (!statusCodes.size) {
      statusCodes.add(method === "post" ? 201 : method === "delete" ? 204 : 200);
    }

    const hasTryCatch = /\btry\s*\{[\s\S]*\bcatch\s*\(/.test(body);
    const hasValidation = /\b(zod|joi|yup|express-validator|validationResult|schema\.parse|safeParse|validate)\b/i.test(
      middlewareText + " " + body
    );
    const hasRateLimit = /rateLimit|limiter|throttle/i.test(middlewareText);

    // Optional comment directly above the route
    const prevLine = lineNumber > 1 ? lines[lineNumber - 2]?.trim() : "";
    const comment = prevLine?.startsWith("//") ? prevLine.replace(/^\/\/\s*/, "") : "";

    routes.push({
      id: `${method}_${openApiPath.replace(/[^a-zA-Z0-9]/g, "_")}`,
      method,
      path: openApiPath,
      rawPath,
      tag: inferTagFromPath(openApiPath),
      summary: comment || buildSummary(method, openApiPath),
      lineNumber,
      middlewares,
      requiresAuth,
      requiresAdmin,
      pathParams: extractPathParams(openApiPath),
      queryParams: [...querySet].map((name) => ({
        name,
        in: "query",
        required: false,
        type: guessFieldType(name),
        description: `Optional filter parameter \`${name}\``,
      })),
      bodyFields: [...bodySet].map((name) => ({
        name,
        type: guessFieldType(name),
        required: !/(coupon|note|description|tracking|optional)/i.test(name),
        example: sampleValueForField(name, guessFieldType(name)),
      })),
      statusCodes: [...statusCodes].sort((a, b) => a - b),
      hasTryCatch,
      hasValidation,
      hasRateLimit,
    });
  }

  return routes;
}

function parseFastApiRoutes(code) {
  const routes = [];
  const models = parsePydanticModels(code);
  const prefixMatch = code.match(/APIRouter\([^)]*prefix\s*=\s*['"]([^'"]+)['"]/);
  const routerPrefix = prefixMatch ? prefixMatch[1] : "";

  const decoratorRegex = /@\w+\.(get|post|put|patch|delete|options|head)\s*\(\s*['"]([^'"]+)['"]([^)]*)\)\s*\n\s*(?:async\s+)?def\s+(\w+)\s*\(([\s\S]*?)\)\s*:/gi;
  let match;
  while ((match = decoratorRegex.exec(code)) !== null) {
    const method = match[1].toLowerCase();
    const rawPath = match[2];
    const decoratorArgs = match[3] || "";
    const handlerName = match[4];
    const paramsStr = match[5] || "";
    const openApiPath = normalizePath(rawPath, routerPrefix);
    const lineNumber = code.slice(0, match.index).split("\n").length;

    const rest = code.slice(match.index + match[0].length, match.index + match[0].length + 900);
    const nextDef = rest.search(/\n(?:@|def |async def |class )/);
    const body = nextDef > -1 ? rest.slice(0, nextDef) : rest;

    const requiresAuth = /Depends\([^)]*(?:auth|user|token|admin|jwt)/i.test(paramsStr);
    const requiresAdmin = /Depends\([^)]*(?:admin|role|superuser|permission)/i.test(paramsStr);

    const statusMatch = decoratorArgs.match(/status_code\s*=\s*(\d{3})/);
    const statusCodes = new Set([statusMatch ? Number(statusMatch[1]) : method === "post" ? 201 : 200]);
    for (const sm of body.matchAll(/status_code\s*=\s*(\d{3})/g)) {
      statusCodes.add(Number(sm[1]));
    }

    const queryParams = [];
    let bodyFields = [];
    let hasValidation = false;

    for (const rawParam of paramsStr.split(",")) {
      const p = rawParam.trim();
      if (!p || p.includes("Depends(")) continue;
      const pm = p.match(/^([a-zA-Z_]\w*)\s*:\s*([^=]+)/);
      if (!pm) continue;
      const pName = pm[1];
      const pType = pm[2].trim();
      if (models[pType]) {
        bodyFields = models[pType];
        hasValidation = true;
      } else if (p.includes("Query(") || (!openApiPath.includes(`{${pName}}`) && /Optional|str|int|bool|float/.test(pType))) {
        queryParams.push({
          name: pName,
          in: "query",
          required: !/Optional|=/.test(p),
          type: guessFieldType(pName, pType),
          description: `Query parameter \`${pName}\``,
        });
      }
    }

    routes.push({
      id: `${method}_${handlerName}`,
      method,
      path: openApiPath,
      rawPath,
      tag: inferTagFromPath(openApiPath),
      summary: handlerName.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
      lineNumber,
      middlewares: requiresAuth ? [requiresAdmin ? "require_admin" : "get_current_user"] : [],
      requiresAuth,
      requiresAdmin,
      pathParams: extractPathParams(openApiPath),
      queryParams,
      bodyFields,
      statusCodes: [...statusCodes].sort((a, b) => a - b),
      hasTryCatch: /\btry\s*:/.test(body),
      hasValidation,
      hasRateLimit: /limiter|rate_limit|SlowAPI/i.test(code),
    });
  }

  return routes;
}

function parseFlaskRoutes(code) {
  const routes = [];
  const decoratorRegex = /@[\w.]+\.route\s*\(\s*['"]([^'"]+)['"]([^)]*)\)\s*((?:@\w[^\n]*\n\s*)*)def\s+(\w+)\s*\(([^)]*)\)\s*:/gi;
  let match;
  while ((match = decoratorRegex.exec(code)) !== null) {
    const rawPath = match[1];
    const routeArgs = match[2] || "";
    const extraDecorators = match[3] || "";
    const handlerName = match[4];
    const openApiPath = normalizePath(rawPath);
    const lineNumber = code.slice(0, match.index).split("\n").length;

    const methodsMatch = routeArgs.match(/methods\s*=\s*\[([^\]]+)\]/i);
    const methods = methodsMatch
      ? methodsMatch[1]
          .split(",")
          .map((m) => m.replace(/['"\s]/g, "").toLowerCase())
          .filter((m) => HTTP_METHODS.includes(m))
      : ["get"];

    const rest = code.slice(match.index + match[0].length, match.index + match[0].length + 900);
    const nextDef = rest.search(/\n(?:@|def |class )/);
    const body = nextDef > -1 ? rest.slice(0, nextDef) : rest;

    const requiresAuth = /jwt_required|login_required|auth_required|token_required/i.test(extraDecorators);
    const requiresAdmin = /admin_required|roles_required|role_required/i.test(extraDecorators);
    const hasRateLimit = /limiter\.limit|rate_limit/i.test(extraDecorators);
    const hasTryCatch = /\btry\s*:/.test(body);
    const hasValidation = /marshmallow|pydantic|schema\.load|validate/i.test(body);

    const querySet = new Set();
    for (const qm of body.matchAll(/request\.args\.get\(\s*['"]([^'"]+)['"]/g)) {
      querySet.add(qm[1]);
    }

    const bodySet = new Set();
    for (const bm of body.matchAll(/data\.get\(\s*['"]([^'"]+)['"]/g)) {
      bodySet.add(bm[1]);
    }
    for (const bm of body.matchAll(/request\.json\[['"]([^'"]+)['"]\]/g)) {
      bodySet.add(bm[1]);
    }

    const statusCodes = new Set();
    for (const sm of body.matchAll(/return\s+[^\n]+,\s*(\d{3})/g)) {
      statusCodes.add(Number(sm[1]));
    }

    for (const method of methods) {
      routes.push({
        id: `${method}_${handlerName}`,
        method,
        path: openApiPath,
        rawPath,
        tag: inferTagFromPath(openApiPath),
        summary: handlerName.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
        lineNumber,
        middlewares: requiresAuth ? [requiresAdmin ? "admin_required" : "jwt_required"] : [],
        requiresAuth,
        requiresAdmin,
        pathParams: extractPathParams(openApiPath),
        queryParams: [...querySet].map((name) => ({
          name,
          in: "query",
          required: false,
          type: guessFieldType(name),
          description: `Query parameter \`${name}\``,
        })),
        bodyFields: [...bodySet].map((name) => ({
          name,
          type: guessFieldType(name),
          required: true,
          example: sampleValueForField(name, guessFieldType(name)),
        })),
        statusCodes: statusCodes.size ? [...statusCodes].sort((a, b) => a - b) : [method === "post" ? 201 : 200],
        hasTryCatch,
        hasValidation,
        hasRateLimit,
      });
    }
  }

  return routes;
}

export function parseBackendCode(code, frameworkHint = "auto") {
  const framework = detectFramework(code, frameworkHint);
  let endpoints = [];

  if (framework === "fastapi") endpoints = parseFastApiRoutes(code);
  else if (framework === "flask") endpoints = parseFlaskRoutes(code);
  else endpoints = parseExpressRoutes(code);

  const globalHasRateLimit = /rateLimit|express-rate-limit|SlowAPI|Limiter\(|limiter\.limit/i.test(code);
  const globalHasValidation = /\b(zod|joi|yup|express-validator|BaseModel|marshmallow|pydantic)\b/i.test(code);
  const globalHasErrorHandler = /\btry\s*[\{:]/i.test(code);

  return {
    framework,
    endpoints,
    metrics: {
      totalEndpoints: endpoints.length,
      protectedEndpoints: endpoints.filter((e) => e.requiresAuth).length,
      writeEndpoints: endpoints.filter((e) => ["post", "put", "patch", "delete"].includes(e.method)).length,
      globalHasRateLimit,
      globalHasValidation,
      globalHasErrorHandler,
    },
  };
}
