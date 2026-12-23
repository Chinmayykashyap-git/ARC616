import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudDownload,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  PlugZap,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getSupabaseConfig, saveSupabaseConfig } from '../../services/supabaseClient';

export const SyncDrawer: React.FC = () => {
  const {
    syncDrawerOpen,
    setSyncDrawerOpen,
    syncStatus,
    syncMessage,
    lastSyncedAt,
    syncQueue,
    syncConflicts,
    syncLog,
    triggerSync,
    handleTestSupabase,
    handleResolveConflict,
    handleRestoreFromCloud,
    handleExportJSON,
    handleExportCSV,
    handleImportJSON,
    showToast,
  } = useApp();

  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [syncProfileId, setSyncProfileId] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!syncDrawerOpen) return;
    const cfg = getSupabaseConfig();
    setSupabaseUrl(cfg.supabaseUrl);
    setSupabaseAnonKey(cfg.supabaseAnonKey);
    setSyncProfileId(cfg.syncProfileId);
  }, [syncDrawerOpen]);

  if (!syncDrawerOpen) return null;

  const persistFields = () =>
    saveSupabaseConfig({
      supabaseUrl,
      supabaseAnonKey,
      syncProfileId,
    });

  const handleCopyProfileId = async () => {
    try {
      await navigator.clipboard.writeText(syncProfileId);
      setCopied(true);
      showToast('Sync Profile ID copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy failed — select and copy manually');
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setStatusFeedback(null);
    const saved = persistFields();
    const res = await handleTestSupabase(saved);
    setStatusFeedback({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleSyncClick = async () => {
    setBusy(true);
    setStatusFeedback(null);
    persistFields();
    await triggerSync();
    setBusy(false);
  };

  const handleRestore = async () => {
    setBusy(true);
    setStatusFeedback(null);
    persistFields();
    const res = await handleRestoreFromCloud();
    setStatusFeedback({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const onFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await handleImportJSON(text);
    setStatusFeedback({ ok: res.ok, text: res.message });
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70"
      onClick={() => setSyncDrawerOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-obsidian-light border-t border-white/[0.08] p-5 pb-safe space-y-4"
        role="dialog"
        aria-label="Cloud Sync and Local Backup"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Sync & Backup Vault</h2>
            <p className="text-xs text-titanium mt-0.5">{syncMessage}</p>
          </div>
          <button
            onClick={() => setSyncDrawerOpen(false)}
            className="w-9 h-9 rounded-full bg-obsidian-elevated flex items-center justify-center text-titanium shrink-0"
            aria-label="Close Sync Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Summary Strip */}
        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="rounded-xl bg-obsidian-elevated p-2.5 text-center">
            <div className="text-[11px] text-titanium">Status</div>
            <div className="text-xs font-semibold text-arc-cyan mt-0.5 truncate">{syncStatus}</div>
          </div>
          <div className="rounded-xl bg-obsidian-elevated p-2.5 text-center">
            <div className="text-[11px] text-titanium">Queued</div>
            <div className="text-sm font-semibold text-white mt-0.5">{syncQueue.length}</div>
          </div>
          <div className="rounded-xl bg-obsidian-elevated p-2.5 text-center">
            <div className="text-[11px] text-titanium">Last Sync</div>
            <div className="text-xs text-white mt-0.5 truncate">
              {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Local Only'}
            </div>
          </div>
        </div>

        {/* Conflict Resolution Panel */}
        {syncConflicts.length > 0 && (
          <div className="arc-panel-crimson rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-rose-200 font-semibold text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {syncConflicts.length} Version Conflict(s) Detected
            </div>
            <p className="text-xs text-titanium">
              Supabase has a newer record than your offline edit. Choose which version to keep:
            </p>
            {syncConflicts.map((c) => (
              <div key={c.id} className="rounded-xl bg-obsidian p-2.5 space-y-2 border border-white/[0.06]">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-white font-medium">{c.table}</span>
                  <span className="text-titanium">
                    Local v{c.localRecord.version} vs Cloud v{c.remoteRecord.version}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleResolveConflict(c, 'keep_local')}
                    className="min-h-[40px] rounded-xl bg-obsidian-elevated text-xs font-semibold text-arc-cyan"
                  >
                    Keep Local
                  </button>
                  <button
                    onClick={() => handleResolveConflict(c, 'keep_remote')}
                    className="min-h-[40px] rounded-xl bg-obsidian-elevated text-xs font-semibold text-white"
                  >
                    Use Cloud
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Supabase Configuration (3 Clean Matte Inter Fields) */}
        <div className="rounded-2xl bg-obsidian p-4 space-y-3 border border-white/[0.06]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-arc-cyan" /> Supabase Cloud Sync
            </span>
            <span className="text-[11px] text-titanium">public.arc616_records</span>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-titanium">Supabase Project URL</span>
            <input
              type="url"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="https://your-project-ref.supabase.co"
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white placeholder:text-titanium/55 focus:outline-none focus:border-arc-cyan"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-titanium">Publishable / Anon Key</span>
            <input
              type="password"
              value={supabaseAnonKey}
              onChange={(e) => setSupabaseAnonKey(e.target.value)}
              placeholder="sb_publishable_... or eyJhbGciOi..."
              className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white placeholder:text-titanium/55 focus:outline-none focus:border-arc-cyan"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-titanium">Sync Profile ID (enter the same ID on another phone)</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={syncProfileId}
                onChange={(e) => setSyncProfileId(e.target.value)}
                placeholder="UUID namespace"
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs text-white tabular-nums focus:outline-none focus:border-arc-cyan"
              />
              <button
                type="button"
                onClick={handleCopyProfileId}
                className="min-h-[44px] px-3 rounded-xl bg-obsidian-elevated border border-white/[0.08] text-xs font-medium text-arc-cyan flex items-center gap-1.5 shrink-0 active:scale-95 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </label>

          {/* Primary Action Row: Sync Now */}
          <button
            type="button"
            onClick={handleSyncClick}
            disabled={busy || syncStatus === 'SYNCING'}
            className="w-full min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${syncStatus === 'SYNCING' ? 'animate-spin' : ''}`} />
            {syncStatus === 'SYNCING' ? 'Syncing…' : `Sync Now (${syncQueue.length} queued)`}
          </button>

          {/* Secondary Action Row: Test Connection & Restore from Cloud */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={busy}
              className="min-h-[44px] rounded-xl bg-obsidian-elevated border border-white/[0.08] text-white text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
            >
              <PlugZap className="w-4 h-4 text-arc-cyan" /> Test Connection
            </button>
            <button
              type="button"
              onClick={handleRestore}
              disabled={busy}
              className="min-h-[44px] rounded-xl bg-obsidian-elevated border border-white/[0.08] text-white text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
            >
              <CloudDownload className="w-4 h-4 text-arc-cyan" /> Restore from Cloud
            </button>
          </div>
        </div>

        {/* Pure Local File Backup (Always Available Offline) */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-titanium">Local File Backup (Offline)</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="min-h-[48px] rounded-xl bg-obsidian-elevated text-xs font-medium text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
            >
              <Download className="w-4 h-4 text-arc-cyan" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[48px] rounded-xl bg-obsidian-elevated text-xs font-medium text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
            >
              <Upload className="w-4 h-4 text-arc-cyan" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[48px] rounded-xl bg-obsidian-elevated text-xs font-medium text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4 text-titanium-bright" />
              Export CSV
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onFileImport} />
          </div>
        </div>

        {statusFeedback && (
          <div
            className={`rounded-xl p-3 text-xs flex items-center gap-2 border ${
              statusFeedback.ok
                ? 'bg-obsidian-elevated border-arc-cyan/40 text-arc-cyan'
                : 'bg-stark-crimson/15 border-stark-crimson/40 text-rose-200'
            }`}
          >
            {statusFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
        )}

        {/* Recent Sync Log */}
        {syncLog.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-titanium">Recent Sync Log</div>
            <div className="divide-y divide-white/[0.06] max-h-32 overflow-y-auto">
              {syncLog.slice(0, 6).map((log) => (
                <div key={log.id} className="text-xs flex items-center justify-between py-2 gap-2">
                  <span className="truncate text-titanium-bright">{log.message}</span>
                  <span className="text-titanium shrink-0 tabular-nums">
                    {new Date(log.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
