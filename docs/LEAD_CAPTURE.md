# Lead capture and report email

Apply the SQL migration in `supabase/migrations` before deploying the lead
submission endpoint. The endpoint stores one lead per normalized email and
public report ID. A database-unique idempotency key prevents concurrent retries
from creating duplicate records.

Copy `.env.example` to `.env.local` for local development, then configure:

- `RESEND_API_KEY`: Resend API key. Keep it server-side; do not use a
  `NEXT_PUBLIC_` prefix.
- `EMAIL_FROM`: Sender address verified with Resend.
- `NEXT_PUBLIC_APP_URL`: Public application origin used to construct report
  links and absolute social metadata URLs.

Create a Resend account, generate an API key, and verify the sender domain or
address used in `EMAIL_FROM`. Configure the same variables in your deployment's
server environment; do not commit real credentials.

Report emails use the Meterline HTML template with a plain-text fallback. The
monthly savings amount is read from the validated saved report, and the button
and fallback link both point to that report's unique public URL.

Emails are sent only when the user selects the email opt-in. Resend receives a
stable idempotency key for each email/report pair, and `email_sent_at` is
persisted after successful delivery so later submissions do not send another
email. Delivery successes, failures, and duplicate skips are logged without
logging recipient addresses or provider credentials. If delivery fails, the
lead remains stored and the form reports a retryable error.
