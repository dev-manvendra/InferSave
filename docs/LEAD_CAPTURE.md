# Lead capture and report email

Apply the SQL migration in `supabase/migrations` before deploying the lead
submission endpoint. The endpoint stores one lead per normalized email and
public report ID. A database-unique idempotency key prevents concurrent retries
from creating duplicate records.

To send report links, configure these server environment variables:

- `RESEND_API_KEY`: Resend API key. Keep it server-side; do not use a
  `NEXT_PUBLIC_` prefix.
- `EMAIL_FROM`: Sender address verified with Resend.
- `NEXT_PUBLIC_APP_URL`: Public application origin used to construct report
  links.

Report emails are sent only when the user selects the email opt-in. Resend
receives a stable idempotency key for each email/report pair, and `email_sent_at`
is persisted after successful delivery so later submissions do not send another
email. If delivery fails, the lead remains stored and the form reports a
retryable error.
