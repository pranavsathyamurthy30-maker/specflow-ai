import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { config, getActiveLlmProvider } from "./config/env.js";
import { errorHandler, notFoundHandler, AppError } from "./middleware/errorHandler.js";
import { validateAnalyzeRequest } from "./middleware/validateRequest.js";
import { analyzeApiCode } from "./services/llmService.js";
import { sampleSnippets } from "./services/sampleSnippets.js";

const app = express();

// Security headers & CORS
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigin.split(",").map((s) => s.trim()),
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "512kb" }));

// Rate limiter for analysis endpoints
const analyzeLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many analysis requests. Please wait a minute and try again.",
    code: "RATE_LIMITED",
  },
});

// File upload handler (in-memory only, strict extension allowlist)
const ALLOWED_EXTENSIONS = /\.(js|mjs|cjs|ts|py|txt)$/i;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxCodeBytes },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_EXTENSIONS.test(file.originalname)) {
      return cb(new AppError("Only .js, .mjs, .cjs, .ts, .py, or .txt source files are allowed.", 400, "INVALID_FILE_TYPE"));
    }
    cb(null, true);
  },
});

// Health & Mode status endpoint
app.get("/api/health", (_req, res) => {
  const activeProvider = getActiveLlmProvider();
  res.json({
    status: "ok",
    service: "SpecFlow AI Backend",
    mode: activeProvider ? "llm-live" : "demo-static",
    provider: activeProvider || "static-ast-engine",
    model:
      activeProvider === "gemini"
        ? config.geminiModel
        : activeProvider === "openai"
        ? config.openaiModel
        : null,
    timestamp: new Date().toISOString(),
  });
});

// Preloaded sample snippets for instant recruiter demo
app.get("/api/samples", (_req, res) => {
  res.json({ samples: sampleSnippets });
});

// Analyze pasted code
app.post("/api/analyze", analyzeLimiter, validateAnalyzeRequest, async (req, res, next) => {
  try {
    const result = await analyzeApiCode(req.validatedInput);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Analyze uploaded source file
app.post("/api/analyze/upload", analyzeLimiter, upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError("Please attach a backend source file under the `file` field.", 400, "MISSING_FILE");
    }
    const code = req.file.buffer.toString("utf8");
    const result = await analyzeApiCode({
      code,
      framework: (req.body?.framework || "auto").toLowerCase(),
      apiTitle: req.body?.apiTitle || req.file.originalname.replace(/\.[^.]+$/, ""),
      baseUrl: req.body?.baseUrl || "",
      fileName: req.file.originalname,
    });
    res.json({ ...result, uploadedFileName: req.file.originalname, sourceCode: code });
  } catch (err) {
    next(err);
  }
});

app.use(notFoundHandler);
app.use(errorHandler);

if (process.env.NODE_ENV !== "test") {
  app.listen(config.port, () => {
    const activeProvider = getActiveLlmProvider();
    console.log(
      `SpecFlow AI backend running on http://localhost:${config.port} [mode: ${
        activeProvider ? `LLM (${activeProvider})` : "Demo Static Analyzer"
      }]`
    );
  });
}

export default app;
