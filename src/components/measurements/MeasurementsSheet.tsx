import React, { useMemo, useState } from 'react';
import { Check, Ruler, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BodyMeasurement } from '../../types';

export interface WaistHeightStatus {
  ratio: number;
  label: 'Healthy target' | 'Watch' | 'Elevated';
  tone: 'sage' | 'neutral' | 'danger';
}

export function computeWaistToHeightRatio(
  waistCm: number | undefined,
  heightCm: number | undefined
): WaistHeightStatus | null {
  if (!(waistCm && waistCm > 0) || !(heightCm && heightCm > 0)) return null;
  const ratio = Math.round((waistCm / heightCm) * 100) / 100;
  if (ratio < 0.5) {
    return { ratio, label: 'Healthy target', tone: 'sage' };
  }
  if (ratio < 0.6) {
    return { ratio, label: 'Watch', tone: 'neutral' };
  }
  return { ratio, label: 'Elevated', tone: 'danger' };
}

function getTodayLocalIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function formatDateLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function deltaPillClass(delta: number, lowerIsBetter: boolean): string {
  if (delta === 0) return 'bg-[#1E2328] text-[#838D96]';
  const favorable = lowerIsBetter ? delta < 0 : delta > 0;
  return favorable
    ? 'bg-[#9CC8BA]/15 text-[#9CC8BA]'
    : 'bg-[#1E2328] text-[#F2F4F5]';
}

export const MeasurementsSheet: React.FC = () => {
  const { profile, bodyMeasurements, logBodyMeasurement, removeBodyMeasurement, showToast } = useApp();

  const [date, setDate] = useState(getTodayLocalIso);
  const [waistCm, setWaistCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [armsCm, setArmsCm] = useState('');
  const [thighsCm, setThighsCm] = useState('');
  const [hipsCm, setHipsCm] = useState('');
  const [notes, setNotes] = useState('');

  const sortedMeasurements = useMemo(
    () =>
      [...bodyMeasurements]
        .filter((m) => !m.deleted)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [bodyMeasurements]
  );

  const latest = sortedMeasurements[0] || null;
  const previous = sortedMeasurements[1] || null;

  const latestWHtR = useMemo(
    () => computeWaistToHeightRatio(latest?.waistCm, profile.heightCm),
    [latest?.waistCm, profile.heightCm]
  );

  const parseOptional = (raw: string): number | undefined => {
    const val = parseFloat(raw);
    if (Number.isNaN(val) || val <= 0) return undefined;
    return Math.round(val * 10) / 10;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseOptional(waistCm);
    const c = parseOptional(chestCm);
    const a = parseOptional(armsCm);
    const t = parseOptional(thighsCm);
    const h = parseOptional(hipsCm);

    if (!w && !c && !a && !t && !h) {
      showToast('Enter at least one tape measurement');
      return;
    }

    await logBodyMeasurement({
      date: date || getTodayLocalIso(),
      waistCm: w,
      chestCm: c,
      armsCm: a,
      thighsCm: t,
      hipsCm: h,
      notes: notes.trim() || undefined,
    });

    setWaistCm('');
    setChestCm('');
    setArmsCm('');
    setThighsCm('');
    setHipsCm('');
    setNotes('');
  };

  const summaryFields: {
    key: keyof Pick<BodyMeasurement, 'waistCm' | 'chestCm' | 'armsCm' | 'thighsCm' | 'hipsCm'>;
    label: string;
    lowerIsBetter: boolean;
  }[] = [
    { key: 'waistCm', label: 'Waist', lowerIsBetter: true },
    { key: 'chestCm', label: 'Chest', lowerIsBetter: false },
    { key: 'armsCm', label: 'Arms', lowerIsBetter: false },
    { key: 'thighsCm', label: 'Thighs', lowerIsBetter: false },
    { key: 'hipsCm', label: 'Hips', lowerIsBetter: true },
  ];

  const getPrevValue = (
    key: keyof Pick<BodyMeasurement, 'waistCm' | 'chestCm' | 'armsCm' | 'thighsCm' | 'hipsCm'>
  ): number | undefined => {
    if (!previous) return undefined;
    for (let i = 1; i < sortedMeasurements.length; i++) {
      const val = sortedMeasurements[i][key];
      if (typeof val === 'number' && val > 0) return val;
    }
    return undefined;
  };

  const whtrBadgeClass = (tone: WaistHeightStatus['tone']) => {
    if (tone === 'sage') return 'bg-[#9CC8BA]/12 text-[#9CC8BA] border-[#9CC8BA]/20';
    if (tone === 'danger') return 'bg-[#D95F5F]/12 text-[#D95F5F] border-[#D95F5F]/20';
    return 'bg-white/[0.05] text-[#F2F4F5] border-white/[0.08]';
  };

  return (
    <div className="space-y-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
      {/* Waist-to-Height Ratio Hero Strip */}
      <div
        data-testid="whtr-summary-card"
        className="rounded-[24px] arc-hero-card p-5 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="arc-eyebrow">WAIST-TO-HEIGHT RATIO</div>
            <div className="flex items-baseline gap-2.5 mt-1">
              <span className="text-3xl font-semibold text-[#F2F4F5] tabular-nums tracking-[-0.03em]">
                {latestWHtR ? latestWHtR.ratio.toFixed(2) : '—'}
              </span>
              {latestWHtR && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide border ${whtrBadgeClass(
                    latestWHtR.tone
                  )}`}
                >
                  {latestWHtR.label}
                </span>
              )}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center shrink-0">
            <Ruler className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.5} />
          </div>
        </div>

        <div className="text-[11px] text-[#838D96] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            Height: <strong className="text-white font-medium">{profile.heightCm || '—'} cm</strong>
          </span>
          <span>·</span>
          <span>&lt; 0.50 Healthy</span>
          <span>·</span>
          <span>0.50–0.59 Watch</span>
          <span>·</span>
          <span>≥ 0.60 Elevated</span>
        </div>

        {/* Latest Measurement Summary + Delta Pills vs Previous */}
        {latest && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t border-white/[0.05] tabular-nums">
            {summaryFields.map((f) => {
              const cur = latest[f.key];
              if (!cur) return null;
              const prevVal = getPrevValue(f.key);
              const delta =
                prevVal !== undefined ? Math.round((cur - prevVal) * 10) / 10 : null;
              return (
                <div
                  key={f.key}
                  className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] p-2.5 space-y-1"
                >
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                    {f.label}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-semibold text-white">{cur} cm</span>
                    {delta !== null && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${deltaPillClass(
                          delta,
                          f.lowerIsBetter
                        )}`}
                      >
                        {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)} cm
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Periodic Tape Log Form */}
      <form
        id="measurements-log-form"
        onSubmit={handleSave}
        className="rounded-[20px] arc-card p-4 space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              PERIODIC TAPE LOG
            </div>
            <h2 className="text-base font-semibold text-white mt-0.5">Log Measurements</h2>
          </div>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Measurement Date"
            className="min-h-[34px] px-2.5 rounded-full bg-[#1E2328] text-xs text-white tabular-nums focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] text-[#838D96]">Waist (cm)</span>
            <input
              type="number"
              step="0.1"
              min={30}
              max={220}
              value={waistCm}
              onChange={(e) => setWaistCm(e.target.value)}
              placeholder="e.g. 88.5"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#838D96]">Chest (cm)</span>
            <input
              type="number"
              step="0.1"
              min={40}
              max={220}
              value={chestCm}
              onChange={(e) => setChestCm(e.target.value)}
              placeholder="e.g. 104"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#838D96]">Arms (cm)</span>
            <input
              type="number"
              step="0.1"
              min={15}
              max={80}
              value={armsCm}
              onChange={(e) => setArmsCm(e.target.value)}
              placeholder="e.g. 38.5"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-[#838D96]">Thighs (cm)</span>
            <input
              type="number"
              step="0.1"
              min={25}
              max={120}
              value={thighsCm}
              onChange={(e) => setThighsCm(e.target.value)}
              placeholder="e.g. 60"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
            />
          </label>

          <label className="col-span-2 space-y-1">
            <span className="text-[11px] text-[#838D96]">Hips (cm · Optional)</span>
            <input
              type="number"
              step="0.1"
              min={40}
              max={220}
              value={hipsCm}
              onChange={(e) => setHipsCm(e.target.value)}
              placeholder="e.g. 98"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
            />
          </label>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (morning fasted, relaxed waist…)"
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/55 focus:outline-none focus:border-[#9CC8BA]/50"
        />

        <button
          type="submit"
          data-testid="save-measurement-btn"
          className="w-full min-h-[46px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98]"
        >
          <Check className="w-4 h-4 stroke-[2.5]" /> Save Measurements
        </button>
      </form>

      {/* Measurement History */}
      <div className="space-y-2">
        <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96] px-0.5">
          MEASUREMENT HISTORY ({sortedMeasurements.length})
        </div>

        {sortedMeasurements.length === 0 ? (
          <div className="rounded-[20px] arc-card p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center mx-auto">
              <Ruler className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#838D96]">
              No tape measurements yet. Log once a month to track Waist-to-Height Ratio.
            </p>
            <button
              type="button"
              onClick={() =>
                document.getElementById('measurements-log-form')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="min-h-[36px] px-4 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium arc-press"
            >
              Log Measurements
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedMeasurements.map((entry, idx) => {
              const prevEntry = sortedMeasurements[idx + 1];
              const whtr = computeWaistToHeightRatio(entry.waistCm, profile.heightCm);
              const waistDelta =
                entry.waistCm && prevEntry?.waistCm
                  ? Math.round((entry.waistCm - prevEntry.waistCm) * 10) / 10
                  : null;

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5 flex items-start justify-between gap-2.5"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                      <span className="font-semibold text-white">
                        {formatDateLabel(entry.date)}
                      </span>
                      {whtr && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${whtrBadgeClass(
                            whtr.tone
                          )}`}
                        >
                          WHtR {whtr.ratio.toFixed(2)}
                        </span>
                      )}
                      {waistDelta !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${deltaPillClass(
                            waistDelta,
                            true
                          )}`}
                        >
                          Waist {waistDelta > 0 ? `+${waistDelta.toFixed(1)}` : waistDelta.toFixed(1)} cm
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#838D96] tabular-nums">
                      {entry.waistCm && <span>Waist {entry.waistCm} cm</span>}
                      {entry.chestCm && <span>Chest {entry.chestCm} cm</span>}
                      {entry.armsCm && <span>Arms {entry.armsCm} cm</span>}
                      {entry.thighsCm && <span>Thighs {entry.thighsCm} cm</span>}
                      {entry.hipsCm && <span>Hips {entry.hipsCm} cm</span>}
                    </div>

                    {entry.notes && (
                      <div className="text-[11px] text-[#838D96]/80 italic">{entry.notes}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeBodyMeasurement(entry.id)}
                    aria-label={`Delete measurements from ${entry.date}`}
                    className="w-8 h-8 rounded-lg bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] shrink-0 active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
