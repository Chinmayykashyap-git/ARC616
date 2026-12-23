import {
  SyncConflict,
  SyncEntity,
  SyncQueueItem,
  SyncStatus,
  SyncTableName,
  UserProfile,
} from '../types';
import { generateUUID, getDB } from '../db/database';
import { appendSyncLog, getAllTablesForExport, restoreFromTableBundle } from '../db/repository';

export interface PingResult {
  reachable: boolean;
  configured: boolean;
  latencyMs?: number;
  message: string;
}

/**
 * Never rely on navigator.onLine alone — perform an actual ping request
 * to the configured Google Apps Script endpoint (or same-origin lightweight fetch fallback).
 */
export async function verifyConnectivity(profile: UserProfile): Promise<PingResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { reachable: false, configured: Boolean(profile.appsScriptUrl), message: 'Browser reports offline' };
  }

  const start = performance.now();

  if (profile.appsScriptUrl && profile.appsScriptUrl.trim().startsWith('http')) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6500);
      const url = new URL(profile.appsScriptUrl.trim());
      url.searchParams.set('action', 'ping');
      if (profile.appsScriptToken) {
        url.searchParams.set('token', profile.appsScriptToken);
      }
      const res = await fetch(url.toString(), {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        return { reachable: false, configured: true, message: `Endpoint HTTP ${res.status}` };
      }
      const data = await res.json().catch(() => ({ ok: true }));
      if (data && data.ok === false) {
        return { reachable: false, configured: true, message: data.error || 'Endpoint rejected ping' };
      }
      return {
        reachable: true,
        configured: true,
        latencyMs: Math.round(performance.now() - start),
        message: 'Google Sheets endpoint online',
      };
    } catch (err) {
      return {
        reachable: false,
        configured: true,
        message: err instanceof Error ? err.message : 'Cloud endpoint unreachable',
      };
    }
  }

  // No cloud endpoint configured yet: verify local PWA origin reachability without relying solely on navigator.onLine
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
      message: 'Internet active — Configure Google Apps Script URL for cloud sync',
    };
  } catch {
    return { reachable: false, configured: false, message: 'Offline (Local IndexedDB active)' };
  }
}

export interface SyncRunResult {
  status: SyncStatus;
  pushed: number;
  conflicts: SyncConflict[];
  message: string;
}

export async function runCloudSync(profile: UserProfile): Promise<SyncRunResult> {
  const db = await getDB();
  const queue = await db.getAll('sync_queue');

  const ping = await verifyConnectivity(profile);
  if (!ping.reachable) {
    return {
      status: 'OFFLINE (LOCAL)',
      pushed: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message: ping.message,
    };
  }

  if (!ping.configured) {
    return {
      status: 'ONLINE',
      pushed: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message:
        queue.length > 0
          ? `${queue.length} local change(s) queued. Add your Google Apps Script URL to sync to Sheets.`
          : 'Online (local-only mode until Google Sheets endpoint is configured).',
    };
  }

  const now = Date.now();
  const readyItems = queue.filter((q) => !q.nextRetryAt || new Date(q.nextRetryAt).getTime() <= now);

  if (readyItems.length === 0) {
    return {
      status: 'SYNCED',
      pushed: 0,
      conflicts: await db.getAll('sync_conflicts'),
      message: 'All records synced with Google Sheets.',
    };
  }

  try {
    const endpoint = profile.appsScriptUrl.trim();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain avoids CORS preflight issues with Google Apps Script
      body: JSON.stringify({
        action: 'sync_batch',
        token: profile.appsScriptToken || '',
        items: readyItems.map((item) => ({
          queueId: item.queueId,
          table: item.table,
          recordId: item.recordId,
          operation: item.operation,
          payload: item.payload,
        })),
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from Google Apps Script`);
    }

    const result = (await res.json()) as {
      ok: boolean;
      error?: string;
      appliedQueueIds?: string[];
      conflicts?: Array<{
        queueId: string;
        table: SyncTableName;
        recordId: string;
        remoteRecord: SyncEntity;
      }>;
    };

    if (!result.ok) {
      throw new Error(result.error || 'Sync batch failed on server');
    }

    const appliedSet = new Set(result.appliedQueueIds || []);
    let pushed = 0;

    for (const item of readyItems) {
      if (appliedSet.has(item.queueId)) {
        await db.delete('sync_queue', item.queueId);
        pushed++;
      }
    }

    const newConflicts: SyncConflict[] = [];
    if (result.conflicts && result.conflicts.length > 0) {
      for (const c of result.conflicts) {
        const localItem = readyItems.find((q) => q.queueId === c.queueId);
        if (!localItem) continue;
        const conflict: SyncConflict = {
          id: generateUUID(),
          table: c.table,
          recordId: c.recordId,
          localRecord: localItem.payload,
          remoteRecord: c.remoteRecord,
          detectedAt: new Date().toISOString(),
        };
        await db.put('sync_conflicts', conflict);
        // Remove stale item from auto-retry queue until user explicitly resolves conflict
        await db.delete('sync_queue', localItem.queueId);
        newConflicts.push(conflict);
      }
    }

    await appendSyncLog({
      syncedAt: new Date().toISOString(),
      direction: 'push',
      recordsPushed: pushed,
      recordsPulled: 0,
      conflictsDetected: newConflicts.length,
      status: newConflicts.length > 0 ? 'partial' : 'success',
      message:
        newConflicts.length > 0
          ? `Pushed ${pushed} records; ${newConflicts.length} version conflict(s) require review.`
          : `Synced ${pushed} record(s) to Google Sheets cleanly.`,
    });

    await db.put('app_meta', { key: 'lastSyncedAt', value: new Date().toISOString() });

    return {
      status: newConflicts.length > 0 ? 'SYNC ERROR' : 'SYNCED',
      pushed,
      conflicts: await db.getAll('sync_conflicts'),
      message:
        newConflicts.length > 0
          ? `${newConflicts.length} conflict(s) detected — remote has newer version.`
          : `Synced ${pushed} record(s) to Google Sheets.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown sync error';
    // Exponential backoff on queued items (max 5 minutes)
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

export async function restoreAllFromGoogleSheets(profile: UserProfile): Promise<{ ok: boolean; count: number; message: string }> {
  if (!profile.appsScriptUrl || !profile.appsScriptUrl.trim().startsWith('http')) {
    return { ok: false, count: 0, message: 'Configure your Google Apps Script Web App URL first.' };
  }

  try {
    const url = new URL(profile.appsScriptUrl.trim());
    url.searchParams.set('action', 'restore_all');
    if (profile.appsScriptToken) {
      url.searchParams.set('token', profile.appsScriptToken);
    }
    const res = await fetch(url.toString(), { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      ok: boolean;
      error?: string;
      tables?: Partial<Record<SyncTableName, SyncEntity[]>>;
    };
    if (!data.ok || !data.tables) {
      throw new Error(data.error || 'Invalid restore payload from Google Sheets');
    }

    const restored = await restoreFromTableBundle(data.tables, false);
    await appendSyncLog({
      syncedAt: new Date().toISOString(),
      direction: 'full_restore',
      recordsPushed: 0,
      recordsPulled: restored,
      conflictsDetected: 0,
      status: 'success',
      message: `Restored ${restored} record(s) from Google Sheets.`,
    });

    return { ok: true, count: restored, message: `Restored ${restored} records cleanly.` };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      message: err instanceof Error ? err.message : 'Restore failed',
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const syncReg = reg as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } };
        return syncReg.sync?.register('arc616-sync-queue');
      })
      .catch(() => {
        // Background Sync API optional; foreground triggers handle all browsers
      });
  }
}
