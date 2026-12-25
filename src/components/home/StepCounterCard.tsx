import React, { useEffect, useMemo, useState } from 'react';
import { Check, Footprints, Pencil, RefreshCw, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calculateStepMetrics,
  formatRelativeStepSyncTime,
  isNativeCapacitorApp,
  syncTodayStepsFromHealthConnect,
} from '../../utils/healthSteps';
import { isHolidayFestivalActive } from '../../utils/holidayFestival';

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
  const festivalActive = isHolidayFestivalActive();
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
      className={`rounded-[20px] arc-card p-4 space-y-3.5 ${
        festivalActive ? 'border-[#2E7D32]/60 shadow-[0_8px_30px_-12px_rgba(46,125,50,0.35)]' : ''
      }`}
    >
      {/* Top Row: Ring (Christmas Wreath during Holiday Festival) + Headline Count */}
      <div className="flex items-center gap-4">
        <div className="relative w-[86px] h-[86px] shrink-0 flex items-center justify-center">
          <svg className="w-[86px] h-[86px] -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
            {festivalActive ? (
              <>
                <defs>
                  <linearGradient id="festiveWreathGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFD700" />
                    <stop offset="55%" stopColor="#43A047" />
                    <stop offset="100%" stopColor="#F5B041" />
                  </linearGradient>
                </defs>
                {/* Lush pine wreath base ring */}
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#1B5E20"
                  strokeWidth="6.5"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#2E7D32"
                  strokeWidth="4.2"
                  strokeDasharray="4 2.5"
                />
                {/* Golden-emerald festive progress arc */}
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="url(#festiveWreathGrad)"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="arc-ring-stroke"
                />
                {/* Red berry nodes & golden leaf accents studded around wreath */}
                {[0, 60, 120, 180, 240, 300].map((deg, idx) => {
                  const rad = (deg * Math.PI) / 180;
                  const bx = 42 + Math.cos(rad) * radius;
                  const by = 42 + Math.sin(rad) * radius;
                  return (
                    <circle
                      key={deg}
                      cx={bx}
                      cy={by}
                      r={idx % 2 === 0 ? '2.4' : '1.9'}
                      fill={idx % 2 === 0 ? '#D32F2F' : '#FFD700'}
                    />
                  );
                })}
              </>
            ) : (
              <>
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#9CC8BA"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="arc-ring-stroke"
                />
              </>
            )}
          </svg>

          {/* Crimson Christmas Bow at 12 o'clock on the wreath */}
          {festivalActive && (
            <svg
              viewBox="0 0 28 18"
              className="w-6 h-4 absolute -top-1 left-1/2 -translate-x-1/2 pointer-events-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]"
              aria-hidden="true"
            >
              <path d="M14,8 L4,2 L6,11 Z" fill="#D32F2F" />
              <path d="M14,8 L24,2 L22,11 Z" fill="#D32F2F" />
              <path d="M12,9 L9,17" stroke="#B71C1C" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M16,9 L19,17" stroke="#B71C1C" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="14" cy="8" r="2.6" fill="#FFD700" />
            </svg>
          )}

          <div className="absolute flex flex-col items-center justify-center">
            <Footprints
              className={`w-3.5 h-3.5 mb-0.5 ${festivalActive ? 'text-[#FFD700]' : 'text-[#9CC8BA]'}`}
              strokeWidth={1.5}
            />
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
              className={`min-h-[34px] px-3.5 rounded-full text-[11px] inline-flex items-center gap-1.5 shrink-0 arc-press disabled:opacity-50 ${
                festivalActive
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-semibold shadow-[0_0_16px_-4px_rgba(255,215,0,0.5)]'
                  : 'bg-[#1E2328] border border-white/[0.06] font-medium text-[#9CC8BA]'
              }`}
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              {syncing ? 'Syncing' : 'Sync Steps'}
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
                className={`min-h-[30px] px-2.5 rounded-full text-[11px] tabular-nums arc-press ${
                  festivalActive
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-semibold'
                    : 'bg-[#9CC8BA]/12 border border-[#9CC8BA]/20 font-medium text-[#9CC8BA]'
                }`}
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
