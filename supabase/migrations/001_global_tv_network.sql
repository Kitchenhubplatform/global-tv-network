
-- Global TV Network Schema (isolated gtv_* tables)
CREATE TABLE IF NOT EXISTS public.gtv_countries (
  code text PRIMARY KEY,
  name text NOT NULL,
  flag text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  region text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.gtv_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  country_code text NOT NULL REFERENCES public.gtv_countries(code) ON DELETE CASCADE,
  language text NOT NULL,
  category text NOT NULL,
  logo_url text,
  stream_url text NOT NULL,
  backup_stream_url text,
  official_website text,
  description text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'offline', 'checking')),
  is_trending boolean NOT NULL DEFAULT false,
  trending_rank integer,
  last_checked_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gtv_channels_country ON public.gtv_channels(country_code);
CREATE INDEX IF NOT EXISTS idx_gtv_channels_category ON public.gtv_channels(category);
CREATE INDEX IF NOT EXISTS idx_gtv_channels_status ON public.gtv_channels(status);

CREATE TABLE IF NOT EXISTS public.gtv_ai_agents (
  id serial PRIMARY KEY,
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  department text NOT NULL,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'idle', 'paused')),
  is_core_live boolean NOT NULL DEFAULT false,
  tasks_completed integer NOT NULL DEFAULT 0,
  tasks_running integer NOT NULL DEFAULT 0,
  tasks_failed integer NOT NULL DEFAULT 0,
  last_run_at timestamptz,
  last_report jsonb DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.gtv_agent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_code text NOT NULL REFERENCES public.gtv_ai_agents(code) ON DELETE CASCADE,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  payload jsonb DEFAULT '{}'::jsonb,
  result jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_gtv_agent_tasks_agent ON public.gtv_agent_tasks(agent_code);
CREATE INDEX IF NOT EXISTS idx_gtv_agent_tasks_created ON public.gtv_agent_tasks(created_at DESC);

CREATE TABLE IF NOT EXISTS public.gtv_user_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL,
  channel_id uuid NOT NULL REFERENCES public.gtv_channels(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(device_id, channel_id)
);

CREATE INDEX IF NOT EXISTS idx_gtv_user_favorites_device ON public.gtv_user_favorites(device_id);

CREATE TABLE IF NOT EXISTS public.gtv_watch_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL,
  channel_id uuid NOT NULL REFERENCES public.gtv_channels(id) ON DELETE CASCADE,
  watched_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gtv_watch_history_device ON public.gtv_watch_history(device_id, watched_at DESC);

-- Enable Row Level Security on all tables
ALTER TABLE public.gtv_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtv_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtv_ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtv_agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtv_user_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtv_watch_history ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for catalog & telemetry tables
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_countries' AND policyname = 'gtv_countries_public_read') THEN
    CREATE POLICY gtv_countries_public_read ON public.gtv_countries FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_channels' AND policyname = 'gtv_channels_public_read') THEN
    CREATE POLICY gtv_channels_public_read ON public.gtv_channels FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_ai_agents' AND policyname = 'gtv_ai_agents_public_read') THEN
    CREATE POLICY gtv_ai_agents_public_read ON public.gtv_ai_agents FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gtv_agent_tasks' AND policyname = 'gtv_agent_tasks_public_read') THEN
    CREATE POLICY gtv_agent_tasks_public_read ON public.gtv_agent_tasks FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

-- Explicit GRANT SELECT to anon/authenticated for Data API exposure
GRANT SELECT ON public.gtv_countries, public.gtv_channels, public.gtv_ai_agents, public.gtv_agent_tasks TO anon, authenticated;
