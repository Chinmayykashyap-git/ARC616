import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { generateUUID } from '../db/database';

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  syncProfileId: string;
}

const STORAGE_KEY = 'arc616_supabase_config_v1';

const DEFAULT_SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://wjwmbqtiyqsyebsbespz.supabase.co';

const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  'sb_publishable_5r5JPIZRhhBJIhpeH-aCCw_G3WP4Tn6';

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseConfig(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      const syncProfileId = parsed.syncProfileId?.trim() || generateUUID();
      if (!parsed.syncProfileId) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            supabaseUrl: parsed.supabaseUrl ?? '',
            supabaseAnonKey: parsed.supabaseAnonKey ?? '',
            syncProfileId,
          })
        );
      }
      return {
        supabaseUrl: (parsed.supabaseUrl || '').trim() || DEFAULT_SUPABASE_URL,
        supabaseAnonKey: (parsed.supabaseAnonKey || '').trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
        syncProfileId,
      };
    }
  } catch {
    // Fallback if localStorage unavailable
  }

  const initial: SupabaseConfig = {
    supabaseUrl: DEFAULT_SUPABASE_URL,
    supabaseAnonKey: DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    syncProfileId: generateUUID(),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // Ignore storage error
  }

  return initial;
}

export function saveSupabaseConfig(partial: Partial<SupabaseConfig>): SupabaseConfig {
  const current = getSupabaseConfig();
  const next: SupabaseConfig = {
    supabaseUrl: (partial.supabaseUrl !== undefined ? partial.supabaseUrl : current.supabaseUrl).trim(),
    supabaseAnonKey: (partial.supabaseAnonKey !== undefined ? partial.supabaseAnonKey : current.supabaseAnonKey).trim(),
    syncProfileId:
      (partial.syncProfileId !== undefined ? partial.syncProfileId : current.syncProfileId).trim() ||
      generateUUID(),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }

  const nextCacheKey = `${next.supabaseUrl}::${next.supabaseAnonKey}`;
  if (nextCacheKey !== cachedKey) {
    cachedClient = null;
    cachedKey = '';
  }

  return next;
}

export function isSupabaseConfigured(cfg?: SupabaseConfig): boolean {
  const active = cfg || getSupabaseConfig();
  return Boolean(
    active.supabaseUrl &&
      active.supabaseUrl.startsWith('http') &&
      active.supabaseAnonKey &&
      active.syncProfileId
  );
}

export function getSupabaseClient(cfg?: SupabaseConfig): SupabaseClient | null {
  const active = cfg || getSupabaseConfig();
  if (!isSupabaseConfigured(active)) return null;

  const key = `${active.supabaseUrl}::${active.supabaseAnonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(active.supabaseUrl, active.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedKey = key;
  return cachedClient;
}

export function formatRelativeSyncTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
