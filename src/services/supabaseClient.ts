import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { generateUUID } from '../db/database';

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  syncProfileId: string;
}

const STORAGE_KEY = 'arc616_supabase_config_v1';

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

function readEnvDefaults(): { url: string; anonKey: string } {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  return { url, anonKey };
}

export function getSupabaseConfig(): SupabaseConfig {
  const env = readEnvDefaults();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      const syncProfileId = parsed.syncProfileId?.trim() || generateUUID();
      if (!parsed.syncProfileId) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            supabaseUrl: parsed.supabaseUrl || '',
            supabaseAnonKey: parsed.supabaseAnonKey || '',
            syncProfileId,
          })
        );
      }
      return {
        supabaseUrl: (parsed.supabaseUrl || '').trim() || env.url,
        supabaseAnonKey: (parsed.supabaseAnonKey || '').trim() || env.anonKey,
        syncProfileId,
      };
    }
  } catch {
    // Fallback if localStorage unavailable
  }

  const initial: SupabaseConfig = {
    supabaseUrl: env.url,
    supabaseAnonKey: env.anonKey,
    syncProfileId: generateUUID(),
  };

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        supabaseUrl: '',
        supabaseAnonKey: '',
        syncProfileId: initial.syncProfileId,
      })
    );
  } catch {
    // Ignore storage write error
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
    // Ignore storage errors
  }

  // Invalidate client cache if URL or key changed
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
