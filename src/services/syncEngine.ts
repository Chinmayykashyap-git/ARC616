import {
  SyncConflict,
  SyncEntity,
  SyncQueueItem,
  SyncStatus,
  SyncTableName,
} from '../types';
import { generateUUID, getDB } from '../db/database';
import { appendSyncLog, getAllTablesForExport, restoreFromTableBundle } from '../db/repository';
import {
  getSupabaseClient,
  getSupabaseConfig,
  isSupabaseConfigured,
  SupabaseConfig,
} from './supabaseClient';

const REMOTE_TABLE = 'arc616_records';

interface SupabaseRecordRow {
  user_id: string;
  store_name: SyncTableName;
  record_id: string;
  payload: SyncEntity;
  updated_at: string;
  deleted: boolean;
}

export interface PingResult {
  reachable: boolean;
  configured: boolean;
  latencyMs?: number;
  message: string;
}

/**
 * Verifies real connectivity (never trusting navigator.onLine alone).
 * When Supabase is configured, verifies table reachability on public.arc616_records.
 */
export async function verifyConnectivity(overrideCfg?: SupabaseConfig): Promise<PingResult> {
  const cfg = overrideCfg || getSupabaseConfig();
  const configured = isSupabaseConfigured(cfg);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { reachable: false, configured, message: 'Offline — saving locally to IndexedDB' };
  }

  const start = performance.now();

  if (configured) {
    const client = getSupabaseClient(cfg);
    if (!client) {
      return { reachable: false, configured: false, message: 'Invalid Supabase configuration' };
    }
    try {
      const { error } = await client
        .from(REMOTE_TABLE)
        .select('record_id', { count: 'exact', head: true })
        .eq('user_id', cfg.syncProfileId);

      if (error) {
        return {
          reachable: false,
          configured: true,
          message: `Supabase error: ${error.message}`,
        };
      }
      return {
        reachable: true,
        configured: true,
        latencyMs: Math.round(performance.now() - start),
        message: 'Connected to Supabase cloud vault',
      };
    } catch (err) {
      return {
        reachable: false,
        configured: true,
        message: err instanceof Error ? err.message : 'Supabase endpoint unreachable',
      };
    }
  }

  // Not configured yet: verify local origin reachability
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`./icons/icon-192.svg?ping=${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return {
      reachable: res.ok,
      configured: false,
      latencyMs: Math.round(performance.now() - start),
      message: 'Online (local vault only — add Supabase credentials to enable cloud sync)',
    };
  } catch {
    return { reachable: false, configured: false, message: 'Offline (local IndexedDB active)' };
  }
}

export async function testSupabaseConnection(
  overrideCfg?: SupabaseConfig
): Promise<{ ok: boolean; latencyMs?: number; message: string }> {
  const cfg = overrideCfg || getSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return {
      ok: false,
      message: 'Enter a valid Supabase Project URL, Publishable/Anon Key, and Sync Profile ID.',
    };
  }

  const ping = await verifyConnectivity(cfg);
  return {
    ok: ping.reachable,
    latencyMs: ping.latencyMs,
    message: ping.reachable
      ? `Connected to public.arc616_records (${ping.latencyMs ?? 0} ms)`
      : ping.message,
  };
}

export interface SyncRunResult {
  status: SyncStatus;
  pushed: number;
  pulled: number;
  conflicts: SyncConflict[];
  message: string;
}

export async function runCloudSync(): Promise<SyncRunResult> {
  const db = await getDB();
  const cfg = getSupabaseConfig();
  const queue = await db.getAll('sync_queue');

  const ping = await verifyConnectivity(cfg);
  if (!ping.reachable) {
    return {
      status: ping.configured && navigator.onLine ? 'SYNC ERROR' : 'OFFLINE (LOCAL)',
      pushed: 0,
      pulled: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message: ping.message,
    };
  }

  if (!ping.configured) {
    return {
      status: 'ONLINE',
      pushed: 0,
      pulled: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message:
        queue.length > 0
          ? `${queue.length} local change(s) queued. Add Supabase credentials to sync.`
          : 'Online — local vault active (configure Supabase for cloud sync).',
    };
  }

  const client = getSupabaseClient(cfg);
  if (!client) {
    return {
      status: 'SYNC ERROR',
      pushed: 0,
      pulled: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message: 'Could not initialize Supabase client.',
    };
  }

  const now = Date.now();
  const readyItems = queue.filter((q) => !q.nextRetryAt || new Date(q.nextRetryAt).getTime() <= now);

  let pushed = 0;
  let pulled = 0;
  const newConflicts: SyncConflict[] = [];

  try {
    // 1. PUSH queued offline mutations with version-based conflict protection
    if (readyItems.length > 0) {
      const recordIds = Array.from(new Set(readyItems.map((q) => q.recordId)));
      const { data: existingRemoteRows, error: fetchErr } = await client
        .from(REMOTE_TABLE)
        .select('store_name, record_id, payload, updated_at, deleted')
        .eq('user_id', cfg.syncProfileId)
        .in('record_id', recordIds);

      if (fetchErr) {
        throw new Error(fetchErr.message);
      }

      const remoteMap = new Map<string, SupabaseRecordRow>();
      ((existingRemoteRows as SupabaseRecordRow[] | null) || []).forEach((row) => {
        remoteMap.set(`${row.store_name}::${row.record_id}`, row);
      });

      const rowsToUpsert: SupabaseRecordRow[] = [];
      const itemsToApply: SyncQueueItem[] = [];

      for (const item of readyItems) {
        const key = `${item.table}::${item.recordId}`;
        const existingRemote = remoteMap.get(key);
        const incomingVersion = Number(item.payload.version || 1);
        const incomingUpdated = String(item.payload.updatedAt || item.enqueuedAt);

        if (existingRemote && existingRemote.payload) {
          const remoteVersion = Number(existingRemote.payload.version || 0);
          const remoteUpdated = String(existingRemote.payload.updatedAt || existingRemote.updated_at || '');

          if (
            remoteVersion > incomingVersion ||
            (remoteVersion === incomingVersion && remoteUpdated > incomingUpdated)
          ) {
            const conflict: SyncConflict = {
              id: generateUUID(),
              table: item.table,
              recordId: item.recordId,
              localRecord: item.payload,
              remoteRecord: existingRemote.payload,
              detectedAt: new Date().toISOString(),
            };
            await db.put('sync_conflicts', conflict);
            await db.delete('sync_queue', item.queueId);
            newConflicts.push(conflict);
            continue;
          }
        }

        rowsToUpsert.push({
          user_id: cfg.syncProfileId,
          store_name: item.table,
          record_id: item.recordId,
          payload: item.payload,
          updated_at: incomingUpdated,
          deleted: Boolean(item.operation === 'delete' || item.payload.deleted),
        });
        itemsToApply.push(item);
      }

      if (rowsToUpsert.length > 0) {
        const { error: upsertErr } = await client
          .from(REMOTE_TABLE)
          .upsert(rowsToUpsert, { onConflict: 'user_id,store_name,record_id' });

        if (upsertErr) {
          throw new Error(upsertErr.message);
        }

        for (const item of itemsToApply) {
          await db.delete('sync_queue', item.queueId);
          pushed++;
        }
      }
    }

    // 2. INCREMENTAL PULL of newer remote records since last sync
    const lastSyncMeta = await db.get('app_meta', 'lastSyncedAt');
    const lastSyncIso = lastSyncMeta?.value || '1970-01-01T00:00:00.000Z';

    const { data: pulledRows, error: pullErr } = await client
      .from(REMOTE_TABLE)
      .select('store_name, record_id, payload, updated_at, deleted')
      .eq('user_id', cfg.syncProfileId)
      .gt('updated_at', lastSyncIso);

    if (pullErr) {
      throw new Error(pullErr.message);
    }

    const remoteRows = (pulledRows as SupabaseRecordRow[] | null) || [];
    if (remoteRows.length > 0) {
      const grouped: Partial<Record<SyncTableName, SyncEntity[]>> = {};
      for (const row of remoteRows) {
        if (!row.store_name || !row.payload) continue;
        const arr = grouped[row.store_name] || [];
        arr.push({
          ...row.payload,
          id: row.record_id || row.payload.id,
          deleted: row.deleted || row.payload.deleted,
          updatedAt: row.payload.updatedAt || row.updated_at,
        });
        grouped[row.store_name] = arr;
      }
      pulled = await restoreFromTableBundle(grouped, false);
    }

    const nowIso = new Date().toISOString();
    await db.put('app_meta', { key: 'lastSyncedAt', value: nowIso });

    if (pushed > 0 || pulled > 0 || newConflicts.length > 0) {
      await appendSyncLog({
        syncedAt: nowIso,
        direction: pushed > 0 ? 'push' : 'pull',
        recordsPushed: pushed,
        recordsPulled: pulled,
        conflictsDetected: newConflicts.length,
        status: newConflicts.length > 0 ? 'partial' : 'success',
        message:
          newConflicts.length > 0
            ? `Pushed ${pushed}, pulled ${pulled}; ${newConflicts.length} conflict(s) flagged.`
            : `Synced with Supabase (${pushed} pushed, ${pulled} pulled).`,
      });
    }

    return {
      status: newConflicts.length > 0 ? 'SYNC ERROR' : 'SYNCED',
      pushed,
      pulled,
      conflicts: await db.getAll('sync_conflicts'),
      message:
        newConflicts.length > 0
          ? `${newConflicts.length} conflict(s) detected — review newer cloud version.`
          : pushed > 0 || pulled > 0
          ? `Synced with Supabase (${pushed} pushed, ${pulled} pulled).`
          : 'All records synced with Supabase.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown Supabase sync error';

    // Exponential backoff on failed queue items (capped at 5 minutes)
    for (const item of readyItems) {
      const nextRetryCount = (item.retryCount || 0) + 1;
      const delayMs = Math.min(300000, Math.pow(2, nextRetryCount) * 2000);
      const updated: SyncQueueItem = {
        ...item,
        retryCount: nextRetryCount,
        lastError: msg,
        nextRetryAt: new Date(Date.now() + delayMs).toISOString(),
      };
      await db.put('sync_queue', updated);
    }

    await appendSyncLog({
      syncedAt: new Date().toISOString(),
      direction: 'push',
      recordsPushed: 0,
      recordsPulled: 0,
      conflictsDetected: 0,
      status: 'error',
      message: msg,
    });

    return {
      status: 'SYNC ERROR',
      pushed: 0,
      pulled: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message: msg,
    };
  }
}

export async function resolveConflict(
  conflict: SyncConflict,
  choice: 'keep_local' | 'keep_remote'
): Promise<void> {
  const db = await getDB();
  if (choice === 'keep_remote') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.put(conflict.table, conflict.remoteRecord as any);
  } else {
    const bumped: SyncEntity = {
      ...conflict.localRecord,
      version: Math.max(conflict.localRecord.version || 0, conflict.remoteRecord.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.put(conflict.table, bumped as any);
    await db.put('sync_queue', {
      queueId: generateUUID(),
      table: conflict.table,
      recordId: bumped.id,
      operation: bumped.deleted ? 'delete' : 'upsert',
      payload: bumped,
      enqueuedAt: new Date().toISOString(),
      retryCount: 0,
    });
  }
  await db.delete('sync_conflicts', conflict.id);
}

/**
 * Full cloud restore for a Sync Profile ID on a new phone or cleared browser.
 */
export async function restoreAllFromCloud(): Promise<{ ok: boolean; count: number; message: string }> {
  const cfg = getSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return {
      ok: false,
      count: 0,
      message: 'Configure your Supabase URL, Publishable/Anon Key, and Sync Profile ID first.',
    };
  }

  const client = getSupabaseClient(cfg);
  if (!client) {
    return { ok: false, count: 0, message: 'Unable to initialize Supabase client.' };
  }

  try {
    const { data, error } = await client
      .from(REMOTE_TABLE)
      .select('store_name, record_id, payload, updated_at, deleted')
      .eq('user_id', cfg.syncProfileId);

    if (error) {
      throw new Error(error.message);
    }

    const rows = (data as SupabaseRecordRow[] | null) || [];
    const grouped: Partial<Record<SyncTableName, SyncEntity[]>> = {};

    for (const row of rows) {
      if (!row.store_name || !row.payload) continue;
      const list = grouped[row.store_name] || [];
      list.push({
        ...row.payload,
        id: row.record_id || row.payload.id,
        deleted: row.deleted || row.payload.deleted,
        updatedAt: row.payload.updatedAt || row.updated_at,
      });
      grouped[row.store_name] = list;
    }

    const restored = await restoreFromTableBundle(grouped, false);
    const db = await getDB();
    const nowIso = new Date().toISOString();
    await db.put('app_meta', { key: 'lastSyncedAt', value: nowIso });

    await appendSyncLog({
      syncedAt: nowIso,
      direction: 'full_restore',
      recordsPushed: 0,
      recordsPulled: restored,
      conflictsDetected: 0,
      status: 'success',
      message: `Restored ${restored} record(s) from Supabase.`,
    });

    return {
      ok: true,
      count: restored,
      message:
        rows.length === 0
          ? 'Connected cleanly — no cloud records found yet for this Sync Profile ID.'
          : `Restored ${restored} record(s) from Supabase.`,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      message: err instanceof Error ? err.message : 'Cloud restore failed',
    };
  }
}

export async function exportJSONBackup(): Promise<void> {
  const bundle = await getAllTablesForExport();
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arc616-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportCSVBackup(): Promise<void> {
  const bundle = await getAllTablesForExport();
  const rows: string[] = [
    'table,id,date_or_started,label,weight_or_volume,reps_or_sets,rpe_or_readiness,notes',
  ];

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  for (const w of bundle.tables.WORKOUT_HISTORY) {
    if (w.deleted) continue;
    rows.push(
      [
        'WORKOUT_HISTORY',
        w.id,
        w.completedAt || w.startedAt,
        `C${w.cycleNumber} D${w.dayNumber} ${w.routineTitle}`,
        w.totalVolumeKg,
        w.totalHardSets,
        w.averageRpe,
        w.notes || '',
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const s of bundle.tables.WORKOUT_SETS) {
    if (s.deleted) continue;
    rows.push(
      [
        'WORKOUT_SETS',
        s.id,
        s.completedAt || s.updatedAt,
        s.exerciseName,
        s.weightKg,
        s.reps,
        s.rpe,
        s.setType,
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const m of bundle.tables.BODY_METRICS) {
    if (m.deleted) continue;
    rows.push(
      [
        'BODY_METRICS',
        m.id,
        m.date,
        'Body Metric',
        m.weightKg,
        m.proteinGrams ?? '',
        m.steps ?? '',
        m.notes || '',
      ]
        .map(esc)
        .join(',')
    );
  }

  for (const r of bundle.tables.RECOVERY_LOG) {
    if (r.deleted) continue;
    rows.push(
      [
        'RECOVERY_LOG',
        r.id,
        r.date,
        'Recovery Check-In',
        r.sleepHours,
        r.soreness,
        r.readinessScore,
        r.symptomNotes || '',
      ]
        .map(esc)
        .join(',')
    );
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arc616-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importJSONBackup(fileText: string): Promise<{ ok: boolean; count: number; message: string }> {
  try {
    const parsed = JSON.parse(fileText) as { tables?: Partial<Record<SyncTableName, SyncEntity[]>> };
    if (!parsed || !parsed.tables) {
      return { ok: false, count: 0, message: 'File is not a valid ARC 616 JSON backup.' };
    }
    const count = await restoreFromTableBundle(parsed.tables, false);
    return { ok: true, count, message: `Imported ${count} records into local IndexedDB.` };
  } catch (err) {
    return { ok: false, count: 0, message: err instanceof Error ? err.message : 'JSON parse error' };
  }
}

export function registerBackgroundSyncIfSupported(): void {
  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    navigator.serviceWorker.ready
      .then((reg) => {
        const syncReg = reg as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        };
        return syncReg.sync?.register('arc616-sync-queue');
      })
      .catch(() => {
        // Optional Background Sync API
      });
  }
}
