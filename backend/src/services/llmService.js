import yaml from "js-yaml";
import { config, getActiveLlmProvider } from "../config/env.js";
import { parseBackendCode } from "./codeParser.js";
import { generateOpenApiSpec } from "./generators/openapiGenerator.js";
import { generatePostmanCollection } from "./generators/postmanGenerator.js";
import { generateIntegrationTests } from "./generators/testGenerator.js";
import { generateCodeReview } from "./generators/reviewGenerator.js";

function buildPrompt(code, framework, apiTitle, baseUrl) {
  return `You are a Senior Backend & Security Engineer. Analyze the following ${framework} backend route/controller code and return ONLY valid JSON (no markdown code fences) matching this schema:
{
  "openapiJson": { ...valid OpenAPI 3.0.3 JSON object... },
  "review": {
    "score": 0-100 integer,
    "grade": "A"|"B"|"C"|"D",
    "findings": [
      {
        "id": "kebab-case-id",
        "severity": "high"|"medium"|"low",
        "category": "Security"|"Input Validation"|"Reliability"|"Authorization"|"Performance",
        "title": "short title",
        "line": 1,
        "description": "why it matters",
        "recommendation": "actionable fix",
        "snippet": "concise code snippet"
      }
    ],
    "hardenedCode": "improved version of the input code with validation, error handling, and rate limiting"
  },
  "testsCode": "complete ready-to-run Jest+Supertest (Express) or Pytest (FastAPI/Flask) test suite covering happy paths, 400 validation errors, and 401/403 auth edge cases"
}

API Title: ${apiTitle || "SpecFlow Analyzed API"}
Base URL: ${baseUrl || "auto-detect"}

SOURCE CODE:
${code}`;
}

function safeParseJson(text) {
  if (!text || typeof text !== "string") return null;
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGemini(prompt) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.llmTimeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API responded with HTTP ${res.status}`);
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return safeParseJson(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAI(prompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.llmTimeoutMs);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.openaiApiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.openaiModel,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "Return strictly valid JSON matching the requested schema.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI API responded with HTTP ${res.status}`);
    }
    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content || "";
    return safeParseJson(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeApiCode(input) {
  const startedAt = Date.now();
  const parsed = parseBackendCode(input.code, input.framework);
  const options = {
    apiTitle: input.apiTitle || "SpecFlow Analyzed API",
    baseUrl: input.baseUrl,
  };

  // Always compute deterministic baseline outputs (guaranteed valid structure)
  const baselineOpenApi = generateOpenApiSpec(parsed, options);
  const baselinePostman = generatePostmanCollection(parsed, options);
  const baselineTests = generateIntegrationTests(parsed, options);
  const baselineReview = generateCodeReview(parsed, input.code);

  const activeProvider = getActiveLlmProvider();
  let mode = "demo-static";
  let providerUsed = "static-ast-engine";
  let fallbackReason = null;

  let openapi = baselineOpenApi;
  let postman = baselinePostman;
  let tests = baselineTests;
  let review = baselineReview;

  if (activeProvider) {
    try {
      const prompt = buildPrompt(input.code, parsed.framework, options.apiTitle, options.baseUrl);
      const llmResult = activeProvider === "gemini" ? await callGemini(prompt) : await callOpenAI(prompt);

      if (llmResult?.openapiJson?.openapi && llmResult?.openapiJson?.paths) {
        openapi = {
          json: llmResult.openapiJson,
          yaml: yaml.dump(llmResult.openapiJson, { indent: 2, lineWidth: 100, noRefs: true }),
        };
      }

      if (typeof llmResult?.testsCode === "string" && llmResult.testsCode.trim().length > 40) {
        tests = {
          ...baselineTests,
          code: llmResult.testsCode,
        };
      }

      if (Array.isArray(llmResult?.review?.findings)) {
        const findings = llmResult.review.findings;
        const score = Number.isFinite(llmResult.review.score)
          ? Math.max(0, Math.min(100, Math.round(llmResult.review.score)))
          : baselineReview.score;
        review = {
          score,
          grade: llmResult.review.grade || (score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : "D"),
          summary: {
            total: findings.length,
            high: findings.filter((f) => f.severity === "high").length,
            medium: findings.filter((f) => f.severity === "medium").length,
            low: findings.filter((f) => f.severity === "low").length,
          },
          findings,
          hardenedCode:
            typeof llmResult.review.hardenedCode === "string" && llmResult.review.hardenedCode.trim().length > 20
              ? llmResult.review.hardenedCode
              : baselineReview.hardenedCode,
        };
      }

      mode = "llm-live";
      providerUsed = activeProvider;
    } catch (err) {
      fallbackReason = `LLM call failed (${err.message}). Fell back to deterministic static analyzer.`;
      if (config.nodeEnv !== "test") {
        console.warn("[SpecFlow LLM Fallback]", err.message);
      }
    }
  }

  return {
    meta: {
      mode,
      provider: providerUsed,
      framework: parsed.framework,
      endpointsDetected: parsed.endpoints.length,
      protectedEndpoints: parsed.metrics.protectedEndpoints,
      writeEndpoints: parsed.metrics.writeEndpoints,
      analysisTimeMs: Date.now() - startedAt,
      fallbackReason,
      timestamp: new Date().toISOString(),
    },
    endpoints: parsed.endpoints,
    openapi,
    postman,
    tests,
    review,
  };
}
