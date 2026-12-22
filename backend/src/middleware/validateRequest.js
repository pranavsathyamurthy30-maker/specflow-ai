import { config } from "../config/env.js";
import { AppError } from "./errorHandler.js";

const ALLOWED_FRAMEWORKS = new Set(["auto", "express", "flask", "fastapi"]);

export function validateAnalyzeRequest(req, _res, next) {
  const { code, framework = "auto", apiTitle, baseUrl } = req.body || {};

  if (typeof code !== "string" || code.trim().length < 10) {
    return next(
      new AppError(
        "Please provide at least 10 characters of backend route/controller code.",
        400,
        "INVALID_CODE"
      )
    );
  }

  if (Buffer.byteLength(code, "utf8") > config.maxCodeBytes) {
    return next(
      new AppError(
        `Source code exceeds the ${Math.round(config.maxCodeBytes / 1024)}KB limit.`,
        413,
        "CODE_TOO_LARGE"
      )
    );
  }

  const normalizedFramework = String(framework).toLowerCase();
  if (!ALLOWED_FRAMEWORKS.has(normalizedFramework)) {
    return next(
      new AppError(
        `Unsupported framework "${framework}". Use auto, express, flask, or fastapi.`,
        400,
        "INVALID_FRAMEWORK"
      )
    );
  }

  req.validatedInput = {
    code,
    framework: normalizedFramework,
    apiTitle: typeof apiTitle === "string" && apiTitle.trim() ? apiTitle.trim().slice(0, 80) : "",
    baseUrl: typeof baseUrl === "string" && baseUrl.trim() ? baseUrl.trim().replace(/\/+$/, "") : "",
    fileName: typeof req.body?.fileName === "string" ? req.body.fileName.trim().slice(0, 120) : "",
  };

  next();
}
