CREATE TABLE public.hazard_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('accident','flood','security')),
  landmark text NOT NULL,
  detail text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  language text NOT NULL DEFAULT 'sw',
  status text NOT NULL DEFAULT 'received',
  forwarded_to text,
  forward_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hazard_reports TO service_role;
ALTER TABLE public.hazard_reports ENABLE ROW LEVEL SECURITY;
CREATE INDEX hazard_reports_created_at_idx ON public.hazard_reports (created_at DESC);