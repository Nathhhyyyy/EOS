import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Public client project URL & publishable key (safe to ship in frontend; RLS enforces DB access)
const DEFAULT_SUPABASE_URL = 'https://igvtpyvjdatffxojofcm.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TjgABuZDI4TB-MBWDPdlZg_jdZRND4X';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || DEFAULT_SUPABASE_URL;
const supabaseKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export const isOnlineConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
