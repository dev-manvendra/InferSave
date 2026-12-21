# InferSafe — Build Log

## Day 1 — 2026-12-16

**Hours worked:** 6hrs

**Shipped today:**
- Set up the Next.js project using React and TypeScript.
- Created the initial application structure and reusable UI components.
- Built the landing page and workload analysis interface.
- Implemented manual workload input and plain-English input UI.
- Added basic input validation and local workload persistence.

**Learned:**
- Learned how to structure a Next.js application using reusable components.
- Improved understanding of TypeScript, React state management, and frontend architecture.

**Stuck on:**
- No major blockers

**Tomorrow:**
- Implement the AI-powered plain-English workload extraction workflow.

---

## Day 2 — 2026-12-17

**Hours worked:** 7hrs

**Shipped today:**
- Implemented the server-side LLM client.
- Created the AI intake API endpoint.
- Added structured workload extraction using schema validation.
- Implemented error handling and a manual-input fallback.
- Added input-length restrictions and request protection.

**Learned:**
- Learned how to integrate an LLM into a Next.js backend.
- Understood the importance of structured output, schema validation, and keeping API credentials server-side.

**Stuck on:**
- Information retrieval and schema validation

**Tomorrow:**
- Build the model pricing catalog and deterministic cost calculation engine.

---

## Day 3 — 2026-12-18

**Hours worked:** 5hrs

**Shipped today:**
- Developed the LLM model catalog and pricing data structure.
- Integrated pricing information for supported providers.
- Implemented deterministic input-token and output-token cost calculations.
- Added cost breakdown functionality.
- Verified pricing information and documented pricing sources.

**Learned:**
- Learned how different LLM providers structure their API pricing.
- Understood how to calculate estimated LLM costs using token consumption and model-specific pricing.
- Learned why deterministic calculations are preferable to asking an LLM to calculate costs.

**Stuck on:**
- Cost optimization Engine

**Tomorrow:**
- Build the optimization engine and a complete results dashboard.

---

## Day 4 — 2026-12-19

**Hours worked:** 4.5hrs

**Shipped today:**
- Implemented model recommendation and optimization logic.
- Added optimization strategies including model switching, prompt caching, batching, and routing.
- Calculated potential monthly and annual savings.
- Built the unified results dashboard.
- Added cost comparison charts, optimization breakdowns, and recommendations.

**Learned:**
- Learned how to evaluate alternative models against workload requirements.
- Improved understanding of optimization strategies and how to estimate savings without double-counting benefits.
- Learned how to present technical cost analysis through visual dashboards.

**Stuck on:**
- visual dashboard

**Tomorrow:**
- Implement report generation and export functionality.

---

## Day 5 — 2026-12-20

**Hours worked:** 6hrs

**Shipped today:**
- Implemented a unified report structure to combine workload information, cost estimates, and optimization results.
- Added report schema validation.
- Implemented PDF report export.
- Implemented CSV export functionality.

**Learned:**
- Learned how to organize application results into a consistent report structure.
- Improved understanding of report validation and generating downloadable reports in different formats.

**Stuck on:**
-  No major blockers
**Tomorrow:**
- Integrate Supabase for persistent report storage.
- Implement public report URLs and sharing.
- Continue with lead capture, email delivery, security, and remaining project tasks.

---

## Day 6 — 2026-12-21

**Hours worked:** 9hrs

**Shipped today:**
- Integrated Supabase persistence for reports and leads, with public report IDs,
  database migrations, server-side access controls, and retry-safe submissions.
- Built public report pages with per-report metadata and dynamic Open Graph and
  Twitter preview images; added copy-link, social, and native sharing actions.
- Added optional lead capture, associated with the public report, and a
  consultation offer for reports with at least $1,000 in projected monthly
  savings.
- Implemented Resend report emails with HTML and plain-text content, actual
  saved-report savings, a unique report link, and idempotent delivery tracking.
- Added Upstash per-IP rate limiting, request and workload limits, and an
  atomic $5-per-UTC-day LLM budget with reconciliation and fail-closed behavior.
- Prepared architecture documentation covering system design, data flow, technology choices, cost controls, and scaling strategy.
- Ran the full 37-test suite, ESLint, TypeScript checking, and production build.

**Learned:**
- Learned that safe retries across serverless instances need database-level
  uniqueness and idempotency, not only client-side state.
- Learned that public sharing metadata must use absolute URLs and exclude
  private lead details.
- Learned that managed services need both correct code-side schemas and
  environment configuration; a configured sender still must be verified by
  the email provider.

**Stuck on:**
- Final email delivery requires `EMAIL_FROM` to use a domain verified in the
  same Resend account as `RESEND_API_KEY`. Production email and external social
  preview checks remain to be verified after deployment configuration.

