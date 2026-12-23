import React from 'react';
import {
  Activity,
  ChevronRight,
  Disc,
  HeartPulse,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SecondaryView } from '../../types';
import { toDisplayWeight } from '../../services/calculations';

export const MoreDrawer: React.FC = () => {
  const { moreOpen, setMoreOpen, setSecondaryView, profile, latestWeightKg } = useApp();

  if (!moreOpen) return null;

  const unit = profile.defaultUnit || 'kg';
  const currW = latestWeightKg > 0 ? toDisplayWeight(latestWeightKg, unit) : '—';
  const targW = profile.targetWeightKg > 0 ? toDisplayWeight(profile.targetWeightKg, unit) : '—';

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
      view: 'anatomy',
      title: 'Anatomical Muscle Map',
      subtitle: 'Front & rear heatmaps across 4 modes',
      icon: <Activity className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />,
    },
    {
      view: 'armoury',
      title: 'Exercise Armoury',
      subtitle: 'Exercises, form cues & elbow-safe swaps',
      icon: <Shield className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />,
    },
    {
      view: 'recovery',
      title: 'Recovery & Readiness',
      subtitle: 'Sleep, soreness, joint comfort & deload rules',
      icon: <HeartPulse className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />,
    },
    {
      view: 'plates',
      title: 'Barbell Plate Calculator',
      subtitle: 'Live sleeve plate loading per side',
      icon: <Disc className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />,
    },
    {
      view: 'profile',
      title: 'Profile & Account',
      subtitle: `${profile.athleteName || 'Athlete'} · ${currW} → ${targW} ${unit}`,
      icon: <UserCheck className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75"
      onClick={() => setMoreOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-[#14181B] border-t border-[#1E2328] p-5 pb-safe space-y-3"
        role="dialog"
        aria-label="More Modules"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">More</h2>
          <button
            onClick={() => setMoreOpen(false)}
            className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96]"
            aria-label="Close More Drawer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Clean Hairline Rows (Zero Exposed Backend Config) */}
        <div className="divide-y divide-white/[0.05]">
          {modules.map((m) => (
            <button
              key={m.view}
              onClick={() => openModule(m.view)}
              data-testid={`more-${m.view}`}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform duration-100 ease-out"
            >
              <div className="w-10 h-10 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
                {m.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white">{m.title}</div>
                <div className="text-xs text-[#838D96] truncate">{m.subtitle}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#838D96] shrink-0" strokeWidth={1.75} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
