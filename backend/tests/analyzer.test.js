import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseBackendCode } from "../src/services/codeParser.js";
import { generatePostmanCollection } from "../src/services/generators/postmanGenerator.js";
import { generateIntegrationTests } from "../src/services/generators/testGenerator.js";
import { generateCodeReview } from "../src/services/generators/reviewGenerator.js";
import { sampleSnippets } from "../src/services/sampleSnippets.js";

describe("SpecFlow AI — Static Analyzer & Generators", () => {
  it("parses Express routes, auth middleware, query params, and body fields", () => {
    const sample = sampleSnippets.find((s) => s.id === "express-orders");
    const parsed = parseBackendCode(sample.code, "auto");

    assert.equal(parsed.framework, "express");
    assert.equal(parsed.endpoints.length, 5);
    assert.equal(parsed.metrics.protectedEndpoints, 5);

    const postOrder = parsed.endpoints.find((e) => e.method === "post");
    assert.ok(postOrder, "POST route should be detected");
    assert.ok(postOrder.bodyFields.some((f) => f.name === "customerEmail"));
    assert.equal(postOrder.hasValidation, false);

    const patchStatus = parsed.endpoints.find((e) => e.method === "patch");
    assert.equal(patchStatus.requiresAdmin, true);
  });

  it("parses FastAPI APIRouter prefix, Pydantic models, and dependencies", () => {
    const sample = sampleSnippets.find((s) => s.id === "fastapi-tasks");
    const parsed = parseBackendCode(sample.code, "auto");

    assert.equal(parsed.framework, "fastapi");
    assert.equal(parsed.endpoints.length, 5);
    const postTask = parsed.endpoints.find((e) => e.method === "post");
    assert.equal(postTask.path, "/api/v1/tasks");
    assert.ok(postTask.bodyFields.some((f) => f.name === "title"));
    assert.equal(postTask.hasValidation, true);
  });

  it("parses Flask Blueprint routes and detects missing webhook signature", () => {
    const sample = sampleSnippets.find((s) => s.id === "flask-payments");
    const parsed = parseBackendCode(sample.code, "auto");

    assert.equal(parsed.framework, "flask");
    assert.equal(parsed.endpoints.length, 4);

    const review = generateCodeReview(parsed, sample.code);
    assert.ok(review.findings.some((f) => f.id.includes("webhook-sig")));
    assert.ok(review.score >= 25 && review.score <= 100);
  });

  it("generates valid Postman v2.1.0 collection and runnable test suites", () => {
    const sample = sampleSnippets.find((s) => s.id === "express-orders");
    const parsed = parseBackendCode(sample.code, "express");

    const postman = generatePostmanCollection(parsed, { apiTitle: sample.apiTitle });
    assert.equal(
      postman.info.schema,
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    );
    assert.ok(postman.item.length >= 1);

    const tests = generateIntegrationTests(parsed, { apiTitle: sample.apiTitle });
    assert.equal(tests.runner, "jest+supertest");
    assert.ok(tests.code.includes("returns 401 when Authorization header is missing"));
    assert.ok(tests.code.includes("returns 403 when called with a non-admin token"));
    assert.ok(tests.code.includes("returns 400 when request body is empty"));
  });
});
