import React, { useEffect, useMemo, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ArcLogo } from '../common/ArcLogo';
import {
  buildMonthlyReview,
  buildWeeklyReview,
  formatSleepDuration,
} from '../../services/reviewEngine';
import { generateAndShareReviewPoster } from '../../utils/reviewPoster';

export type ReviewStoryType = 'weekly' | 'monthly';

interface Props {
  open: boolean;
  type: ReviewStoryType;
  onClose: () => void;
  endDateOverride?: string;
  yearMonthOverride?: string;
}

const SparklineSVG: React.FC<{ points: { label: string; weight: number }[] }> = ({ points }) => {
  if (points.length < 2) {
    return (
      <div className="h-28 rounded-2xl bg-[#14181B] border border-[#1E2328] flex items-center justify-center text-xs text-[#838D96]">
        Log 2+ weigh-ins to trace trajectory
      </div>
    );
  }
  const vals = points.map((p) => p.weight);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.2, max - min);
  const W = 320;
  const H = 104;
  const padX = 14;
  const padY = 16;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (W - padX * 2);
    const y = padY + (1 - (p.weight - min) / span) * (H - padY * 2);
    return { x, y };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24 overflow-visible">
        <path
          d={pathD}
          fill="none"
          stroke="#9CC8BA"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={idx === 0 || idx === coords.length - 1 ? 4 : 2.5}
            fill={idx === coords.length - 1 ? '#FFFFFF' : '#9CC8BA'}
          />
        ))}
      </svg>
      <div className="flex items-center justify-between text-[11px] text-[#838D96] tabular-nums mt-1">
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
      </div>
    </div>
  );
};

export const ReviewStoryModal: React.FC<Props> = ({
  open,
  type,
  onClose,
  endDateOverride,
  yearMonthOverride,
}) => {
  const { profile, bodyMetrics, workouts, sets, exercises, recoveryLog, showToast } = useApp();
  const [slideIdx, setSlideIdx] = useState(0);
  const [savingPoster, setSavingPoster] = useState(false);

  const nowDate = new Date();
  const todayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(
    nowDate.getDate()
  ).padStart(2, '0')}`;
  const endDate = endDateOverride || todayIso;
  const yearMonth = yearMonthOverride || todayIso.slice(0, 7);

  const weekly = useMemo(
    () => buildWeeklyReview(endDate, bodyMetrics, workouts, profile, recoveryLog),
    [bodyMetrics, endDate, profile, recoveryLog, workouts]
  );

  const monthly = useMemo(
    () => buildMonthlyReview(yearMonth, bodyMetrics, workouts, profile, sets, exercises, recoveryLog),
    [bodyMetrics, exercises, profile, recoveryLog, sets, workouts, yearMonth]
  );

  const totalSlides = type === 'weekly' ? 6 : 7;

  useEffect(() => {
    if (open) setSlideIdx(0);
  }, [open, type]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIdx((cur) => (cur < totalSlides - 1 ? cur + 1 : cur));
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((cur) => (cur > 0 ? cur - 1 : 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, totalSlides]);

  if (!open) return null;

  const handleStageTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.35) {
      setSlideIdx((cur) => Math.max(0, cur - 1));
    } else if (slideIdx < totalSlides - 1) {
      setSlideIdx((cur) => Math.min(totalSlides - 1, cur + 1));
    } else {
      onClose();
    }
  };

  const handleSaveCard = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (savingPoster) return;
    setSavingPoster(true);
    try {
      const outcome = await generateAndShareReviewPoster({
        kind: type,
        athleteName: profile.athleteName || 'Athlete',
        weekly,
        monthly,
      });
      showToast(outcome === 'shared' ? 'Review card shared' : 'Review card saved as PNG');
    } catch {
      showToast('Could not generate review card');
    } finally {
      setSavingPoster(false);
    }
  };

  const unit = profile.defaultUnit || 'kg';

  const renderWeeklySlide = () => {
    switch (slideIdx) {
      case 0:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                01 · WEEK AT A GLANCE
              </div>
              <h2 className="text-3xl font-semibold text-white tracking-[-0.03em] mt-2">
                {weekly.rangeLabel}
              </h2>
              <p className="text-sm text-[#838D96] mt-1">{weekly.summary}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Workouts</div>
                <div className="text-3xl font-semibold text-white mt-1.5">
                  {weekly.workoutsCompleted}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Days Logged</div>
                <div className="text-3xl font-semibold text-[#9CC8BA] mt-1.5">
                  {weekly.daysLogged}
                  <span className="text-base text-[#838D96] font-normal">/7</span>
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Avg Steps</div>
                <div className="text-2xl font-semibold text-white mt-1.5">
                  {weekly.avgSteps > 0 ? weekly.avgSteps.toLocaleString() : '—'}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Avg Sleep</div>
                <div className="text-2xl font-semibold text-white mt-1.5">
                  {formatSleepDuration(weekly.avgSleepMinutes)}
                </div>
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                02 · ENERGY BALANCE & WEIGHT
              </div>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="text-[48px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums">
                  {weekly.avgDailyDeficit !== 0
                    ? `${weekly.avgDailyDeficit < 0 ? '—' : '+'}${Math.abs(weekly.avgDailyDeficit).toLocaleString()}`
                    : '—'}
                </span>
                <span className="text-base font-medium text-[#9CC8BA]">kcal/day</span>
              </div>
              <p className="text-xs text-[#838D96] mt-1">
                {weekly.avgDailyDeficit <= 0 ? 'Average Daily Deficit' : 'Average Daily Surplus'} ·{' '}
                {weekly.deficitDaysCount} deficit day{weekly.deficitDaysCount === 1 ? '' : 's'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                  Weight Delta
                </div>
                <div className="text-xl font-semibold text-white mt-1">
                  {weekly.startWeightDisplay !== null && weekly.endWeightDisplay !== null
                    ? `${weekly.startWeightDisplay} → ${weekly.endWeightDisplay} ${unit}`
                    : 'No weigh-ins yet'}
                </div>
              </div>
              {weekly.weightDeltaDisplay !== null && (
                <span className="px-2.5 py-1 rounded-full bg-[#1E2328] text-xs font-semibold text-[#9CC8BA]">
                  {weekly.weightDeltaDisplay > 0 ? '+' : ''}
                  {weekly.weightDeltaDisplay} {unit}
                </span>
              )}
            </div>

            <SparklineSVG points={weekly.weightSparkline} />
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                03 · STRENGTH & VOLUME
              </div>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="text-[46px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums">
                  {weekly.totalTonnageDisplay.toLocaleString()}
                </span>
                <span className="text-base font-medium text-[#9CC8BA]">{unit}</span>
              </div>
              <p className="text-sm text-[#838D96] mt-2">{weekly.tonnageEquivalent}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                  Working Sets
                </div>
                <div className="text-3xl font-semibold text-white mt-1.5">{weekly.totalHardSets}</div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                  New PRs
                </div>
                <div className="text-3xl font-semibold text-[#9CC8BA] mt-1.5">{weekly.prCount}</div>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                04 · SLEEP & RECOVERY RHYTHM
              </div>
              <div className="text-[48px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums mt-3">
                {formatSleepDuration(weekly.avgSleepMinutes)}
              </div>
              <p className="text-xs text-[#838D96] mt-2">
                Average sleep across {weekly.sleepNightsLogged} logged night
                {weekly.sleepNightsLogged === 1 ? '' : 's'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                  Typical Window
                </div>
                <div className="text-lg font-semibold text-white mt-1">
                  {weekly.avgBedtime} → {weekly.avgWakeTime}
                </div>
              </div>
              <span className="text-xs text-[#9CC8BA]">24h clock</span>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Shortest</div>
                <div className="text-2xl font-semibold text-white mt-1">
                  {formatSleepDuration(weekly.shortestSleepMinutes)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Longest</div>
                <div className="text-2xl font-semibold text-[#9CC8BA] mt-1">
                  {formatSleepDuration(weekly.longestSleepMinutes)}
                </div>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                05 · MACRO & STEP CONSISTENCY
              </div>
              <div className="text-3xl font-semibold text-white tracking-[-0.03em] tabular-nums mt-2">
                {weekly.proteinLoggedDays > 0
                  ? `${weekly.proteinHitDays}/${weekly.proteinLoggedDays} Protein Targets Hit`
                  : 'No macro logs yet'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Avg P</div>
                <div className="text-xl font-semibold text-[#9CC8BA] mt-1">
                  {weekly.avgProteinG > 0 ? `${weekly.avgProteinG}g` : '—'}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Avg C</div>
                <div className="text-xl font-semibold text-white mt-1">
                  {weekly.avgCarbsG > 0 ? `${weekly.avgCarbsG}g` : '—'}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5 text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Avg F</div>
                <div className="text-xl font-semibold text-white mt-1">
                  {weekly.avgFatsG > 0 ? `${weekly.avgFatsG}g` : '—'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                  Peak Step Day
                </div>
                <div className="text-lg font-semibold text-white mt-1">
                  {weekly.peakStepDay
                    ? `${weekly.peakStepDay.steps.toLocaleString()} steps`
                    : 'No steps logged'}
                </div>
              </div>
              {weekly.peakStepDay && (
                <span className="px-2.5 py-1 rounded-full bg-[#1E2328] text-xs text-[#9CC8BA]">
                  {weekly.peakStepDay.date}
                </span>
              )}
            </div>
          </div>
        );

      default:
        return (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                  06 · SUNDAY VERDICT
                </div>
                <h2 className="text-2xl font-semibold text-white mt-1">{weekly.rangeLabel}</h2>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-[#14181B] border border-[#9CC8BA]/35 flex flex-col items-center justify-center tabular-nums">
                <span className="text-2xl font-bold text-[#9CC8BA] leading-none">{weekly.grade}</span>
                <span className="text-[10px] text-[#838D96] mt-0.5">{weekly.score}/100</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#9CC8BA]">#1 WIN</div>
              <p className="text-sm text-white leading-relaxed">{weekly.topWin}</p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#838D96]">
                #1 FOCUS FOR NEXT WEEK
              </div>
              <p className="text-sm text-white leading-relaxed">{weekly.nextFocus}</p>
            </div>

            <button
              type="button"
              onClick={handleSaveCard}
              disabled={savingPoster}
              className="w-full min-h-[50px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 ease-out"
            >
              <Download className="w-4 h-4" strokeWidth={2} />
              {savingPoster ? 'Generating Card…' : 'Save Card'}
            </button>
          </div>
        );
    }
  };

  const renderMonthlySlide = () => {
    switch (slideIdx) {
      case 0:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                01 · MONTH AT A GLANCE
              </div>
              <h2 className="text-3xl font-semibold text-white tracking-[-0.03em] mt-2">
                {monthly.monthLabel}
              </h2>
              <p className="text-sm text-[#838D96] mt-1">{monthly.summary}</p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-2 tabular-nums">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                Day 1 vs End of Month
              </div>
              <div className="flex items-center justify-between">
                <span className="text-2xl font-semibold text-white">
                  {monthly.day1WeightDisplay !== null && monthly.endWeightDisplay !== null
                    ? `${monthly.day1WeightDisplay} → ${monthly.endWeightDisplay} ${unit}`
                    : 'No weigh-ins yet'}
                </span>
                {monthly.weightDeltaDisplay !== null && (
                  <span className="px-2.5 py-1 rounded-full bg-[#1E2328] text-xs font-semibold text-[#9CC8BA]">
                    {monthly.weightDeltaDisplay > 0 ? '+' : ''}
                    {monthly.weightDeltaDisplay} {unit}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Workouts</div>
                <div className="text-3xl font-semibold text-white mt-1">{monthly.workoutsCompleted}</div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Days Logged</div>
                <div className="text-3xl font-semibold text-[#9CC8BA] mt-1">
                  {monthly.daysLogged}
                  <span className="text-base text-[#838D96] font-normal">/{monthly.daysInMonth}</span>
                </div>
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                02 · CUMULATIVE TONNAGE & DISTANCE
              </div>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="text-[44px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums">
                  {monthly.totalTonnageDisplay.toLocaleString()}
                </span>
                <span className="text-base font-medium text-[#9CC8BA]">{unit}</span>
              </div>
              <p className="text-sm text-[#838D96] mt-1.5">{monthly.tonnageEquivalent}</p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-5 space-y-1 tabular-nums">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">
                Distance Walked
              </div>
              <div className="text-3xl font-semibold text-[#9CC8BA]">
                ~{monthly.estimatedKmWalked} km
              </div>
              <div className="text-xs text-[#838D96]">
                {monthly.totalSteps.toLocaleString()} total steps ({monthly.avgSteps.toLocaleString()} / day avg)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Hard Sets</div>
                <div className="text-2xl font-semibold text-white mt-1">{monthly.totalHardSets}</div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">PRs Set</div>
                <div className="text-2xl font-semibold text-[#9CC8BA] mt-1">{monthly.prCount}</div>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                03 · WEIGHT & DEFICIT TRAJECTORY
              </div>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="text-[46px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums">
                  {monthly.avgDailyDeficit !== 0
                    ? `${monthly.avgDailyDeficit < 0 ? '—' : '+'}${Math.abs(monthly.avgDailyDeficit).toLocaleString()}`
                    : '—'}
                </span>
                <span className="text-base font-medium text-[#9CC8BA]">kcal/day</span>
              </div>
              <p className="text-xs text-[#838D96] mt-1">
                Average daily energy balance vs TDEE
              </p>
            </div>

            <SparklineSVG points={monthly.weightSparkline} />
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                04 · BEST TRAINING WEEK
              </div>
              <h2 className="text-3xl font-semibold text-white tracking-[-0.03em] mt-2">
                {monthly.bestWeek ? monthly.bestWeek.label : 'No completed week yet'}
              </h2>
            </div>

            {monthly.bestWeek ? (
              <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Sessions</div>
                  <div className="text-2xl font-semibold text-white mt-1">
                    {monthly.bestWeek.workouts}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Sets</div>
                  <div className="text-2xl font-semibold text-white mt-1">
                    {monthly.bestWeek.hardSets}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">Tonnage</div>
                  <div className="text-lg font-semibold text-[#9CC8BA] mt-1.5">
                    {monthly.bestWeek.tonnageDisplay.toLocaleString()}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-5 text-sm text-[#838D96]">
                Complete workouts this month to surface your highest-output training week.
              </div>
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                05 · SLEEP CONSISTENCY
              </div>
              <div className="text-[48px] font-semibold tracking-[-0.03em] leading-none text-white tabular-nums mt-3">
                {formatSleepDuration(monthly.avgSleepMinutes)}
              </div>
              <p className="text-xs text-[#838D96] mt-2 tabular-nums">
                {monthly.sleepConsistencyPct}% of logged nights reached 7h+ ({monthly.avgBedtime} →{' '}
                {monthly.avgWakeTime})
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Nights ≥ 7h</div>
                <div className="text-3xl font-semibold text-[#9CC8BA] mt-1">
                  {monthly.nightsAbove7h}
                </div>
              </div>
              <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[#838D96]">Nights &lt; 6h</div>
                <div className="text-3xl font-semibold text-[#D95F5F] mt-1">
                  {monthly.nightsBelow6h}
                </div>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-5">
            <div>
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                06 · MUSCLE GROUP BALANCE
              </div>
              <h2 className="text-2xl font-semibold text-white mt-1">Working Sets Logged</h2>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
              {monthly.muscleBalance.map((row) => (
                <div key={row.group} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-white font-medium">{row.group}</span>
                    <span className="text-[#9CC8BA] font-medium">{row.sets} sets</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1E2328] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#9CC8BA] transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      default:
        return (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] tracking-[0.2em] uppercase text-[#9CC8BA]">
                  07 · MONTHLY VERDICT
                </div>
                <h2 className="text-2xl font-semibold text-white mt-1">{monthly.monthLabel}</h2>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-[#14181B] border border-[#9CC8BA]/35 flex flex-col items-center justify-center tabular-nums">
                <span className="text-2xl font-bold text-[#9CC8BA] leading-none">{monthly.grade}</span>
                <span className="text-[10px] text-[#838D96] mt-0.5">{monthly.score}/100</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#9CC8BA]">#1 WIN</div>
              <p className="text-sm text-white leading-relaxed">{monthly.topWin}</p>
            </div>

            <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-1.5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#838D96]">
                NEXT MONTH’S FOCUS
              </div>
              <p className="text-sm text-white leading-relaxed">{monthly.nextMonthFocus}</p>
            </div>

            <button
              type="button"
              onClick={handleSaveCard}
              disabled={savingPoster}
              className="w-full min-h-[50px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100 ease-out"
            >
              <Download className="w-4 h-4" strokeWidth={2} />
              {savingPoster ? 'Generating Card…' : 'Save Card'}
            </button>
          </div>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0D0F] flex flex-col justify-between select-none"
      role="dialog"
      aria-modal="true"
      aria-label={type === 'weekly' ? 'Weekly Review Story' : 'Monthly Review Story'}
      onClick={handleStageTap}
    >
      {/* Top Progress Bar + Header */}
      <div className="w-full max-w-md mx-auto px-4 pt-safe space-y-3">
        <div className="pt-3 flex items-center gap-1.5">
          {Array.from({ length: totalSlides }).map((_, i) => (
            <div
              key={i}
              className="flex-1 h-[3px] rounded-full bg-[#1E2328] overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: i <= slideIdx ? '100%' : '0%',
                  backgroundColor: i === slideIdx ? '#9CC8BA' : 'rgba(255,255,255,0.45)',
                }}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ArcLogo height={13} className="text-[#838D96]" />
              <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#838D96]">
                · {type === 'weekly' ? 'WEEKLY REVIEW' : 'MONTHLY REVIEW'}
              </span>
            </div>
            <div className="text-xs text-[#838D96] tabular-nums mt-0.5">
              {slideIdx + 1} / {totalSlides}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-[#14181B] border border-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-white"
            aria-label="Close Review"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Main Story Slide Stage */}
      <div className="flex-1 flex items-center justify-center px-5">
        <div key={`${type}-${slideIdx}`} className="w-full max-w-md view-transition">
          {type === 'weekly' ? renderWeeklySlide() : renderMonthlySlide()}
        </div>
      </div>

      {/* Subtle Bottom Tap Navigation Hint */}
      <div className="w-full max-w-md mx-auto px-5 pb-safe">
        <div className="pb-5 flex items-center justify-between text-[11px] text-[#838D96]/70">
          <span>{slideIdx > 0 ? '← Tap left for back' : ' '}</span>
          <span>{slideIdx < totalSlides - 1 ? 'Tap right for next →' : 'Tap to close'}</span>
        </div>
      </div>
    </div>
  );
};
