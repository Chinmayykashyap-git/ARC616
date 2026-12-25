import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  Droplets,
  HeartPulse,
  Pencil,
  Plus,
  Share2,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  SugarReadingType,
  SweetsFrequency,
  VitalEntry,
  VitalProfile,
} from '../../types';
import {
  classifyBloodPressure,
  classifyBloodSugar,
  generateVitalVerdict,
  SUGAR_TYPE_OPTIONS,
  SWEETS_FREQUENCY_OPTIONS,
  VitalTone,
} from '../../utils/vitalsVerdict';
import {
  buildFourWeekVitalsSummary,
  downloadVitalsSummaryPng,
  formatWhatsAppVitalsText,
} from '../../utils/vitalsReport';

function tonePillClass(tone: VitalTone): string {
  switch (tone) {
    case 'sage':
      return 'bg-[#9CC8BA]/12 text-[#9CC8BA] border-[#9CC8BA]/20';
    case 'warn':
      return 'bg-white/[0.05] text-[#F2F4F5] border-white/[0.08]';
    case 'danger':
      return 'bg-[#D95F5F]/12 text-[#D95F5F] border-[#D95F5F]/20';
    default:
      return 'bg-white/[0.04] text-[#838D96] border-white/[0.06]';
  }
}

function formatGenderLabel(g: VitalProfile['gender']): string {
  if (g === 'female') return 'Female';
  if (g === 'other') return 'Other';
  return 'Male';
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const VitalsPage: React.FC = () => {
  const {
    profile,
    latestWeightKg,
    vitalProfiles,
    vitalEntries,
    upsertVitalProfile,
    removeVitalProfile,
    addVitalEntry,
    removeVitalEntry,
    showToast,
  } = useApp();

  const seededSelfRef = useRef(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');

  // Auto-seed isolated "Me" profile once if no vital profiles exist (reads main profile once, never writes back)
  useEffect(() => {
    if (vitalProfiles.length > 0) {
      if (!selectedProfileId || !vitalProfiles.some((vp) => vp.id === selectedProfileId)) {
        setSelectedProfileId(vitalProfiles[0].id);
      }
      return;
    }
    if (seededSelfRef.current) return;
    seededSelfRef.current = true;
    const defaultWeight =
      latestWeightKg > 0
        ? latestWeightKg
        : profile.startingWeightKg > 0
        ? profile.startingWeightKg
        : 70;
    const defaultGender: VitalProfile['gender'] =
      profile.sex === 'Female' ? 'female' : 'male';
    upsertVitalProfile({
      name: 'Me',
      age: profile.age && profile.age > 0 ? profile.age : 25,
      weightKg: defaultWeight,
      gender: defaultGender,
      isSelf: true,
    }).then((created) => {
      setSelectedProfileId(created.id);
    });
  }, [
    latestWeightKg,
    profile.age,
    profile.sex,
    profile.startingWeightKg,
    selectedProfileId,
    upsertVitalProfile,
    vitalProfiles,
  ]);

  const activeProfile = useMemo(
    () => vitalProfiles.find((vp) => vp.id === selectedProfileId) || vitalProfiles[0],
    [selectedProfileId, vitalProfiles]
  );

  // Person Add / Edit Modal State (isolated to VitalProfile only)
  const [personModalMode, setPersonModalMode] = useState<'add' | 'edit' | null>(null);
  const [personName, setPersonName] = useState('');
  const [personAge, setPersonAge] = useState('55');
  const [personWeight, setPersonWeight] = useState('72');
  const [personGender, setPersonGender] = useState<VitalProfile['gender']>('male');

  // Weekly Vitals Logger State
  const [sugarInput, setSugarInput] = useState('');
  const [sugarType, setSugarType] = useState<SugarReadingType>('fasting');
  const [systolicInput, setSystolicInput] = useState('');
  const [diastolicInput, setDiastolicInput] = useState('');
  const [pulseInput, setPulseInput] = useState('');
  const [sweetsWeek, setSweetsWeek] = useState<SweetsFrequency>('none');
  const [notesInput, setNotesInput] = useState('');
  const [justSavedEntry, setJustSavedEntry] = useState<VitalEntry | null>(null);

  // Sugar chart filter so Fasting and PP readings never mix
  const [chartSugarFilter, setChartSugarFilter] = useState<SugarReadingType>('fasting');
  const [showShareSheet, setShowShareSheet] = useState(false);

  const entriesForProfile = useMemo(
    () =>
      activeProfile
        ? vitalEntries.filter((e) => e.profileId === activeProfile.id && !e.deleted)
        : [],
    [activeProfile, vitalEntries]
  );

  const fourWeekSummary = useMemo(
    () => (activeProfile ? buildFourWeekVitalsSummary(activeProfile, entriesForProfile) : null),
    [activeProfile, entriesForProfile]
  );

  const handleCopyWhatsAppReport = async () => {
    if (!fourWeekSummary) return;
    const text = formatWhatsAppVitalsText(fourWeekSummary);
    const title = `ARC 616 — ${fourWeekSummary.profile.name}'s 4-Week Vitals`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied');
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      showToast('Copied');
    }
  };

  const handleDownloadSummaryPng = async () => {
    if (!fourWeekSummary) return;
    await downloadVitalsSummaryPng(fourWeekSummary);
    showToast('Summary PNG saved');
  };

  // Clear highlight when switching person
  useEffect(() => {
    setJustSavedEntry(null);
  }, [selectedProfileId]);

  const selectedSugarMeta =
    SUGAR_TYPE_OPTIONS.find((s) => s.id === sugarType) || SUGAR_TYPE_OPTIONS[0];

  const parsedSugar = parseFloat(sugarInput);
  const parsedSys = parseInt(systolicInput, 10);
  const parsedDia = parseInt(diastolicInput, 10);
  const parsedPulse = parseInt(pulseInput, 10);

  const liveVerdict = useMemo(
    () =>
      generateVitalVerdict(
        {
          sugarMgDl: !Number.isNaN(parsedSugar) && parsedSugar > 0 ? Math.round(parsedSugar) : undefined,
          sugarType,
          systolic: !Number.isNaN(parsedSys) && parsedSys > 0 ? parsedSys : undefined,
          diastolic: !Number.isNaN(parsedDia) && parsedDia > 0 ? parsedDia : undefined,
          pulseBpm: !Number.isNaN(parsedPulse) && parsedPulse > 0 ? parsedPulse : undefined,
          sweetsWeek,
          notes: notesInput.trim() || undefined,
        },
        entriesForProfile,
        activeProfile
      ),
    [
      activeProfile,
      entriesForProfile,
      notesInput,
      parsedDia,
      parsedPulse,
      parsedSugar,
      parsedSys,
      sugarType,
      sweetsWeek,
    ]
  );

  const openAddPersonModal = () => {
    setPersonName('');
    setPersonAge('55');
    setPersonWeight('70');
    setPersonGender('male');
    setPersonModalMode('add');
  };

  const openEditPersonModal = () => {
    if (!activeProfile) return;
    setPersonName(activeProfile.name);
    setPersonAge(String(activeProfile.age));
    setPersonWeight(String(activeProfile.weightKg));
    setPersonGender(activeProfile.gender);
    setPersonModalMode('edit');
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = personName.trim();
    if (!cleanName) return;
    const ageVal = Math.max(1, parseInt(personAge, 10) || 30);
    const weightVal = Math.max(1, parseFloat(personWeight) || 70);

    if (personModalMode === 'edit' && activeProfile) {
      await upsertVitalProfile({
        id: activeProfile.id,
        createdAt: activeProfile.createdAt,
        isSelf: activeProfile.isSelf,
        name: cleanName,
        age: ageVal,
        weightKg: weightVal,
        gender: personGender,
      });
      showToast(`Updated ${cleanName}'s vitals profile`);
    } else {
      const created = await upsertVitalProfile({
        name: cleanName,
        age: ageVal,
        weightKg: weightVal,
        gender: personGender,
        isSelf: false,
      });
      setSelectedProfileId(created.id);
      showToast(`Added ${created.name}`);
    }
    setPersonModalMode(null);
  };

  const handleDeletePerson = async () => {
    if (!activeProfile || activeProfile.isSelf) return;
    const deletingName = activeProfile.name;
    await removeVitalProfile(activeProfile.id);
    setPersonModalMode(null);
    const remaining = vitalProfiles.filter((vp) => vp.id !== activeProfile.id);
    if (remaining[0]) setSelectedProfileId(remaining[0].id);
    showToast(`Removed ${deletingName}`);
  };

  const handleSaveReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    const sugarVal = !Number.isNaN(parsedSugar) && parsedSugar > 0 ? Math.round(parsedSugar) : undefined;
    const sysVal = !Number.isNaN(parsedSys) && parsedSys > 0 ? parsedSys : undefined;
    const diaVal = !Number.isNaN(parsedDia) && parsedDia > 0 ? parsedDia : undefined;
    const pulseVal = !Number.isNaN(parsedPulse) && parsedPulse > 0 ? parsedPulse : undefined;

    if (!sugarVal && !(sysVal && diaVal)) {
      showToast('Enter blood sugar or systolic & diastolic BP');
      return;
    }

    const verdict = generateVitalVerdict(
      {
        sugarMgDl: sugarVal,
        sugarType: sugarVal ? sugarType : undefined,
        systolic: sysVal,
        diastolic: diaVal,
        pulseBpm: pulseVal,
        sweetsWeek,
        notes: notesInput.trim() || undefined,
      },
      entriesForProfile,
      activeProfile
    );

    const saved = await addVitalEntry({
      profileId: activeProfile.id,
      recordedAt: new Date().toISOString(),
      sugarMgDl: sugarVal,
      sugarType: sugarVal ? sugarType : undefined,
      systolic: sysVal,
      diastolic: diaVal,
      pulseBpm: pulseVal,
      sweetsWeek,
      notes: notesInput.trim() || undefined,
      verdictSummary: verdict.summary,
    });

    if (sugarVal) setChartSugarFilter(sugarType);
    setJustSavedEntry(saved);
    setSugarInput('');
    setSystolicInput('');
    setDiastolicInput('');
    setPulseInput('');
    setNotesInput('');
  };

  // Blood Sugar Trend data (strictly filtered by reading type so Fasting and PP never mix)
  const sugarChartData = useMemo(() => {
    return [...entriesForProfile]
      .filter(
        (e) =>
          typeof e.sugarMgDl === 'number' &&
          e.sugarMgDl > 0 &&
          (e.sugarType || 'fasting') === chartSugarFilter
      )
      .reverse()
      .slice(-12)
      .map((e) => ({
        label: formatShortDate(e.recordedAt),
        sugar: e.sugarMgDl!,
      }));
  }, [chartSugarFilter, entriesForProfile]);

  // Blood Pressure Trend data
  const bpChartData = useMemo(() => {
    return [...entriesForProfile]
      .filter(
        (e) =>
          typeof e.systolic === 'number' &&
          e.systolic > 0 &&
          typeof e.diastolic === 'number' &&
          e.diastolic > 0
      )
      .reverse()
      .slice(-12)
      .map((e) => ({
        label: formatShortDate(e.recordedAt),
        systolic: e.systolic!,
        diastolic: e.diastolic!,
      }));
  }, [entriesForProfile]);

  // Displayed Verdict Card (either just saved or latest saved for this person)
  const latestSavedEntry = justSavedEntry || entriesForProfile[0] || null;
  const latestSavedVerdict = useMemo(() => {
    if (!latestSavedEntry) return null;
    const olderEntries = entriesForProfile.filter((e) => e.id !== latestSavedEntry.id);
    return generateVitalVerdict(
      {
        sugarMgDl: latestSavedEntry.sugarMgDl,
        sugarType: latestSavedEntry.sugarType,
        systolic: latestSavedEntry.systolic,
        diastolic: latestSavedEntry.diastolic,
        pulseBpm: latestSavedEntry.pulseBpm,
        sweetsWeek: latestSavedEntry.sweetsWeek,
        notes: latestSavedEntry.notes,
      },
      olderEntries,
      activeProfile
    );
  }, [activeProfile, entriesForProfile, latestSavedEntry]);

  return (
    <div className="space-y-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
      {/* Isolated Person Switcher Pill Row */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {vitalProfiles.map((vp) => {
            const active = vp.id === activeProfile?.id;
            return (
              <button
                key={vp.id}
                type="button"
                onClick={() => setSelectedProfileId(vp.id)}
                data-testid={`vital-profile-${vp.name.toLowerCase()}`}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium whitespace-nowrap transition active:scale-95 ${
                  active
                    ? 'bg-[#9CC8BA] text-[#0B0D0F] font-semibold'
                    : 'bg-[#14181B] border border-[#1E2328] text-[#838D96] hover:text-white'
                }`}
              >
                {vp.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={openAddPersonModal}
            data-testid="add-vital-person-btn"
            className="min-h-[36px] px-3 rounded-full bg-[#1E2328] border border-white/[0.06] text-xs font-medium text-[#9CC8BA] inline-flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} /> Add Person
          </button>
        </div>

        {/* Selected Person Age · Weight · Gender Chip + Share Report Button */}
        {activeProfile && (
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={openEditPersonModal}
              data-testid="edit-vital-person-chip"
              className="flex-1 min-w-0 rounded-[20px] arc-card px-4 py-2.5 flex items-center justify-between gap-2 text-left arc-press"
            >
              <div className="min-w-0">
                <div className="arc-eyebrow">TRACKING PROFILE</div>
                <div className="text-xs text-[#F2F4F5] font-medium tabular-nums truncate mt-0.5">
                  {activeProfile.name} · {activeProfile.age} yrs · {activeProfile.weightKg} kg ·{' '}
                  {formatGenderLabel(activeProfile.gender)}
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center text-[#838D96] shrink-0">
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowShareSheet(true)}
              data-testid="vitals-share-report-btn"
              className="px-3.5 rounded-[20px] arc-panel-gold text-xs font-medium text-[#9CC8BA] inline-flex flex-col items-center justify-center gap-0.5 shrink-0 arc-press"
            >
              <Share2 className="w-4 h-4" strokeWidth={1.5} />
              <span className="text-[10px] leading-none">Share Report</span>
            </button>
          </div>
        )}
      </div>

      {/* Weekly Vitals Logger Card */}
      <form
        id="vitals-logger-form"
        onSubmit={handleSaveReading}
        className="rounded-[24px] arc-hero-card p-4 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              WEEKLY VITALS CHECK
            </div>
            <h2 className="text-base font-semibold text-white mt-0.5">Log Sugar & BP</h2>
          </div>
          <span className="text-[11px] text-[#838D96]">{activeProfile?.name || 'Me'}</span>
        </div>

        {/* Blood Sugar Section */}
        <div className="space-y-2.5 pt-2 border-t border-white/[0.05]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} />
              Blood Sugar (mg/dL)
            </span>
            {liveVerdict.sugarClass && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${tonePillClass(
                  liveVerdict.sugarClass.tone
                )}`}
              >
                {liveVerdict.sugarClass.status}
              </span>
            )}
          </div>

          <input
            type="number"
            inputMode="numeric"
            min={20}
            max={600}
            value={sugarInput}
            onChange={(e) => setSugarInput(e.target.value)}
            placeholder="e.g. 96"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-base font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
          />

          <div className="grid grid-cols-4 gap-1.5">
            {SUGAR_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSugarType(opt.id)}
                className={`min-h-[34px] px-1.5 rounded-full text-[11px] font-medium transition ${
                  sugarType === opt.id
                    ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                    : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-[#838D96] leading-snug px-0.5">
            {selectedSugarMeta.windowHelper}
          </p>
        </div>

        {/* Blood Pressure Section */}
        <div className="space-y-2.5 pt-3 border-t border-white/[0.05]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} />
              Blood Pressure (mmHg)
            </span>
            {liveVerdict.bpClass && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${tonePillClass(
                  liveVerdict.bpClass.tone
                )}`}
              >
                {liveVerdict.bpClass.status}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                Systolic
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={60}
                max={260}
                value={systolicInput}
                onChange={(e) => setSystolicInput(e.target.value)}
                placeholder="118"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                Diastolic
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={40}
                max={160}
                value={diastolicInput}
                onChange={(e) => setDiastolicInput(e.target.value)}
                placeholder="76"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                Pulse (bpm)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={35}
                max={200}
                value={pulseInput}
                onChange={(e) => setPulseInput(e.target.value)}
                placeholder="72"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm font-semibold text-white tabular-nums placeholder:text-[#838D96]/45 focus:outline-none focus:border-[#9CC8BA]/50"
              />
            </label>
          </div>
        </div>

        {/* Weekly Sweets / Mithai Context */}
        <div className="space-y-2 pt-3 border-t border-white/[0.05]">
          <div className="text-xs font-medium text-white">
            Sweets, halwa, or kheer this week?
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SWEETS_FREQUENCY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSweetsWeek(opt.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium transition ${
                  sweetsWeek === opt.id
                    ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                    : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Note */}
        <div className="space-y-1.5 pt-2">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
            Optional Note
          </span>
          <input
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="Salty food, late dinner, missed walk, medication…"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-xs text-white placeholder:text-[#838D96]/55 focus:outline-none focus:border-[#9CC8BA]/50"
          />
        </div>

        <button
          type="submit"
          data-testid="save-vital-reading-btn"
          className="w-full min-h-[48px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform duration-100"
        >
          <Check className="w-4 h-4 stroke-[2.5]" /> Save Reading
        </button>
      </form>

      {/* Latest Warm Verdict Card */}
      {latestSavedEntry && latestSavedVerdict && (
        <div
          data-testid="vital-verdict-card"
          className={`rounded-2xl p-4 space-y-2.5 border ${
            latestSavedVerdict.tone === 'danger'
              ? 'bg-[#1B1415] border-[#D95F5F]/40'
              : 'bg-[#14181B] border-[#1E2328]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
                LATEST VERDICT · {formatShortDate(latestSavedEntry.recordedAt)}
              </div>
              <div className="text-sm font-semibold text-white mt-0.5">
                {latestSavedVerdict.headline}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {latestSavedVerdict.sugarClass && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${tonePillClass(
                    latestSavedVerdict.sugarClass.tone
                  )}`}
                >
                  Sugar: {latestSavedVerdict.sugarClass.status}
                </span>
              )}
              {latestSavedVerdict.bpClass && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${tonePillClass(
                    latestSavedVerdict.bpClass.tone
                  )}`}
                >
                  BP: {latestSavedVerdict.bpClass.status}
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-[#F2F4F5]/90 leading-relaxed">
            {latestSavedEntry.verdictSummary || latestSavedVerdict.summary}
          </p>
        </div>
      )}

      {/* Blood Sugar Trend Card (Filtered by Type so Fasting & PP Never Mix) */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              BLOOD SUGAR TREND
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">mg/dL Over Time</div>
          </div>
          <Droplets className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {SUGAR_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setChartSugarFilter(opt.id)}
              className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition ${
                chartSugarFilter === opt.id
                  ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30'
                  : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {sugarChartData.length < 2 ? (
          <div className="h-[150px] rounded-xl bg-[#0B0D0F] border border-[#1E2328] flex items-center justify-center p-4 text-center">
            <p className="text-xs text-[#838D96]">
              Log 2+{' '}
              {SUGAR_TYPE_OPTIONS.find((s) => s.id === chartSugarFilter)?.label.toLowerCase()} readings
              to chart {activeProfile?.name || 'this'} trend cleanly.
            </p>
          </div>
        ) : (
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sugarChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={['dataMin - 10', 'dataMax + 10']}
                  tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0D0F',
                    border: '1px solid #1E2328',
                    borderRadius: 12,
                    fontSize: 11,
                    fontFamily: 'Inter',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="sugar"
                  name="Sugar (mg/dL)"
                  stroke="#9CC8BA"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#9CC8BA', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#FFFFFF' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Blood Pressure Trend Card */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              BLOOD PRESSURE TREND
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">
              Systolic & Diastolic (mmHg)
            </div>
          </div>
          <Activity className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} />
        </div>

        {bpChartData.length < 2 ? (
          <div className="h-[150px] rounded-xl bg-[#0B0D0F] border border-[#1E2328] flex items-center justify-center p-4 text-center">
            <p className="text-xs text-[#838D96]">
              Log 2+ blood pressure readings to chart systolic and diastolic trends.
            </p>
          </div>
        ) : (
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bpChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={['dataMin - 8', 'dataMax + 8']}
                  tick={{ fill: '#838D96', fontSize: 10, fontFamily: 'Inter' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0D0F',
                    border: '1px solid #1E2328',
                    borderRadius: 12,
                    fontSize: 11,
                    fontFamily: 'Inter',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="systolic"
                  name="Systolic (mmHg)"
                  stroke="#9CC8BA"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#9CC8BA', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#FFFFFF' }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  name="Diastolic (mmHg)"
                  stroke="#838D96"
                  strokeWidth={1.8}
                  dot={{ r: 3, fill: '#838D96', strokeWidth: 0 }}
                  activeDot={{ r: 4.5, fill: '#FFFFFF' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* History List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
            HISTORY ({entriesForProfile.length})
          </span>
        </div>

        {entriesForProfile.length === 0 ? (
          <div className="rounded-[20px] arc-card p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#1E2328] border border-white/[0.05] flex items-center justify-center mx-auto">
              <HeartPulse className="w-4 h-4 text-[#838D96]" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-[#838D96]">
              No vitals logged yet for {activeProfile?.name || 'this profile'}.
            </p>
            <button
              type="button"
              onClick={() =>
                document.getElementById('vitals-logger-form')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="min-h-[36px] px-4 rounded-full bg-[#9CC8BA]/12 text-[#9CC8BA] border border-[#9CC8BA]/20 text-xs font-medium arc-press"
            >
              Log First Reading
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {entriesForProfile.map((entry) => {
              const sClass =
                entry.sugarMgDl && entry.sugarType
                  ? classifyBloodSugar(entry.sugarMgDl, entry.sugarType)
                  : undefined;
              const bClass =
                entry.systolic && entry.diastolic
                  ? classifyBloodPressure(entry.systolic, entry.diastolic)
                  : undefined;
              const sweetsLabel = SWEETS_FREQUENCY_OPTIONS.find(
                (o) => o.id === entry.sweetsWeek
              )?.shortLabel;
              const typeShort = SUGAR_TYPE_OPTIONS.find(
                (o) => o.id === entry.sugarType
              )?.shortLabel;

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                        <span className="text-[#838D96] font-medium">
                          {formatShortDate(entry.recordedAt)}
                        </span>
                        {entry.sugarMgDl && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${tonePillClass(
                              sClass?.tone || 'neutral'
                            )}`}
                          >
                            {entry.sugarMgDl} mg/dL {typeShort ? `(${typeShort})` : ''}
                          </span>
                        )}
                        {entry.systolic && entry.diastolic && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${tonePillClass(
                              bClass?.tone || 'neutral'
                            )}`}
                          >
                            {entry.systolic}/{entry.diastolic}
                            {entry.pulseBpm ? ` · ${entry.pulseBpm} bpm` : ''}
                          </span>
                        )}
                        {sweetsLabel && (
                          <span className="px-2 py-0.5 rounded-full bg-[#1E2328] text-[10px] text-[#838D96]">
                            {sweetsLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#838D96] leading-relaxed">
                        {entry.verdictSummary}
                      </p>
                      {entry.notes && (
                        <div className="text-[11px] text-[#838D96]/80 italic">
                          Note: {entry.notes}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeVitalEntry(entry.id)}
                      aria-label="Delete vital reading"
                      className="w-8 h-8 rounded-lg bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] shrink-0 active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quiet Non-Intrusive Disclaimer Footer */}
      <p className="pt-2 text-center text-[11px] text-[#838D96]/70">
        For personal tracking only — not a medical diagnosis.
      </p>

      {/* Doctor & WhatsApp Ready 4-Week Share Report Sheet */}
      {showShareSheet && fourWeekSummary && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm backdrop-fade flex items-end justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share 4-Week Vitals Report"
          onClick={() => setShowShareSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] arc-glass-sheet sheet-slide-up p-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#9CC8BA]">
                  4-WEEK REPORT · {fourWeekSummary.windowLabel}
                </div>
                <h3 className="text-lg font-semibold text-white mt-0.5">
                  Doctor & WhatsApp Summary
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShareSheet(false)}
                className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96]"
                aria-label="Close Share Report"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="rounded-2xl bg-[#0B0D0F] border border-[#1E2328] p-4 space-y-3 text-xs tabular-nums">
              <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
                <span className="font-semibold text-white">{fourWeekSummary.profile.name}</span>
                <span className="text-[#838D96]">
                  {fourWeekSummary.profile.age} yrs · {fourWeekSummary.profile.weightKg} kg ·{' '}
                  {formatGenderLabel(fourWeekSummary.profile.gender)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#14181B] border border-[#1E2328] p-2.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                    Fasting Avg
                  </div>
                  <div className="text-base font-semibold text-white mt-0.5">
                    {fourWeekSummary.fasting.avg !== null
                      ? `${fourWeekSummary.fasting.avg} mg/dL`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[#9CC8BA] mt-0.5">
                    {fourWeekSummary.fasting.latest !== null
                      ? `Latest ${fourWeekSummary.fasting.latest} ${fourWeekSummary.fasting.trend}`
                      : 'No logs'}
                  </div>
                </div>

                <div className="rounded-xl bg-[#14181B] border border-[#1E2328] p-2.5">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                    Post-Meal Avg
                  </div>
                  <div className="text-base font-semibold text-white mt-0.5">
                    {fourWeekSummary.postMeal.avg !== null
                      ? `${fourWeekSummary.postMeal.avg} mg/dL`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[#9CC8BA] mt-0.5">
                    {fourWeekSummary.postMeal.latest !== null
                      ? `Latest ${fourWeekSummary.postMeal.latest} ${fourWeekSummary.postMeal.trend}`
                      : 'No logs'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#14181B] border border-[#1E2328] p-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#838D96]">
                    Blood Pressure Avg
                  </div>
                  <div className="text-base font-semibold text-white mt-0.5">
                    {fourWeekSummary.bp.avgSystolic !== null && fourWeekSummary.bp.avgDiastolic !== null
                      ? `${fourWeekSummary.bp.avgSystolic}/${fourWeekSummary.bp.avgDiastolic} mmHg`
                      : '—'}
                  </div>
                </div>
                <div className="text-right text-[10px] text-[#9CC8BA]">
                  {fourWeekSummary.bp.latestSystolic !== null &&
                  fourWeekSummary.bp.latestDiastolic !== null
                    ? `Latest ${fourWeekSummary.bp.latestSystolic}/${fourWeekSummary.bp.latestDiastolic} ${fourWeekSummary.bp.trend}`
                    : 'No BP logs'}
                </div>
              </div>

              <div className="text-[11px] text-[#838D96]">
                <strong className="text-[#F2F4F5] font-medium">Sweets / Halwa / Kheer:</strong>{' '}
                {fourWeekSummary.sweetsContext}
              </div>

              <div className="text-[10px] text-[#838D96]/75 pt-1 border-t border-white/[0.05]">
                {fourWeekSummary.disclaimer}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={handleCopyWhatsAppReport}
                data-testid="copy-whatsapp-vitals-btn"
                className="w-full min-h-[46px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100"
              >
                <Copy className="w-4 h-4" strokeWidth={2} /> Copy WhatsApp Text
              </button>
              <button
                type="button"
                onClick={handleDownloadSummaryPng}
                data-testid="save-vitals-png-btn"
                className="w-full min-h-[46px] rounded-xl bg-[#1E2328] border border-white/[0.06] text-white font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform duration-100"
              >
                <Download className="w-4 h-4 text-[#9CC8BA]" strokeWidth={1.75} /> Save Summary PNG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Isolated Add / Edit Vital Profile Bottom Sheet (NEVER modifies main USER_PROFILE) */}
      {personModalMode && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm backdrop-fade flex items-end justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={personModalMode === 'add' ? 'Add Vitals Profile' : 'Edit Vitals Profile'}
          onClick={() => setPersonModalMode(null)}
        >
          <form
            onSubmit={handleSavePerson}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] arc-glass-sheet sheet-slide-up p-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96] flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-[#9CC8BA]" /> ISOLATED VITALS PROFILE
                </div>
                <h3 className="text-lg font-semibold text-white mt-0.5">
                  {personModalMode === 'add' ? 'Add Family Member' : `Edit ${activeProfile?.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPersonModalMode(null)}
                className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96]"
                aria-label="Close"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#838D96]">Name (e.g. Dad, Mom, Me)</span>
                <input
                  required
                  type="text"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Dad"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white focus:outline-none focus:border-[#9CC8BA]/50"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Age</span>
                  <input
                    required
                    type="number"
                    min={1}
                    max={120}
                    value={personAge}
                    onChange={(e) => setPersonAge(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#838D96]">Weight (kg)</span>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min={10}
                    max={300}
                    value={personWeight}
                    onChange={(e) => setPersonWeight(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D0F] border border-[#1E2328] text-sm text-white tabular-nums focus:outline-none focus:border-[#9CC8BA]/50"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-[#838D96]">Gender</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['male', 'female', 'other'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setPersonGender(g)}
                      className={`min-h-[40px] rounded-xl text-xs font-medium transition ${
                        personGender === g
                          ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/35'
                          : 'bg-[#0B0D0F] text-[#838D96] border border-[#1E2328]'
                      }`}
                    >
                      {formatGenderLabel(g)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#838D96]">
              Stored separately in Vitals — never alters your main ARC 616 fitness profile.
            </p>

            <div className="flex gap-2">
              {personModalMode === 'edit' && activeProfile && !activeProfile.isSelf && (
                <button
                  type="button"
                  onClick={handleDeletePerson}
                  className="min-h-[46px] px-4 rounded-xl bg-[#1B1415] border border-[#D95F5F]/40 text-xs font-semibold text-[#D95F5F]"
                >
                  Remove
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-[#9CC8BA] text-[#0B0D0F] font-semibold text-sm active:scale-[0.98]"
              >
                {personModalMode === 'add' ? 'Add Person' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
