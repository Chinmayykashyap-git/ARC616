import React, { useEffect, useMemo, useState } from 'react';
import { Check, Footprints, Pencil, RefreshCw, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calculateStepMetrics,
  formatRelativeStepSyncTime,
  isNativeCapacitorApp,
  syncTodayStepsFromHealthConnect,
} from '../../utils/healthSteps';

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export const StepCounterCard: React.FC = () => {
  const { profile, bodyMetrics, latestWeightKg, upsertDailyCheckIn, showToast } = useApp();

  const todayIso = getTodayLocalIso();
  const isNative = isNativeCapacitorApp();
  const dailyStepGoal = profile.dailyStepGoal && profile.dailyStepGoal > 0 ? profile.dailyStepGoal : 10000;
  const activeWeightKg = latestWeightKg > 0 ? latestWeightKg : profile.startingWeightKg;

  const todayMetric = useMemo(
    () => bodyMetrics.find((m) => m.date === todayIso && !m.deleted),
    [bodyMetrics, todayIso]
  );

  const steps = Math.max(0, Math.round(todayMetric?.steps || 0));
  const remaining = Math.max(0, dailyStepGoal - steps);
  const goalHit = steps >= dailyStepGoal;
  const progressPct = Math.min(100, Math.round((steps / Math.max(1, dailyStepGoal)) * 100));

  const { distanceKm, estimatedKcal } = useMemo(
    () => calculateStepMetrics(steps, profile.heightCm, activeWeightKg),
    [activeWeightKg, profile.heightCm, steps]
  );

  const [ringMounted, setRingMounted] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    const raf = requestAnimationFrame(() => setRingMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = ringMounted
    ? circumference * (1 - progressPct / 100)
    : circumference;

  const handleQuickBump = async (delta: number) => {
    const nextSteps = Math.max(0, steps + delta);
    await upsertDailyCheckIn(todayIso, {
      steps: nextSteps,
      stepsSource: 'manual',
      stepsUpdatedAt: new Date().toISOString(),
    });
  };

  const handleSaveManualEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(0, parseInt(editValue, 10) || 0);
    await upsertDailyCheckIn(todayIso, {
      steps: parsed,
      stepsSource: 'manual',
      stepsUpdatedAt: new Date().toISOString(),
    });
    setEditing(false);
  };

  const handleNativeSync = async () => {
    if (!isNative || syncing) return;
    setSyncing(true);
    try {
      const res = await syncTodayStepsFromHealthConnect({
        heightCm: profile.heightCm,
        weightKg: activeWeightKg,
        silentOnly: false,
      });
      if (res.available && res.granted && res.steps !== null) {
        await upsertDailyCheckIn(todayIso, {
          steps: res.steps,
          stepsSource: 'health_connect',
          stepsUpdatedAt: res.syncedAt || new Date().toISOString(),
        });
        showToast(`Synced ${res.steps.toLocaleString()} steps from Health Connect`);
      } else {
        showToast(res.reason || 'Health Connect step sync unavailable');
      }
    } finally {
      setSyncing(false);
    }
  };

  const relativeSynced = formatRelativeStepSyncTime(todayMetric?.stepsUpdatedAt);

  return (
    <div
      data-testid="home-step-counter-card"
      className="rounded-[20px] arc-card p-4 space-y-3.5"
    >
      {/* Top Row: Ring + Headline Count */}
      <div className="flex items-center gap-4">
        <div className="relative w-[82px] h-[82px] shrink-0 flex items-center justify-center">
          <svg className="w-[82px] h-[82px] -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="3.5"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="#9CC8BA"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              className="arc-ring-stroke"
            />
          </svg>
          <div className="absolute flex flex-col items-center justify-center">
            <Footprints className="w-3.5 h-3.5 text-[#9CC8BA] mb-0.5" strokeWidth={1.5} />
            <span className="text-[11px] font-semibold text-[#F2F4F5] tabular-nums leading-none">
              {progressPct}%
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="arc-eyebrow">DAILY STEPS</span>
            {goalHit ? (
              <span className="arc-pill-sage">Goal Hit</span>
            ) : (
              <span className="text-[11px] text-[#838D96] tabular-nums">
                {remaining.toLocaleString()} left
              </span>
            )}
          </div>

          <div className="flex items-baseline flex-wrap">
            <span className="text-[28px] font-semibold tracking-[-0.03em] leading-none text-[#F2F4F5] tabular-nums">
              {steps.toLocaleString()}
            </span>
            <span className="text-xs font-normal text-[#838D96] ml-1.5 tabular-nums">
              / {dailyStepGoal.toLocaleString()} steps
            </span>
          </div>

          {/* Compact Stats Strip: Distance · Est. Burn · Remaining/Goal */}
          <div className="grid grid-cols-3 gap-1.5 pt-1.5 tabular-nums">
            <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] px-2 py-1.5">
              <div className="text-[9px] uppercase tracking-[0.12em] text-[#838D96]">Distance</div>
              <div className="text-xs font-semibold text-[#F2F4F5] mt-0.5">
                {distanceKm.toFixed(1)}
                <span className="text-[10px] font-normal text-[#838D96] ml-0.5">km</span>
              </div>
            </div>
            <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] px-2 py-1.5">
              <div className="text-[9px] uppercase tracking-[0.12em] text-[#838D96]">Est. Burn</div>
              <div className="text-xs font-semibold text-[#F2F4F5] mt-0.5">
                ~{estimatedKcal}
                <span className="text-[10px] font-normal text-[#838D96] ml-0.5">kcal</span>
              </div>
            </div>
            <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] px-2 py-1.5">
              <div className="text-[9px] uppercase tracking-[0.12em] text-[#838D96]">
                {goalHit ? 'Status' : 'Remaining'}
              </div>
              <div className="text-xs font-semibold text-[#9CC8BA] mt-0.5 truncate">
                {goalHit ? 'Target met' : remaining.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Manual Edit Input (when Edit tapped on Web/PWA) */}
      {editing && (
        <form
          onSubmit={handleSaveManualEdit}
          className="flex items-center gap-2 pt-2 border-t border-white/[0.05]"
        >
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder="Enter today's steps"
            autoFocus
            className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0B0D0F] border border-white/[0.08] text-xs font-semibold text-[#F2F4F5] tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
          />
          <button
            type="submit"
            className="min-h-[38px] px-3.5 rounded-xl bg-[#9CC8BA] text-[#0B0D0F] text-xs font-semibold inline-flex items-center gap-1 arc-press"
          >
            <Check className="w-3.5 h-3.5" strokeWidth={2} /> Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel step edit"
            className="w-9 h-9 rounded-xl bg-[#1E2328] flex items-center justify-center text-[#838D96]"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </form>
      )}

      {/* Footer: Android Health Connect Sync OR Web/iOS Manual Quick-Log Pills */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.05]">
        {isNative ? (
          <>
            <span className="arc-pill-sage inline-flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9CC8BA] shrink-0" />
              Health Connect · {relativeSynced}
            </span>
            <button
              type="button"
              disabled={syncing}
              onClick={handleNativeSync}
              data-testid="step-card-sync-btn"
              className="min-h-[32px] px-3 rounded-full bg-[#1E2328] border border-white/[0.06] text-[11px] font-medium text-[#9CC8BA] inline-flex items-center gap-1.5 shrink-0 arc-press disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
              {syncing ? 'Syncing' : 'Sync'}
            </button>
          </>
        ) : (
          <>
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-[10px] font-medium text-[#838D96] shrink-0">
              Manual
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickBump(1000)}
                data-testid="steps-add-1000"
                className="min-h-[30px] px-2.5 rounded-full bg-[#1E2328] border border-white/[0.05] text-[11px] font-medium text-[#F2F4F5] tabular-nums arc-press"
              >
                +1,000
              </button>
              <button
                type="button"
                onClick={() => handleQuickBump(2500)}
                data-testid="steps-add-2500"
                className="min-h-[30px] px-2.5 rounded-full bg-[#9CC8BA]/12 border border-[#9CC8BA]/20 text-[11px] font-medium text-[#9CC8BA] tabular-nums arc-press"
              >
                +2,500
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditValue(String(steps));
                  setEditing((v) => !v);
                }}
                data-testid="steps-edit-btn"
                className="min-h-[30px] px-2.5 rounded-full bg-[#1E2328] border border-white/[0.05] text-[11px] font-medium text-[#838D96] hover:text-[#F2F4F5] inline-flex items-center gap-1 arc-press"
              >
                <Pencil className="w-3 h-3" strokeWidth={1.5} /> Edit
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
