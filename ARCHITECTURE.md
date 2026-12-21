# Architecture — InferSafe

## 1. System Overview

InferSafe is an LLM cost optimization platform that helps developers estimate their current LLM spending, identify more cost-effective model choices, and discover optimization opportunities.

The system uses Next.js for the frontend and API layer, a deterministic cost calculation and optimization engine, Supabase for report persistence, and an LLM for converting plain-English workload descriptions into structured data.

The platform also provides an optional business-development opportunity: users with significant potential savings can be offered a call with **Meterline** to discuss their optimization needs.

The LLM is used for understanding user input—not for calculating costs. All cost calculations and savings estimates are performed by deterministic application logic.

## 2. System Architecture Diagram

```mermaid
flowchart TD
    A["User"] --> B["Next.js Frontend"]

    B --> C{"Input Method"}

    C -->|"Plain-English Input"| D["Intake API"]
    C -->|"Manual Input"| E["Workload Form"]

    D --> F["LLM Client"]
    F --> G["Structured JSON Extraction"]
    G --> H["Schema Validation"]

    E --> I["Workload Validation"]
    H --> I

    I --> J["User Reviews Workload"]

    J --> K["Cost Calculation Engine"]
    K --> L["Model Catalog and Pricing Data"]
    K --> M["Optimization Engine"]

    M --> N["Recommendations and Savings"]
    N --> O["Report Builder"]

    O --> P["Results Dashboard"]

    P --> Q{"Significant Savings?"}
    Q -->|"Yes"| R["Meterline Call Offer"]
    Q -->|"No"| S["Standard Results"]

    R --> T["Optional Lead Capture"]
    T --> U["Supabase Leads Table"]

    P --> V["Report API"]
    V --> W["Supabase Reports Table"]
    W --> X["Public Report URL"]
    X --> Y["Public Report Page"]

    P --> Z["PDF / CSV Export"]
```

## 3. Technology Stack and Rationale

| Technology | Purpose | Why it was chosen |
|---|---|---|
| Next.js | Frontend and backend API routes | Provides frontend rendering and server-side API functionality in one application. |
| React | User interface | Supports reusable, interactive components for workload input and results dashboards. |
| TypeScript | Application development | Provides type safety and helps prevent data structure errors. |
| Tailwind CSS | Styling | Enables consistent, responsive UI development. |
| Zod | Data validation | Validates incoming requests and structured workload/report data. |
| Supabase | Database and persistence | Provides managed PostgreSQL storage for reports and lead information. |
| Supabase JS | Database access | Allows server-side interaction with Supabase from API routes. |
| LLM API | Plain-English workload extraction | Converts natural-language descriptions into structured workload fields. |
| Recharts | Data visualization | Displays cost comparisons and optimization insights. |
| Resend | Transactional email | Supports sending saved report links to users. |
| Vercel | Deployment | Offers a deployment environment designed for Next.js applications. |

### Architectural decision: deterministic cost calculations

The LLM does not calculate token costs or savings.

Instead, the application uses a deterministic calculation engine with model pricing data. This makes cost calculations reproducible, easier to test, and less dependent on LLM-generated answers.

The LLM is responsible only for interpreting natural-language input and extracting structured fields.

## 4. Data Flow: Plain-English Input to Final Report

### Step 1 — User submits workload

The user describes their LLM usage in plain English or enters the information through the manual workload form.

Example:

> We process around 100,000 support requests per month using an LLM. Each request contains approximately 2,000 input tokens and generates 500 output tokens.

### Step 2 — AI intake and extraction

For plain-English input, the frontend sends the description to the intake API.

The API:
- Validates the request.
- Applies input-size and request limits.
- Sends the description to the server-side LLM client.
- Requests structured JSON output.
- Validates the extracted data using Zod.

The extracted fields may include:
- Provider and model.
- Monthly request volume.
- Average input tokens.
- Average output tokens.
- Task type.
- Quality requirements.

Missing information should remain unknown rather than being silently invented.

### Step 3 — User review

The application displays the extracted workload fields so the user can review and correct them before analysis.

Manual input provides an alternative when AI extraction fails or the user prefers direct entry.

### Step 4 — Cost calculation

The validated workload is passed to the cost calculation engine.

For each workload line, the engine estimates:

**Monthly cost = Input token cost + Output token cost**

Where:

- Input token cost = Monthly input tokens × Input price per token.
- Output token cost = Monthly output tokens × Output price per token.

Pricing is obtained from the application's model catalog and pricing data.

### Step 5 — Optimization analysis

The optimization engine evaluates suitable alternatives and potential cost-saving strategies, such as:

- Switching to a less expensive model when quality requirements allow.
- Using prompt caching for repeated input.
- Batching requests where appropriate.
- Routing simpler tasks to less expensive models.
- Evaluating committed-capacity pricing where supported.

The engine estimates savings using the applicable pricing and workload assumptions.

Savings from different strategies must be combined carefully to avoid double-counting overlapping benefits.

### Step 6 — Report generation

The report builder combines:
- Original workload information.
- Current cost estimates.
- Optimized cost estimates.
- Model comparisons.
- Optimization recommendations.
- Monthly and annual savings estimates.

The result is a structured report validated against the report schema.

### Step 7 — Results and Meterline opportunity

The results dashboard presents the user's current costs, optimized costs, potential savings, and recommendations.

For users whose estimated savings meet a configured high-savings qualification threshold, the application can display an optional **Meterline call offer**.

This offer gives qualified users an opportunity to discuss their LLM cost optimization needs with Meterline.

The offer should:
- Be based on calculated potential savings, not arbitrary user information.
- Clearly communicate the estimated savings behind the offer.
- Remain optional.
- Allow users to continue using and exporting their report without booking a call.

### Step 8 — Lead capture and persistence

If a user chooses to express interest in the Meterline call or save their contact details:

1. The application presents an optional lead form.
2. The user can provide an email address and relevant business details.
3. The lead submission API validates the information.
4. Lead information is stored separately in the Supabase `leads` table.
5. The associated report is referenced through its report ID.

The lead capture process should not prevent users from accessing their analysis results.

### Step 9 — Report persistence and sharing

When the user chooses to save the report:

1. The frontend sends the report and submission ID to the reports API.
2. The API validates the request.
3. The server-side persistence service saves the report in Supabase.
4. A unique public ID is associated with the report.
5. The API returns a public report URL.

The public report page uses a restricted representation of the report. Private lead information, such as email and company details, must not be included in the public response.

### Step 10 — Export and sharing

The user can download report information in PDF or CSV format and share the public report URL.

Optional transactional email can be used to deliver saved report links.

## 5. How LLM Cost and Latency Are Bounded

The application separates natural-language interpretation from deterministic calculations. This is the most important cost-control decision.

### 5.1 Limit LLM usage

The LLM is called only when natural-language input needs to be converted into structured workload data.

Manual workload entry and subsequent cost calculations do not require an LLM call.

### 5.2 Restrict input size

The intake API enforces a maximum input length. This prevents unnecessarily large prompts from increasing token consumption and processing time.

### 5.3 Use structured output

The LLM is instructed to return only the required structured fields.

Zod validation checks the result before it enters the rest of the application. Invalid output is rejected rather than passed into the cost engine.

### 5.4 Apply request timeouts

The LLM client should use a request timeout so that slow provider responses do not leave requests waiting indefinitely.

A timeout should produce a clear error and allow the user to use manual input.

### 5.5 Rate limiting

Rate limits should be applied to the intake API to prevent excessive requests from a single IP address.

The lead submission endpoint should also have its own rate limit.

For production, a shared rate-limiting store such as Redis is preferable to in-memory counters because application instances may run independently.

### 5.6 Daily spending limit

A hard daily budget should be enforced for LLM API usage.

The application should:
- Track estimated or actual LLM usage.
- Reserve budget before making a request.
- Reconcile the reservation after the provider responds.
- Reject new requests when the budget is exhausted.
- Release unused reservations after failures.

The budget check should be concurrency-safe and fail closed if the accounting service is unavailable.

### 5.7 Keep calculations independent of the LLM

Model pricing, cost estimation, and optimization calculations run through deterministic application code.

This avoids additional LLM calls for calculations that can be performed with ordinary code.

### 5.8 Reduce unnecessary processing

Validate input before making external calls, avoid duplicate processing where possible, and reuse existing report results when the same submission is retried.

These measures help control both response time and operating cost.

## 6. Scaling to 10,000 Reports per Day

10,000 reports per day represents an average of approximately:

- 417 reports per hour.
- 6.9 reports per minute.
- 0.12 reports per second.

However, real traffic is unlikely to be evenly distributed. The architecture must handle traffic spikes rather than relying only on the daily average.

### 6.1 Introduce a background job queue

Move non-interactive work, such as report generation emails, expensive processing, and social preview preparation, into background jobs.

A queue such as BullMQ with Redis or a managed queue service would allow workers to process jobs independently of frontend requests.

### 6.2 Scale the application horizontally

Deploy multiple application instances behind a load balancer or use a platform that automatically scales application workloads.

Avoid relying on in-memory state for rate limits, daily spending limits, submission tracking, and job coordination. These should use shared, persistent infrastructure.

### 6.3 Improve database performance

For Supabase/PostgreSQL, I would:

- Add indexes based on actual query patterns.
- Use pagination for report listings.
- Keep public report queries restricted to the required fields.
- Configure connection pooling.
- Monitor slow queries and database connections.
- Establish a report retention policy.

If report volume grows significantly, partitioning or archival strategies may become useful.

### 6.4 Cache reusable data

Cache model pricing and other relatively stable reference data so that the application does not repeatedly fetch or rebuild the same information.

Pricing updates should invalidate the relevant cache.

I would also cache deterministic calculations when the workload, pricing version, and optimization settings are identical.

### 6.5 Separate report generation from delivery

Report persistence should not depend on successful email delivery.

The report should be saved first. Email delivery should happen asynchronously through a background worker, with retries for temporary failures.

This prevents an email provider outage from interrupting report creation.

### 6.6 Add observability

Introduce monitoring for:
- API response times.
- LLM latency and token usage.
- LLM provider errors and timeouts.
- Daily LLM spending.
- Report creation success and failure rates.
- Database query latency.
- Queue length and processing time.
- Rate-limit rejections.

Tools such as Sentry and OpenTelemetry could help identify errors and performance bottlenecks.

### 6.7 Add resilience and provider controls

For production workloads, I would introduce:
- Bounded retries with exponential backoff.
- Idempotency keys for report creation and background jobs.
- Circuit breakers for unreliable external providers.
- Provider-specific concurrency limits.
- A controlled fallback to manual workload entry when AI extraction is unavailable.

Retries should be limited to transient failures and should not create duplicate reports or uncontrolled LLM spending.

### 6.8 Suggested scaled architecture

```mermaid
flowchart TD
    A["Users"] --> B["Load Balancer / CDN"]
    B --> C["Next.js Application Instances"]

    C --> D["API Layer"]
    D --> E["Rate Limiter - Redis"]
    D --> F["Workload Validation"]

    F --> G["LLM Provider"]
    F --> H["Deterministic Cost Engine"]

    H --> I["Optimization Engine"]
    I --> J["Report Service"]

    J --> K["PostgreSQL / Supabase"]
    J --> L["Background Job Queue"]

    L --> M["Worker Instances"]
    M --> N["Email Provider"]
    M --> O["Report Processing"]

    C --> P["Pricing Cache"]
    D --> Q["Monitoring and Logging"]
    M --> Q
    K --> Q
```

## 7. Security and Privacy Considerations

The architecture follows several important security principles:

- Supabase secret keys remain on the server and are never exposed to browser code.
- Database Row Level Security is enabled.
- Public report endpoints should return only explicitly approved fields.
- Lead information is stored separately from public report data.
- Incoming API payloads are validated before processing.
- Request size and frequency are restricted.
- Environment variables and API credentials are not committed to source control.
- Public report IDs should be unpredictable.
- Lead contact information is collected only when users choose to provide it.

A public report URL is intended to be shareable. Users should therefore avoid including confidential workload descriptions or business information in reports they intend to publish.

## 8. Future Improvements

Potential improvements beyond the current MVP include:

1. User accounts and private report history.
2. More LLM providers and continuously updated pricing.
3. Actual usage ingestion from provider billing APIs.
4. Historical cost tracking and budget alerts.
5. More advanced model-quality evaluation.
6. Organization-level workspaces and permissions.
7. Automated optimization recommendations based on real production usage.
8. A more advanced Meterline lead qualification and consultation workflow.

## 9. Summary

InferSafe is designed around a clear separation of responsibilities:

- **Next.js** handles the user interface and API layer.
- **The LLM** interprets natural-language workload descriptions.
- **Zod** validates structured input and report data.
- **The cost engine** performs deterministic cost calculations.
- **The optimization engine** evaluates lower-cost alternatives and savings opportunities.
- **Supabase** stores reports and lead information.
- **Meterline** provides an optional consultation opportunity for users with significant potential savings.
- **Background services** can handle asynchronous tasks as the platform scales.

This architecture keeps the core cost calculation process predictable, limits unnecessary LLM usage, and provides a foundation that can evolve from an MVP into a higher-volume application.