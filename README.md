# InferSafe — LLM Cost Optimization Platform

InferSafe is a free web app for estimating LLM workload costs and potential optimization savings. Visitors can describe a workload in plain English or enter it manually, review model and pricing-lever recommendations, and view or share a report without creating an account. The cost engine is deterministic; savings remain estimates based on the pricing catalog and stated assumptions.

> **Branding note:** The web UI currently uses the name **InferSafe**. Report email and the optional consultation offer use **Meterline**. Align these names before public launch if they are intended to represent one product.

## Demo Video

<video controls width="100%">
  <source src="videos/Screen%20Recording%202026-12-21%20211203.mp4" type="video/mp4">
  Your browser does not support embedded video. Use the link below to open the recording.
</video>

[Open or download the demo video](<videos/Screen Recording 2026-12-21 211203.mp4>)

## Live Application

(https://infer-save-git-main-dev-manvendras-projects.vercel.app/analyze)

## Screenshots

<details>
<summary>View application screenshots</summary>

### Landing page

![InferSafe landing page](<docs/Screenshot 2026-12-21 210538.png>)

### Plain-English workload intake

![Plain-English workload intake](<docs/Screenshot 2026-12-21 210631.png>)

### Manual workload entry

![Manual workload entry](<docs/Screenshot 2026-12-21 210642.png>)

### Results dashboard and consultation offer

![Results dashboard and consultation offer](<docs/Screenshot 2026-12-21 210732.png>)

### Model recommendations

![Model recommendations and trade-offs](<docs/Screenshot 2026-12-21 210755.png>)

### Optimization breakdown

![Optimization breakdown and calculation order](<docs/Screenshot 2026-12-21 210813.png>)

### Detailed cost and token calculations

![Detailed cost and token calculations](<docs/Screenshot 2026-12-21 210829.png>)

</details>

## Features

- **Plain-English Workload Intake:** Convert natural-language descriptions into structured workload information using an LLM.
- **Manual Workload Entry:** Enter provider, model, request volume, token usage, task type, and quality requirements manually.
- **Multi-Provider Pricing Catalog:** Compare supported models across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, and Together AI.
- **Deterministic Cost Engine:** Calculate input, output, and total monthly and annual expenditure.
- **Model Recommendations:** Compare potentially cheaper models against the workload's stated task and quality preferences; recommendations are estimates, not quality guarantees.
- **Optimization Strategies:** Analyze prompt caching, batch processing, model routing, and committed-capacity opportunities.
- **Savings Dashboard:** Compare current and optimized costs with estimated monthly and annual savings and visual breakdowns.
- **Report Export:** Generate PDF and CSV reports.
- **Report Persistence and Sharing:** Save reports to Supabase, open a public report URL, and share it with report-specific Open Graph/Twitter previews.
- **Optional Lead Capture and Email:** Visitors can submit contact details after seeing their results and opt in to receive their report by email.
- **Meterline Consultation Offer:** Reports with at least $1,000 in estimated monthly savings can show a booking CTA when a scheduling URL is configured.
- **Abuse Protection:** Upstash-backed per-IP rate limits, bounded request sizes, and an atomic $5-per-UTC-day LLM budget.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Validation | Zod |
| AI Workload Extraction | Configurable LLM API; defaults to Gemini Flash-Lite |
| Cost Calculation | TypeScript deterministic calculation engine |
| Database | Supabase / PostgreSQL |
| Rate Limiting and LLM Budget | Upstash Redis |
| Transactional Email | Resend |
| Charts | Recharts |
| PDF Export | jsPDF |
| CSV Export | Custom CSV generation |
| Deployment | Vercel |

## Quick Start

### 1. Prerequisites

Make sure you have installed:

- Node.js 20.9 or newer
- npm
- Git

Supabase credentials are needed to save reports and leads. Upstash credentials
are needed for the protected AI-intake and lead-submission endpoints. The LLM
API key is needed only for plain-English workload extraction; visitors do not
provide their own provider key. Manual analysis works without calling the LLM.

### 2. Clone the repository

```bash
git clone https://github.com/dev-manvendra/InferSave.git
cd InferSave
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Copy `.env.example` to `.env.local` in the project root, then fill in the
values required for the features you intend to run:

```bash
cp .env.example .env.local
```

```env
LLM_API_KEY=your_server_side_llm_api_key
LLM_BASE_URL=
LLM_MODEL=gemini-3.5-flash-lite
LLM_DAILY_SPEND_CAP_USD=5
LLM_INPUT_USD_PER_1M_TOKENS=0.1
LLM_OUTPUT_USD_PER_1M_TOKENS=0.4

UPSTASH_REDIS_REST_URL=your_upstash_rest_url
UPSTASH_REDIS_REST_TOKEN=your_upstash_rest_token

NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
SUPABASE_SECRET_KEY=your_supabase_secret_key

APP_URL=http://localhost:3000
NEXT_PUBLIC_BOOKING_URL=

RESEND_API_KEY=
EMAIL_FROM=
```

**Environment variable reference:**

| Variable | Required for | Purpose / default |
|---|---|---|
| `LLM_API_KEY` | Plain-English intake | Server-side provider API key. Never expose it to the browser. |
| `LLM_BASE_URL` | Optional | Provider API base URL. Defaults to Gemini; `LLM_BASE_API` is a legacy fallback name. |
| `LLM_MODEL` | Optional | Model used for intake. Defaults to `gemini-3.5-flash-lite`. |
| `LLM_DAILY_SPEND_CAP_USD` | Optional | Application-side daily cap; defaults to `$5` per UTC day. |
| `LLM_INPUT_USD_PER_1M_TOKENS` | Optional | Intake input-token estimate; defaults to `0.1`. |
| `LLM_OUTPUT_USD_PER_1M_TOKENS` | Optional | Intake output-token estimate; defaults to `0.4`. |
| `UPSTASH_REDIS_REST_URL` | AI intake and lead submission | HTTPS REST URL for shared rate limits and atomic budget reservations. |
| `UPSTASH_REDIS_REST_TOKEN` | AI intake and lead submission | Server-side Upstash token. |
| `NEXT_PUBLIC_SUPABASE_URL` | Report storage and leads | Supabase project URL. |
| `SUPABASE_SECRET_KEY` | Report storage and leads | Server-side Supabase secret key. Keep private. |
| `APP_URL` | Public report metadata and report links | Canonical app origin, e.g. local `http://localhost:3000` or the deployed HTTPS origin. Server-side only. |
| `NEXT_PUBLIC_BOOKING_URL` | Optional call offer | Public booking URL; offer is hidden when unset. |
| `RESEND_API_KEY` | Optional report email | Resend API key. Keep server-side. |
| `EMAIL_FROM` | Optional report email | Sender address/domain verified with Resend. |

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the `EMBED_*` variables are not read
by this app; do not add them unless a future feature needs them.
`NODE_ENV` and `VERCEL` are supplied by the runtime. Rate limits are currently
10 intake requests per IP per minute and 5 lead submissions per IP per hour.
Configure all `NEXT_PUBLIC_` values in the environment used for the build.

Never commit `.env.local` or expose server-side keys. Apply all SQL migrations
in `supabase/migrations/` to the Supabase project before deploying. They create
the report and lead tables, enforce report-save idempotency, and restrict direct
client access to those tables; server routes use the Supabase secret key.
The AI and lead APIs fail closed when Upstash is missing or unavailable.

See [Abuse Protection](docs/ABUSE_PROTECTION.md),
[Lead Capture and Email](docs/LEAD_CAPTURE.md), and
[Report Sharing](docs/REPORT_SHARING.md) for service setup and behavior.

### 5. Run locally

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 6. Build for production

```bash
npm run build
```

Start the production server locally:

```bash
npm run start
```

### Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

There is no `npm test` script configured yet. See [Automated Tests](TESTS.md)
for the current test inventory and runner limitations.

### 7. Deploy

The recommended deployment platform is Vercel.

1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Configure the environment variables above in Vercel project settings.
4. Apply the Supabase migration.
5. Deploy the application.
6. Test manual and AI intake, report save/share, social metadata, lead capture,
   and email delivery. For non-Vercel production hosting, configure trusted
   proxy IP extraction as described in the abuse-protection documentation.

**Deployment:** https://vercel.com/

## Decisions

### 1. Deterministic Cost Calculation Instead of LLM-Based Calculation

**Decision:** Use a TypeScript calculation engine for pricing and savings rather than asking an LLM to calculate costs.

**Why:** Financial calculations require predictable and reproducible results. LLMs are useful for understanding natural language, but deterministic functions provide better control over arithmetic, pricing rules, and rounding.

### 2. Separate AI Intake from the Cost Engine

**Decision:** Use a configurable LLM API (Gemini Flash-Lite by default) for converting plain-English workload descriptions into structured data, while keeping cost calculations independent.

**Why:** This separates language understanding from financial logic. If AI extraction is unavailable or the daily budget is exhausted, users can still enter workload information manually and use the cost engine.

### 3. Centralized Model and Pricing Catalog

**Decision:** Maintain model information and pricing in a centralized catalog rather than hardcoding prices throughout the application.

**Why:** This makes pricing updates easier, reduces duplicated logic, and allows the calculator and recommendation engine to use consistent pricing information.

### 4. Task-Specific Quality Requirements

**Decision:** Consider workload task type and quality requirements when recommending cheaper models instead of selecting models solely by price.

**Why:** The cheapest model is not necessarily suitable for every workload. A classification task and a complex code-generation task may require very different levels of capability.

### 5. Supabase for Report Persistence

**Decision:** Use Supabase with PostgreSQL to store generated reports and related lead information.

**Why:** It provides managed relational storage, structured data, and a straightforward integration with Next.js. It also creates a foundation for future report retrieval and sharing functionality.

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── intake/
│   │   ├── leads/
│   │   ├── reports/
│   │   └── supabase-health/
│   ├── analyze/
│   ├── report/[publicId]/   # Public page and OG/Twitter image routes
│   ├── results/
├── components/
│   ├── landing/
│   ├── layout/
│   ├── reports/
│   ├── results/
│   ├── ui/
│   └── workload/
├── features/
│   ├── cost-engine/
│   ├── leads/
│   ├── model-catalog/
│   ├── reports/
│   └── workload/
├── lib/
│   ├── ai/
│   ├── rate-limit/
│   ├── security/
│   └── supabase/
└── optimization/            # Recommendation and savings engines

tests/                       # Node.js test files (no npm test script yet)
supabase/migrations/         # Database schema migrations
docs/                        # Abuse protection, email, sharing, and prompts
```

## Documentation

Additional project documentation:

- [Architecture](ARCHITECTURE.md)
- [Build Log](BUILD_LOG.md)
- [Project Retrospective](RETRO.md)
- [Pricing Sources](PRICING_SOURCE.md)
- [Model Quality Tiers](MODEL_TIERS.md)
- [Automated Tests](TESTS.md)
- [Abuse Protection](docs/ABUSE_PROTECTION.md)
- [Lead Capture and Email](docs/LEAD_CAPTURE.md)
- [Report Sharing](docs/REPORT_SHARING.md)

## Future Improvements

- Expand task-specific model evaluation using benchmark datasets.
- Add automated pricing catalog refresh and verification.
- Improve optimization recommendations using real workload evaluation.
- Add authentication and report history.
- Expand provider support and pricing dimensions.
- Introduce monitoring for calculation accuracy and application performance.

## License

No license file is currently present. Choose and add a license before public
distribution.
