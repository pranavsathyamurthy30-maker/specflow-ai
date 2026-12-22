# SpecFlow AI

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-4.19-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Gemini & OpenAI](https://img.shields.io/badge/LLM-Gemini%20%7C%20OpenAI-4285F4?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-slate?style=for-the-badge)

**SpecFlow AI** is an intelligent API Analyzer & Interactive Test/Documentation Studio built for engineering teams. Paste raw **Express.js**, **FastAPI**, or **Flask** route/controller code—or drag and drop a source file—to generate:

- **OpenAPI 3.0.3 Specifications** (toggleable YAML and JSON)
- **Postman Collection v2.1.0 JSON** (with `{{baseUrl}}`, `{{authToken}}`, sample bodies, and status/latency assertions)
- **Automated Integration Tests** (`Jest + Supertest` for Express, `Pytest` for FastAPI/Flask) covering happy paths, `400/422` validation errors, and `401/403` auth edge cases
- **Code Review & Optimization Report** flagging missing input validation, error boundaries, rate limiting, webhook signature checks, IDOR risks, and unbounded pagination—with a readiness score (`A`–`D`)
- **Side-by-Side Diff Viewer** comparing original code against hardened security/reliability suggestions
- **One-Click Repo Export (ZIP)** bundling `docs/openapi.yaml`, `docs/openapi.json`, `docs/postman_collection.json`, `tests/*`, `docs/CODE_REVIEW.md`, and hardened code suggestions so teams can drop the output straight into a repository

---

## Architecture

```mermaid
flowchart LR
    U["Developer / Recruiter Browser"] --> FE["React + Vite + Tailwind UI"]
    FE -->|"POST /api/analyze or /api/analyze/upload"| API["Express.js API Gateway"]
    API --> SEC["Helmet + CORS + Rate Limit + Multer"]
    SEC --> VAL["Request Validator (Size / Framework / MIME)"]
    VAL --> PARSE["Static AST/Regex Parser (Express, FastAPI, Flask)"]
    PARSE --> BASE["Deterministic Generators (OpenAPI, Postman, Tests, Review)"]
    PARSE --> LLM{"API Key Configured?"}
    LLM -->|"Yes (Gemini / OpenAI)"| AI["LLM Orchestrator (Timeout + Safe JSON Parser)"]
    LLM -->|"No (Demo Mode)"| OUT["Unified JSON Studio Payload"]
    AI -->|"Valid Response"| OUT
    AI -.->|"Timeout / Error Fallback"| BASE
    BASE --> OUT
    OUT --> FE
    FE --> ZIP["Client-Side JSZip Repo Bundle Export"]
```

---

## Project Structure

```text
specflow-ai/
├── package.json                       # Monorepo convenience scripts
├── docker-compose.yml                 # Local multi-service container setup
├── README.md
├── backend/
│   ├── .env.example                   # Optional Gemini/OpenAI keys & limits
│   ├── Dockerfile
│   ├── package.json
│   ├── src/
│   │   ├── server.js                  # Express app, Helmet, CORS, Multer, routes
│   │   ├── config/env.js              # Env parsing & active LLM provider selector
│   │   ├── middleware/
│   │   │   ├── errorHandler.js        # Centralized operational error responses
│   │   │   └── validateRequest.js     # Payload size & framework allowlist checks
│   │   └── services/
│   │       ├── codeParser.js          # Static parser for Express, FastAPI, Flask
│   │       ├── llmService.js          # Gemini/OpenAI REST calls + fallback logic
│   │       ├── sampleSnippets.js      # 3 built-in demo APIs
│   │       └── generators/
│   │           ├── openapiGenerator.js
│   │           ├── postmanGenerator.js
│   │           ├── testGenerator.js
│   │           └── reviewGenerator.js
│   └── tests/
│       └── analyzer.test.js           # Node built-in test runner suite
└── frontend/
    ├── .env.example
    ├── Dockerfile
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx                    # Split-pane studio layout & state
        ├── index.css                  # Dark-mode dev-tool styles
        ├── services/api.js            # Fetch client for backend endpoints
        ├── utils/exportBundle.js      # JSZip one-click export & Markdown report
        └── components/
            ├── Header.jsx             # Live/Demo mode badge & Export trigger
            ├── CodeInputPanel.jsx     # Line-numbered editor & drag-drop upload
            ├── OutputTabs.jsx         # Tabbed OpenAPI/Postman/Tests/Review/Diff
            ├── ReviewPanel.jsx        # Readiness gauge & severity filter cards
            └── DiffViewer.jsx         # Line-by-line LCS side-by-side diff
```

---

## Quick Start & Demo Mode (Zero API Key Required)

Recruiters and reviewers can run **SpecFlow AI** immediately without configuring any paid API key. When `GEMINI_API_KEY` and `OPENAI_API_KEY` are blank, the backend automatically boots in **Demo Mode (`static-ast-engine`)**, which genuinely parses pasted or uploaded code rather than returning static mock JSON.

### 1. Install Dependencies

```bash
cd specflow-ai
npm run install:all
```

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

*(Optional)* Add a key in `backend/.env` to switch the header badge to **Live LLM**:

```env
LLM_PROVIDER=auto
GEMINI_API_KEY=your_gemini_key_here
# or
OPENAI_API_KEY=your_openai_key_here
```

### 3. Run Backend & Frontend

In two terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev:frontend
```

Or run both with Docker Compose:

```bash
docker compose up --build
```

### 4. Run Automated Tests

```bash
npm run test:backend
```

---

## Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns server status, active mode (`demo-static` or `llm-live`), and configured model. |
| `GET` | `/api/samples` | Returns built-in Express, FastAPI, and Flask sample snippets for instant testing. |
| `POST` | `/api/analyze` | Accepts `{ code, framework, apiTitle, baseUrl }` and returns full studio output. |
| `POST` | `/api/analyze/upload` | Accepts `multipart/form-data` with a `.js`, `.ts`, `.py`, or `.txt` file (in-memory only). |

---

## Development Log: AI-Assisted Workflow

SpecFlow AI was built using an intentional **AI-accelerated, human-verified** workflow—mirroring how modern product teams ship safely with AI coding tools:

### Where AI Tools Accelerated Scaffolding
- **Initial Boilerplate & UI Layout (Cursor / Claude):** Generated the Vite + Tailwind dark-mode skeleton, component props hierarchy, and baseline OpenAPI 3.0.3 / Postman v2.1.0 schema mappings.
- **Regex Drafting for Multi-Framework Routes (ChatGPT / Copilot):** Helped draft initial extraction patterns for Express `router.<method>`, FastAPI `APIRouter(prefix=...)` decorators + Pydantic `BaseModel` classes, and Flask Blueprint `@route(..., methods=[...])` decorators.
- **Sample Fixtures:** Drafted realistic Express Orders, FastAPI Tasks, and Flask Billing/Webhook snippets with intentional gaps (missing validation, missing `try/catch`, missing webhook HMAC checks) so reviewers immediately see meaningful findings.

### What Was Manually Refactored for Reliability & Security
1. **Deterministic Fallback & Zero-Key Demo Guarantee:** AI-generated LLM demos often crash when keys are absent, rate-limited, or return malformed Markdown-wrapped JSON. I manually engineered `llmService.js` to run the deterministic static parser *first* as a guaranteed baseline, wrap LLM `fetch` calls in `AbortController` timeouts, sanitize fenced JSON with `safeParseJson()`, and validate structural fields (`openapiJson.paths`) before overwriting baseline outputs.
2. **File Upload Hardening:** Replaced naive disk-based `multer` setup with `memoryStorage()`, strict extension allowlisting (`/\.(js|mjs|cjs|ts|py|txt)$/i`), and `MAX_CODE_BYTES` payload caps to prevent path traversal, executable uploads, and disk exhaustion.
3. **API Abuse & Error Hygiene:** Added `helmet`, explicit `CORS_ORIGIN` parsing, `express-rate-limit` on `/api/analyze*`, and centralized `AppError` handling so unexpected runtime exceptions never leak stack traces to clients.
4. **Side-by-Side Diff Safety:** Added a matrix-size guard (`350` lines) in `DiffViewer.jsx` around the LCS algorithm so pasting large controller files degrades smoothly to linear line comparison instead of freezing the browser tab.
5. **Automated Test Verification:** Wrote `backend/tests/analyzer.test.js` using Node's native test runner to verify route detection, Pydantic model parsing, webhook security findings, Postman v2.1.0 schema URIs, and edge-case test assertions.
