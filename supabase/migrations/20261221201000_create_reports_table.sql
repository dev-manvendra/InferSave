CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id uuid NOT NULL DEFAULT gen_random_uuid(),
  submission_id text NOT NULL,
  report_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS reports_public_id_unique
  ON public.reports (public_id);

CREATE UNIQUE INDEX IF NOT EXISTS reports_submission_id_unique
  ON public.reports (submission_id);

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS report_id uuid REFERENCES public.reports(id),
  ADD COLUMN IF NOT EXISTS submission_key uuid;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reports FROM anon, authenticated;
GRANT ALL ON TABLE public.reports TO service_role;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.leads FROM anon, authenticated;
GRANT ALL ON TABLE public.leads TO service_role;
