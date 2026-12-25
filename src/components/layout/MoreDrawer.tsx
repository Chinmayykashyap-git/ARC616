import React from 'react';
import {
  Activity,
  Camera,
  ChevronRight,
  Disc,
  Droplets,
  HeartPulse,
  Ruler,
  Shield,
  UserCheck,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ArcLogo } from '../common/ArcLogo';
import { SecondaryView } from '../../types';
import { toDisplayWeight } from '../../services/calculations';
import { computeWaistToHeightRatio } from '../measurements/MeasurementsSheet';

export const MoreDrawer: React.FC = () => {
  const {
    moreOpen,
    setMoreOpen,
    setSecondaryView,
    profile,
    bodyMetrics,
    bodyMeasurements,
    localProgressPhotos,
    vitalEntries,
    latestWeightKg,
  } = useApp();

  if (!moreOpen) return null;

  const unit = profile.defaultUnit || 'kg';
  const currW = latestWeightKg > 0 ? toDisplayWeight(latestWeightKg, unit) : '—';
  const targW = profile.targetWeightKg > 0 ? toDisplayWeight(profile.targetWeightKg, unit) : '—';

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todayMetric = bodyMetrics.find((m) => m.date === todayIso && !m.deleted);
  const todayMeals = todayMetric?.meals || [];
  const todayMealCalories =
    todayMeals.length > 0
      ? todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0)
      : todayMetric?.caloriesConsumed || 0;

  const mealsSubtitle =
    todayMeals.length > 0
      ? `${todayMeals.length} ${todayMeals.length === 1 ? 'meal' : 'meals'} · ${todayMealCalories} kcal`
      : 'Log meals, calories & macros';

  const vitalsSubtitle =
    vitalEntries.length > 0
      ? `${vitalEntries.length} ${vitalEntries.length === 1 ? 'reading' : 'readings'} · Weekly sugar & BP`
      : 'Weekly sugar & BP tracker';

  const photosSubtitle =
    localProgressPhotos.length > 0
      ? `${localProgressPhotos.length} ${localProgressPhotos.length === 1 ? 'photo' : 'photos'} · Stored only on device`
      : 'Private on-device progress photos';

  const latestMeasurement = bodyMeasurements[0];
  const latestWHtR = computeWaistToHeightRatio(latestMeasurement?.waistCm, profile.heightCm);
  const measurementsSubtitle = latestWHtR
    ? `WHtR ${latestWHtR.ratio.toFixed(2)} (${latestWHtR.label}) · ${bodyMeasurements.length} logs`
    : 'Tape log & waist-to-height ratio';

  const openModule = (view: SecondaryView) => {
    setMoreOpen(false);
    setSecondaryView(view);
  };

  const modules: {
    view: SecondaryView;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      view: 'meals',
      title: 'Meals',
      subtitle: mealsSubtitle,
      icon: <Utensils className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'vitals',
      title: 'Vitals',
      subtitle: vitalsSubtitle,
      icon: <Droplets className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'photos',
      title: 'Photos',
      subtitle: photosSubtitle,
      icon: <Camera className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'measurements',
      title: 'Measurements',
      subtitle: measurementsSubtitle,
      icon: <Ruler className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'anatomy',
      title: 'Anatomical Muscle Map',
      subtitle: 'Front & rear heatmaps across 4 modes',
      icon: <Activity className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'armoury',
      title: 'Exercise Armoury',
      subtitle: 'Exercises, form cues & elbow-safe swaps',
      icon: <Shield className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'recovery',
      title: 'Recovery & Readiness',
      subtitle: 'Sleep, soreness, joint comfort & deload rules',
      icon: <HeartPulse className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'plates',
      title: 'Barbell Plate Calculator',
      subtitle: 'Live sleeve plate loading per side',
      icon: <Disc className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
    {
      view: 'profile',
      title: 'Profile & Account',
      subtitle: `${profile.athleteName || 'Athlete'} · ${currW} → ${targW} ${unit}`,
      icon: <UserCheck className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm backdrop-fade"
      onClick={() => setMoreOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-t-[28px] arc-glass-sheet sheet-slide-up p-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-3"
        role="dialog"
        aria-label="More Modules"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArcLogo height={18} />
          </div>
          <button
            onClick={() => setMoreOpen(false)}
            className="w-9 h-9 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center text-[#838D96] arc-press"
            aria-label="Close More Drawer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Clean Hairline Rows */}
        <div className="divide-y divide-white/[0.05]">
          {modules.map((m) => (
            <button
              key={m.view}
              onClick={() => openModule(m.view)}
              data-testid={`more-${m.view}`}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left arc-press"
            >
              <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center shrink-0">
                {m.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-[#F2F4F5]">{m.title}</div>
                <div className="text-xs text-[#838D96] truncate tabular-nums">{m.subtitle}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.5} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
