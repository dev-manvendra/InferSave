# Public report sharing previews

Shared report pages generate report-specific Open Graph and Twitter metadata.
The image routes under `src/app/report/[publicId]` read the saved report and
render its potential monthly savings, current monthly cost, and optimized
monthly cost with Meterline branding.

Set `NEXT_PUBLIC_APP_URL` to the canonical public application origin. The
metadata includes the report's unique public URL; report contact fields are not
included in either metadata or images.

Before using **Save & Share Report**, apply every SQL migration in
`supabase/migrations/`. The report migration creates `public.reports` and adds
unique indexes on both `public_id` and `submission_id`. The latter makes save
retries idempotent and ensures concurrent retries return the same report URL.
Report reads and writes go through server routes using `SUPABASE_SECRET_KEY`;
the database does not permit direct anon/authenticated table access.

For external preview checks, deploy the application and use a publicly
accessible report URL with the platform's sharing debugger (for example,
Meta's Sharing Debugger or LinkedIn Post Inspector). These tools cannot fetch
localhost or private deployment URLs.

## High-savings call offer

Reports with at least $1,000 in projected monthly savings show a Meterline
booking CTA on the results dashboard and public report. The CTA remains hidden
until `NEXT_PUBLIC_BOOKING_URL` is set to a public HTTP(S) scheduling URL.
Because this is a `NEXT_PUBLIC_` variable, set it in the environment used for
the Next.js build and rebuild after changing it.
