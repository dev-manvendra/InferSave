# Public report sharing previews

Shared report pages generate report-specific Open Graph and Twitter metadata.
The image routes under `src/app/report/[publicId]` read the saved report and
render its potential monthly savings, current monthly cost, and optimized
monthly cost with Meterline branding.

Set `NEXT_PUBLIC_APP_URL` to the canonical public application origin. The
metadata includes the report's unique public URL; report contact fields are not
included in either metadata or images.

For external preview checks, deploy the application and use a publicly
accessible report URL with the platform's sharing debugger (for example,
Meta's Sharing Debugger or LinkedIn Post Inspector). These tools cannot fetch
localhost or private deployment URLs.
