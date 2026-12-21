# Abuse protection

The public AI intake and lead-submission endpoints use Upstash Redis for
shared, persistent protection across application instances. Configure
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in local and deployment
server environments. Both are required; if Redis is missing or unavailable,
the endpoints fail closed with HTTP 503 rather than bypassing protection.

## IP rate limits

- AI workload intake: 10 requests per IP per rolling minute.
- Lead submissions: 5 requests per IP per rolling hour.
- Rejections return HTTP 429 with a `Retry-After` header and a
  `retryAfterSeconds` response field.

Production IP identification currently uses Vercel's `x-real-ip` value through
`@vercel/functions`, and validates it as an IP address. Do not derive client IP
from arbitrary `x-forwarded-for` input. Production deployments outside Vercel
must replace the IP adapter with that host's trusted-proxy integration; the
application fails closed if it cannot identify a trusted production IP. Local
development uses one shared local identifier.

## Request and workload limits

- AI intake JSON body: at most 40 KB.
- Workload description: at most 8,000 characters.
- Lead submission JSON body: at most 4 KB.
- Saved report JSON body: at most 256 KB.
- Workloads: at most 20 lines.
- Each workload line: name and model at most 120 characters, ID at most 80
  characters, up to 10 clarifications of at most 300 characters each, at most
  100 million monthly requests, and at most 1 million average input or output
  tokens per request.

Body sizes are checked from both `Content-Length` and the streamed bytes, so a
missing or inaccurate header does not bypass the limit. The intake endpoint
validates the description before reserving budget or calling the model.

## Daily LLM spend cap

The application reserves the maximum estimated cost atomically in Upstash
before calling the LLM. The default cap is `$5` per UTC day
(`LLM_DAILY_SPEND_CAP_USD`). The reservation accounts for the complete system
and user prompt plus a 128-token overhead, and the 2,048-token maximum output.
The cap check and reservation are one Redis Lua operation, so concurrent
requests cannot all spend the same remaining budget.

Prices are configured in USD per million tokens:

- `LLM_INPUT_USD_PER_1M_TOKENS` (default `0.1`)
- `LLM_OUTPUT_USD_PER_1M_TOKENS` (default `0.4`)

These defaults are the existing conservative Gemini Flash-Lite estimates.
Update them to the selected provider/model's current prices whenever
`LLM_MODEL` or `LLM_BASE_URL` changes. After a successful provider response,
reported input/output token usage replaces the reservation with estimated
actual cost. If the provider omits usage, the full reservation is charged;
failed calls release their reservation. Redis stores spend in integer
micro-dollars and uses a UTC date key. Unsettled reservations expire after
48 hours.

When the cap is reached, intake returns HTTP 429, a `Retry-After` value until
the next UTC midnight, and a message that manual entry remains available.
Manual workload entry and deterministic calculations do not use the LLM budget.
If the budget store is unavailable, the AI call is not made.

## Setup and verification

1. Create an Upstash Redis database and copy its REST URL and token into the
   environment. Make sure both values come from the same database, use the
   REST credentials (not a Redis connection password), and keep the token
   server-side.
2. Set the daily cap and token prices; make sure the prices correspond to the
   configured LLM provider and model.
3. Restart the local server or redeploy after changing environment variables.
4. From one client IP, submit 11 intake requests within a minute (invalid JSON
   bodies are sufficient to test the limiter without calling the LLM): the
   first 10 should reach validation and the 11th should return 429. Submit 6
   lead requests within an hour: the first 5 should reach validation and the
   6th should return 429.
5. In a staging environment only, temporarily set a cap below one estimated
   request cost. A valid intake should return `DAILY_CAP_REACHED` with 429 and
   should not call the provider. Restore the `$5` cap afterward.
6. Submit an 8,001-character description and a body larger than 40 KB; both
   should be rejected before the LLM provider is called. Try more than 20
   manual workload lines; the analyzer should reject the draft.

Do not run spend-cap tests against production or share `.env` files, API keys,
or Redis tokens.

## Rate-limit 503 troubleshooting

- `RATE_LIMITING_AUTH_FAILED`: Upstash rejected the token. Copy the REST URL and
  REST token again from the same Upstash database, update the deployment
  environment, and redeploy.
- `RATE_LIMITING_NOT_CONFIGURED`: one or both REST credentials are missing or
  malformed.
- `TRUSTED_IP_UNAVAILABLE`: the production host did not provide a trusted client
  IP. Vercel is supported directly; other hosts need their own trusted-proxy IP
  adapter before production rate limiting can run.
- `RATE_LIMITING_UNAVAILABLE`: Upstash could not be reached. Check the database
  status and the deployment's network access.

The endpoint returns these codes without exposing credentials. Server logs
record the failure category, not the Upstash token.
