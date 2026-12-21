# Lead capture and report email

Apply every SQL migration in `supabase/migrations/` to your Supabase project in
timestamp order before deploying the lead submission endpoint. If you are not
using the Supabase CLI, run each migration file in the Supabase Dashboard SQL
Editor. The lead migration adds the required report association and email
status fields to an existing `leads` table; the later migration creates report
storage, adds the `report_id` foreign key and `submission_key` fields, and
enables server-only access. The endpoint stores one lead per normalized email
and public report ID. A database-unique idempotency key prevents concurrent
retries from creating duplicate records.

Copy `.env.example` to `.env.local` for local development, then configure:

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: Upstash Redis REST
  credentials used for persistent per-IP lead/intake limits and the atomic
  daily AI spend budget. Keep the token server-side.
- `RESEND_API_KEY`: Resend API key. Keep it server-side; do not use a
  `NEXT_PUBLIC_` prefix.
- `EMAIL_FROM`: Sender address verified with Resend.
- `NEXT_PUBLIC_APP_URL`: Public application origin used to construct report
  links and absolute social metadata URLs.

Create a Resend account, generate an API key, and verify the sender domain or
address used in `EMAIL_FROM`. Configure the same variables in your deployment's
server environment; do not commit real credentials.

If the form returns `EMAIL_SENDER_NOT_VERIFIED`, set `EMAIL_FROM` to an address
on a domain that is verified in the same Resend account as `RESEND_API_KEY`.
`RESEND_AUTH_FAILED` means the API key was rejected. The endpoint reports these
failure categories without exposing provider response details or credentials.

Report emails use the Meterline HTML template with a plain-text fallback. The
monthly savings amount is read from the validated saved report, and the button
and fallback link both point to that report's unique public URL.

Emails are sent only when the user selects the email opt-in. Resend receives a
stable idempotency key for each email/report pair, and `email_sent_at` is
persisted after successful delivery so later submissions do not send another
email. Delivery successes, failures, and duplicate skips are logged without
logging recipient addresses or provider credentials. If delivery fails, the
lead remains stored and the form reports a retryable error.

See [ABUSE_PROTECTION.md](./ABUSE_PROTECTION.md) for rate limits, payload
limits, trusted IP handling, and daily LLM budget configuration.
