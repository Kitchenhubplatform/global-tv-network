import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://xijlibdbpprgjchenuml.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhpamxpYmRicHByZ2pjaGVudW1sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwMzcxNDgsImV4cCI6MjExMDYxMzE0OH0.GU0ESda1SzdGJACFCHsh0thbibwj0vUgfQ4hKhxIaoQ";

export function getSupabaseClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });
}
