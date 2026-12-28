-- Real XMLTV / EPG schedule for Global TV Network
CREATE TABLE IF NOT EXISTS public.gtv_epg_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.gtv_channels(id) ON DELETE CASCADE,
  channel_slug text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'xmltv',
  updated_at timestamptz DEFAULT now(),
  UNIQUE (channel_id, start_time)
);

CREATE INDEX IF NOT EXISTS idx_gtv_epg_channel_window
  ON public.gtv_epg_programs (channel_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_gtv_epg_window
  ON public.gtv_epg_programs (start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_gtv_epg_slug
  ON public.gtv_epg_programs (channel_slug, start_time);

ALTER TABLE public.gtv_epg_programs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_epg_programs' AND policyname = 'gtv_epg_public_read') THEN
    CREATE POLICY gtv_epg_public_read ON public.gtv_epg_programs FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_epg_programs' AND policyname = 'gtv_epg_insert') THEN
    CREATE POLICY gtv_epg_insert ON public.gtv_epg_programs FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_epg_programs' AND policyname = 'gtv_epg_update') THEN
    CREATE POLICY gtv_epg_update ON public.gtv_epg_programs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_epg_programs' AND policyname = 'gtv_epg_delete') THEN
    CREATE POLICY gtv_epg_delete ON public.gtv_epg_programs FOR DELETE TO anon, authenticated USING (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gtv_epg_programs TO anon, authenticated;
