/**
 * Code Review & Optimization analyzer plus hardened-code diff generator.
 */

export function generateCodeReview(parsed, rawCode) {
  const findings = [];

  // 1. Rate limiting check
  if (!parsed.metrics.globalHasRateLimit) {
    findings.push({
      id: "missing-rate-limit",
      severity: "high",
      category: "Security",
      title: "No rate limiting detected on API routes",
      line: 1,
      description:
        "Public and authenticated endpoints without rate limiting are vulnerable to brute-force attempts, credential stuffing, and runaway billing from traffic spikes.",
      recommendation:
        parsed.framework === "express"
          ? "Apply `express-rate-limit` at the router or app level (e.g., 100 req / 15 min per IP; stricter on auth/write routes)."
          : "Attach a rate limiter such as `SlowAPI` (FastAPI) or `Flask-Limiter` (Flask) to mutating and auth routes.",
      snippet:
        parsed.framework === "express"
          ? `const rateLimit = require('express-rate-limit');\nconst apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });\nrouter.use(apiLimiter);`
          : `# Example with Flask-Limiter / SlowAPI\n@limiter.limit("60/minute")`,
    });
  }

  // 2. Per-endpoint checks
  for (const ep of parsed.endpoints) {
    if (["post", "put", "patch"].includes(ep.method) && !ep.hasValidation) {
      findings.push({
        id: `validation-${ep.id}`,
        severity: "high",
        category: "Input Validation",
        title: `Missing schema validation on ${ep.method.toUpperCase()} ${ep.path}`,
        line: ep.lineNumber,
        description:
          "Request body fields are destructured or read directly without strict runtime schema validation, risking type errors, mass-assignment bugs, or malformed database writes.",
        recommendation:
          parsed.framework === "express"
            ? "Validate `req.body` using Zod, Joi, or `express-validator` before calling database or business logic."
            : "Define a strict Pydantic `BaseModel` or Marshmallow schema to enforce types, ranges, and required fields.",
        snippet:
          parsed.framework === "express"
            ? `const schema = z.object({ ${ep.bodyFields
                .slice(0, 3)
                .map((f) => `${f.name}: z.${f.type === "number" || f.type === "integer" ? "number()" : f.type === "array" ? "array(z.any()).min(1)" : "string().min(1)"}`)
                .join(", ")} });\nconst parsed = schema.safeParse(req.body);\nif (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });`
            : `class PayloadSchema(BaseModel):\n    ${ep.bodyFields
                .slice(0, 3)
                .map((f) => `${f.name}: ${f.type === "integer" ? "int" : f.type === "number" ? "float" : "str"}`)
                .join("\n    ")}`,
      });
    }

    if (!ep.hasTryCatch) {
      findings.push({
        id: `error-handling-${ep.id}`,
        severity: "medium",
        category: "Reliability",
        title: `No explicit error boundary in ${ep.method.toUpperCase()} ${ep.path}`,
        line: ep.lineNumber,
        description:
          "Database queries or downstream service calls without try/catch (or an async error wrapper) can trigger unhandled rejections and leak stack traces or hang requests.",
        recommendation:
          parsed.framework === "express"
            ? "Wrap async handlers in `try { ... } catch (err) { next(err); }` and register a centralized Express error middleware."
            : "Handle upstream/DB exceptions explicitly and return sanitized JSON error responses with appropriate HTTP status codes.",
        snippet:
          parsed.framework === "express"
            ? `try {\n  // route logic\n} catch (err) {\n  return next(err);\n}`
            : `try:\n    # route logic\nexcept Exception:\n    raise HTTPException(status_code=500, detail="Internal server error")`,
      });
    }

    if (ep.method === "delete" && !ep.requiresAdmin) {
      findings.push({
        id: `ownership-${ep.id}`,
        severity: "medium",
        category: "Authorization",
        title: `Verify resource ownership on ${ep.method.toUpperCase()} ${ep.path}`,
        line: ep.lineNumber,
        description:
          "Authenticated delete endpoints without an ownership or admin-role check may allow Insecure Direct Object Reference (IDOR) deletions across user accounts.",
        recommendation:
          "Scope the database deletion query by both resource ID and `req.user.id`, or gate it behind an admin RBAC guard.",
        snippet: `// Ensure ownership check before deleting\nif (record.userId !== req.user.id && req.user.role !== 'admin') {\n  return res.status(403).json({ error: 'Forbidden' });\n}`,
      });
    }

    if (ep.path.includes("webhook") && !/signature|hmac|constructEvent|verify/i.test(rawCode)) {
      findings.push({
        id: `webhook-sig-${ep.id}`,
        severity: "high",
        category: "Security",
        title: `Webhook signature verification missing on ${ep.path}`,
        line: ep.lineNumber,
        description:
          "Unverified webhook endpoints accept forged POST payloads from any caller, risking fraudulent state transitions or billing manipulation.",
        recommendation:
          "Verify the provider HMAC signature header (e.g., `Stripe-Signature`) against the raw request body before processing events.",
        snippet: `event = stripe.Webhook.construct_event(raw_body, sig_header, WEBHOOK_SECRET)`,
      });
    }
  }

  // 3. Pagination & query safety hint
  if (/\bfindMany\b|\blist_all\b|\bfind_for_user\b/.test(rawCode) && !/max|Math\.min|le=/.test(rawCode)) {
    findings.push({
      id: "unbounded-pagination",
      severity: "low",
      category: "Performance",
      title: "Unbounded pagination `limit` parameter",
      line: 1,
      description:
        "Allowing clients to pass an arbitrary `limit` value (e.g., `?limit=100000`) can spike database memory and degrade tail latency.",
      recommendation:
        "Clamp `limit` to a safe upper bound (for example, `Math.min(Math.max(Number(limit) || 20, 1), 100)`).",
      snippet: `const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);`,
    });
  }

  // Score calculation (100 base minus weighted penalties)
  const penaltyMap = { high: 15, medium: 8, low: 4 };
  const totalPenalty = findings.reduce((sum, f) => sum + (penaltyMap[f.severity] || 5), 0);
  const score = Math.max(25, Math.min(100, 100 - totalPenalty));

  const hardenedCode = buildHardenedCode(rawCode, parsed);

  return {
    score,
    grade: score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : "D",
    summary: {
      total: findings.length,
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
    },
    findings,
    hardenedCode,
  };
}

function buildHardenedCode(rawCode, parsed) {
  if (parsed.framework === "express") {
    let updated = rawCode;
    if (!parsed.metrics.globalHasRateLimit) {
      const header = `// [SpecFlow AI] Added rate limiting & schema validation imports\nconst rateLimit = require('express-rate-limit');\nconst { z } = require('zod');\n\nconst apiLimiter = rateLimit({\n  windowMs: 15 * 60 * 1000,\n  max: 100,\n  standardHeaders: true,\n  legacyHeaders: false,\n});\n\n`;
      if (updated.includes("const router = express.Router();")) {
        updated = header + updated.replace(
          "const router = express.Router();",
          "const router = express.Router();\nrouter.use(apiLimiter);"
        );
      } else {
        updated = header + updated;
      }
    }

    // Add safe limit clamping
    updated = updated.replace(
      /const\s*\{\s*status,\s*page\s*=\s*1,\s*limit\s*=\s*20\s*\}\s*=\s*req\.query;/g,
      `const { status, page = 1, limit = 20 } = req.query;\n  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);`
    );

    // Replace raw limit usage when clamped
    updated = updated.replace(/\{\s*status,\s*page,\s*limit,/g, "{ status, page: Number(page), limit: safeLimit,");

    // Add basic error-handling comments on routes without try/catch
    if (!/try\s*\{/.test(rawCode)) {
      updated = updated.replace(
        /(router\.(?:get|post|put|patch|delete)\([^\n]+=>\s*\{\n)/g,
        `$1  try {\n`
      );
      updated = updated.replace(
        /(\n  res\.(?:status\(\d+\)\.)?(?:json|send)\([^;]*;\n\}\);)/g,
        `$1`.replace(
          /\}\);$/,
          `  } catch (err) {\n    return next(err);\n  }\n});`
        )
      );
    }

    return updated;
  }

  // Python (FastAPI / Flask) hardened suggestion
  const prefix = `# [SpecFlow AI] Recommended security & reliability additions\n# - Apply rate limiting (SlowAPI / Flask-Limiter)\n# - Enforce strict Pydantic / Marshmallow validation on all POST/PUT/PATCH routes\n# - Wrap DB / external calls in structured try/except blocks\n\n`;
  let updated = prefix + rawCode;
  if (parsed.framework === "flask" && !/try:/.test(rawCode)) {
    updated = updated.replace(
      /(def\s+\w+\([^)]*\):\n)/g,
      `$1    try:\n`
    );
    updated = updated.replace(
      /(\n    return jsonify\([^\n]+\n)/g,
      `$1    except Exception:\n        return jsonify({"error": "Internal server error"}), 500\n`
    );
  }
  return updated;
}
