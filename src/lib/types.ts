export interface CountrySummary {
  code: string;
  name: string;
  flag: string;
  lat: number;
  lng: number;
  region: string;
  channel_count: number;
  online_count: number;
}

export interface CategorySummary {
  category: string;
  count: number;
}

export interface Channel {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  country_name?: string;
  country_flag?: string;
  language: string;
  category: string;
  logo_url: string | null;
  stream_url: string;
  backup_stream_url: string | null;
  official_website: string | null;
  description: string;
  tags: string[];
  status: "online" | "offline" | "checking";
  is_trending: boolean;
  trending_rank: number | null;
  last_checked_at: string | null;
}

export interface AiAgent {
  id: number;
  code: string;
  name: string;
  department: string;
  role: string;
  status: "active" | "idle" | "paused";
  is_core_live: boolean;
  tasks_completed: number;
  tasks_running: number;
  tasks_failed: number;
  last_run_at: string | null;
  last_report: Record<string, unknown>;
}

export interface AgentTask {
  id: string;
  agent_code: string;
  title: string;
  status: "queued" | "running" | "completed" | "failed";
  payload: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
  completed_at: string | null;
}

export interface DashboardSummary {
  total_channels: number;
  online_channels: number;
  checking_channels: number;
  offline_channels: number;
  total_countries: number;
  active_agents: number;
  total_agents: number;
  categories: CategorySummary[];
  countries: CountrySummary[];
  trending: Channel[];
  global_news: Channel[];
}

export interface EpgProgram {
  id: string;
  title: string;
  description: string;
  category: string;
  start_time: string;
  end_time: string;
  source: string;
  progress: number;
}

export interface EpgBundle {
  now: EpgProgram | null;
  next: EpgProgram | null;
  schedule: EpgProgram[];
  days?: Record<string, EpgProgram[]>;
  available?: boolean;
}

export interface EpgGuideItem {
  channel: Channel;
  now: EpgProgram | null;
  next: EpgProgram | null;
  schedule: EpgProgram[];
}
