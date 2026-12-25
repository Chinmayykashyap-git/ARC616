import { createClient } from '@supabase/supabase-js';
import { isNativeAndroidPlatform } from '../utils/nativePlatform';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://wjwmbqtiyqsyebsbespz.supabase.co';

const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  'sb_publishable_5r5JPIZRhhBJIhpeH-aCCw_G3WP4Tn6';

const isNativeAndroid = isNativeAndroidPlatform();

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    // Disable automatic URL detection on native Android so Supabase never races
    // with Capacitor's explicit `appUrlOpen` / `getLaunchUrl` PKCE handler.
    detectSessionInUrl: !isNativeAndroid,
  },
});

export function formatRelativeSyncTime(iso: string | null): string {
  if (!iso) return 'Local only';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
