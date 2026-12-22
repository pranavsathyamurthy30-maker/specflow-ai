import dotenv from "dotenv";

dotenv.config();

const parseIntEnv = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = {
  port: parseIntEnv(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  llmProvider: (process.env.LLM_PROVIDER || "auto").toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash",
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || "",
  openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
  rateLimitWindowMs: parseIntEnv(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMaxRequests: parseIntEnv(process.env.RATE_LIMIT_MAX_REQUESTS, 30),
  maxCodeBytes: parseIntEnv(process.env.MAX_CODE_BYTES, 150_000),
  llmTimeoutMs: parseIntEnv(process.env.LLM_TIMEOUT_MS, 25_000),
};

export function getActiveLlmProvider() {
  if (config.llmProvider === "gemini" && config.geminiApiKey) return "gemini";
  if (config.llmProvider === "openai" && config.openaiApiKey) return "openai";
  if (config.llmProvider === "auto") {
    if (config.geminiApiKey) return "gemini";
    if (config.openaiApiKey) return "openai";
  }
  return null;
}
