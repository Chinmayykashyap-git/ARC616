import React from 'react';
import {
  Activity,
  Disc,
  HeartPulse,
  Shield,
  UserCheck,
  X,
  ChevronRight,
  Cloud,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SecondaryView } from '../../types';

import { toDisplayWeight } from '../../services/calculations';

export const MoreDrawer: React.FC = () => {
  const { moreOpen, setMoreOpen, setSecondaryView, setSyncDrawerOpen, profile, latestWeightKg } = useApp();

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
    accent: string;
  }[] = [
    {
      view: 'anatomy',
      title: 'Anatomical Muscle Map',
      subtitle: 'Front & Rear interactive heatmaps (Volume, Freq, Recovery)',
      icon: <Activity className="w-5 h-5 text-arc-cyan" />,
      accent: 'border-arc-cyan/40',
    },
    {
      view: 'armoury',
      title: 'Exercise Armoury & Swaps',
      subtitle: '48+ exercises, form cues, elbow-friendly substitution engine',
      icon: <Shield className="w-5 h-5 text-asgard-gold" />,
      accent: 'border-asgard-gold/40',
    },
    {
      view: 'recovery',
      title: 'Recovery & Readiness Engine',
      subtitle: 'Sleep, soreness, joint comfort, steps & deload triggers',
      icon: <HeartPulse className="w-5 h-5 text-emerald-400" />,
      accent: 'border-emerald-400/40',
    },
    {
      view: 'plates',
      title: 'Barbell Plate Calculator',
      subtitle: 'Live SVG sleeve diagram with colour-coded plates per side',
      icon: <Disc className="w-5 h-5 text-sky-400" />,
      accent: 'border-sky-400/40',
    },
    {
      view: 'profile',
      title: 'Profile, Goals & Reset',
      subtitle: `${profile.athleteName || 'Athlete'} • ${currW} → ${targW} ${unit} • Edit & Cloud Guide`,
      icon: <UserCheck className="w-5 h-5 text-asgard-gold" />,
      accent: 'border-armour-green',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div
        className="w-full max-w-2xl rounded-t-3xl bg-obsidian-light border-t border-armour-green p-4 pb-safe space-y-3"
        role="dialog"
        aria-label="More Command Modules"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white tracking-wider">COMMAND MODULES</h2>
            <p className="text-xs text-titanium">Anatomy, Armoury, Recovery, Plate Loader & Profile</p>
          </div>
          <button
            onClick={() => setMoreOpen(false)}
            className="touch-target rounded-xl bg-obsidian border border-armour-green/60 flex items-center justify-center text-titanium"
            aria-label="Close More Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          {modules.map((m) => (
            <button
              key={m.view}
              onClick={() => openModule(m.view)}
              data-testid={`more-${m.view}`}
              className={`w-full min-h-[60px] p-3 rounded-2xl arc-panel border ${m.accent} flex items-center justify-between gap-3 text-left active:scale-[0.98] transition`}
            >
              <div className="w-10 h-10 rounded-xl bg-obsidian/80 border border-armour-green/60 flex items-center justify-center shrink-0">
                {m.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold text-base text-white tracking-wide leading-tight">
                  {m.title}
                </div>
                <div className="text-xs text-titanium truncate">{m.subtitle}</div>
              </div>
              <ChevronRight className="w-5 h-5 text-titanium shrink-0" />
            </button>
          ))}

          <button
            onClick={() => {
              setMoreOpen(false);
              setSyncDrawerOpen(true);
            }}
            className="w-full min-h-[52px] p-3 rounded-2xl bg-obsidian border border-arc-cyan/40 flex items-center justify-between text-left active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-3">
              <Cloud className="w-5 h-5 text-arc-cyan" />
              <span className="font-display font-bold text-sm text-arc-cyan tracking-wider">
                GOOGLE SHEETS SYNC & BACKUP VAULT
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-arc-cyan" />
          </button>
        </div>
      </div>
    </div>
  );
};
