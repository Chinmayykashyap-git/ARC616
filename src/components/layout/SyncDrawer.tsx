import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudDownload,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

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
    profile,
    updateProfile,
    triggerSync,
    handleResolveConflict,
    handleRestoreFromSheets,
    handleExportJSON,
    handleExportCSV,
    handleImportJSON,
  } = useApp();

  const [urlInput, setUrlInput] = useState(profile.appsScriptUrl || '');
  const [tokenInput, setTokenInput] = useState(profile.appsScriptToken || '');
  const [busy, setBusy] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!syncDrawerOpen) return null;

  const saveEndpoint = async () => {
    setBusy(true);
    await updateProfile({ appsScriptUrl: urlInput.trim(), appsScriptToken: tokenInput.trim() });
    setStatusFeedback('Cloud endpoint saved. Verifying connectivity…');
    setBusy(false);
  };

  const doRestore = async () => {
    setBusy(true);
    const res = await handleRestoreFromSheets();
    setStatusFeedback(res.message);
    setBusy(false);
  };

  const onFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await handleImportJSON(text);
    setStatusFeedback(res.message);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-t-3xl bg-obsidian-light border-t border-armour-green p-4 pb-safe space-y-4"
        role="dialog"
        aria-label="Cloud Sync and Backup"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white tracking-wider">SYNC & DATA VAULT</h2>
            <p className="text-xs text-titanium">{syncMessage}</p>
          </div>
          <button
            onClick={() => setSyncDrawerOpen(false)}
            className="touch-target rounded-xl bg-obsidian border border-armour-green/60 flex items-center justify-center text-titanium"
            aria-label="Close Sync Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="arc-panel rounded-xl p-2.5 text-center">
            <div className="text-[10px] text-titanium uppercase">Status</div>
            <div className="font-mono font-bold text-xs text-arc-cyan mt-0.5 truncate">{syncStatus}</div>
          </div>
          <div className="arc-panel rounded-xl p-2.5 text-center">
            <div className="text-[10px] text-titanium uppercase">Queued</div>
            <div className="font-mono font-bold text-sm text-asgard-gold mt-0.5">{syncQueue.length}</div>
          </div>
          <div className="arc-panel rounded-xl p-2.5 text-center">
            <div className="text-[10px] text-titanium uppercase">Last Sync</div>
            <div className="font-mono text-[11px] text-white mt-0.5 truncate">
              {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Local Only'}
            </div>
          </div>
        </div>

        {/* Primary Thumb Action: Sync Now */}
        <button
          onClick={() => triggerSync()}
          disabled={syncStatus === 'SYNCING'}
          className="w-full min-h-[52px] rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-lg tracking-wider flex items-center justify-center gap-2 shadow-arc-glow active:scale-[0.98] transition disabled:opacity-60"
        >
          <RefreshCw className={`w-5 h-5 ${syncStatus === 'SYNCING' ? 'animate-spin' : ''}`} />
          {syncStatus === 'SYNCING' ? 'SYNCHRONIZING…' : `SYNC NOW (${syncQueue.length} QUEUED)`}
        </button>

        {/* Conflict Resolution Panel */}
        {syncConflicts.length > 0 && (
          <div className="arc-panel-crimson rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {syncConflicts.length} Version Conflict(s) Detected
            </div>
            <p className="text-xs text-titanium">
              Remote Google Sheets has a newer version than your offline edit. Choose which version to keep:
            </p>
            {syncConflicts.map((c) => (
              <div key={c.id} className="rounded-xl bg-obsidian/80 border border-stark-crimson/40 p-2.5 space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-asgard-gold">{c.table}</span>
                  <span className="text-titanium">
                    Local v{c.localRecord.version} vs Sheet v{c.remoteRecord.version}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleResolveConflict(c, 'keep_local')}
                    className="min-h-[44px] rounded-xl bg-doom-emerald border border-arc-cyan/50 text-xs font-semibold text-arc-cyan"
                  >
                    Keep Local (Push)
                  </button>
                  <button
                    onClick={() => handleResolveConflict(c, 'keep_remote')}
                    className="min-h-[44px] rounded-xl bg-obsidian border border-asgard-gold/50 text-xs font-semibold text-asgard-gold"
                  >
                    Use Sheet Version
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Google Apps Script Web App Configuration */}
        <div className="arc-panel rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm text-asgard-gold tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> GOOGLE SHEETS CLOUD ENDPOINT
            </span>
            <span className="text-[10px] font-mono text-titanium">10-Tab Apps Script</span>
          </div>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian border border-armour-green/70 text-xs font-mono text-white placeholder:text-titanium/50 focus:outline-none focus:border-arc-cyan"
          />
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Optional ARC616_TOKEN secret"
            className="w-full min-h-[44px] px-3 rounded-xl bg-obsidian border border-armour-green/70 text-xs font-mono text-white placeholder:text-titanium/50 focus:outline-none focus:border-arc-cyan"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={saveEndpoint}
              disabled={busy}
              className="min-h-[46px] rounded-xl bg-doom-emerald border border-armour-green text-white text-xs font-semibold active:scale-95 transition"
            >
              Save Endpoint
            </button>
            <button
              onClick={doRestore}
              disabled={busy || !urlInput.trim()}
              className="min-h-[46px] rounded-xl bg-obsidian border border-asgard-gold/50 text-asgard-gold text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-95 transition"
            >
              <CloudDownload className="w-4 h-4" /> Restore from Sheets
            </button>
          </div>
        </div>

        {/* Offline Backup Export / Import */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={handleExportJSON}
            className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green/70 text-xs font-semibold text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
          >
            <Download className="w-4 h-4 text-arc-cyan" />
            Export JSON
          </button>
          <button
            onClick={handleExportCSV}
            className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green/70 text-xs font-semibold text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
          >
            <FileSpreadsheet className="w-4 h-4 text-asgard-gold" />
            Export CSV
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green/70 text-xs font-semibold text-white flex flex-col items-center justify-center gap-1 py-2 active:scale-95"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
            Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onFileImport} />
        </div>

        {statusFeedback && (
          <div className="rounded-xl bg-doom-emerald/40 border border-arc-cyan/40 p-2.5 text-xs text-arc-cyan flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusFeedback}</span>
          </div>
        )}

        {/* Recent Sync Log */}
        {syncLog.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-titanium">Recent Sync Telemetry</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {syncLog.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="text-[11px] font-mono flex items-center justify-between bg-obsidian/70 border border-armour-green/40 rounded-lg px-2.5 py-1.5"
                >
                  <span className="truncate pr-2 text-titanium-bright">{log.message}</span>
                  <span className="text-titanium shrink-0">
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
