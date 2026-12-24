import { SugarReadingType, SweetsFrequency, VitalEntry, VitalProfile } from '../types';

export interface SugarTypeMeta {
  id: SugarReadingType;
  label: string;
  shortLabel: string;
  windowHelper: string;
}

export const SUGAR_TYPE_OPTIONS: SugarTypeMeta[] = [
  {
    id: 'fasting',
    label: 'Fasting',
    shortLabel: 'Fasting',
    windowHelper: '8+ hrs with no food (water is fine)',
  },
  {
    id: 'pp_2hr',
    label: 'PP (2 hr)',
    shortLabel: 'PP 2hr',
    windowHelper: 'Standard post-meal check — ~2 hrs after first bite',
  },
  {
    id: 'pp_1hr',
    label: 'PP (1 hr)',
    shortLabel: 'PP 1hr',
    windowHelper: 'Early peak check — ~1 hr after first bite',
  },
  {
    id: 'random',
    label: 'Random',
    shortLabel: 'Random',
    windowHelper: 'Any time of day, regardless of meals',
  },
];

export const SWEETS_FREQUENCY_OPTIONS: {
  id: SweetsFrequency;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'none', label: 'None', shortLabel: 'No sweets' },
  { id: '1-2', label: '1–2 times', shortLabel: 'Sweets 1–2×' },
  { id: '3-4', label: '3–4 times', shortLabel: 'Sweets 3–4×' },
  { id: 'daily', label: 'Daily / Festive', shortLabel: 'Daily sweets' },
];

export type VitalTone = 'sage' | 'warn' | 'danger' | 'neutral';

export interface VitalClassification {
  status: string;
  tone: VitalTone;
  urgent?: boolean;
}

export function classifyBloodSugar(
  mgDl: number,
  type: SugarReadingType = 'fasting'
): VitalClassification {
  if (mgDl < 70) {
    return { status: 'Low', tone: 'danger', urgent: true };
  }

  switch (type) {
    case 'fasting':
      if (mgDl < 100) return { status: 'Normal', tone: 'sage' };
      if (mgDl <= 125) return { status: 'Elevated', tone: 'warn' };
      return { status: 'High', tone: 'danger' };

    case 'pp_2hr':
      if (mgDl < 140) return { status: 'Normal', tone: 'sage' };
      if (mgDl <= 199) return { status: 'Elevated', tone: 'warn' };
      return { status: 'High', tone: 'danger' };

    case 'pp_1hr':
      if (mgDl < 180) return { status: 'Normal', tone: 'sage' };
      if (mgDl <= 199) return { status: 'Slightly High', tone: 'warn' };
      return { status: 'High', tone: 'danger' };

    case 'random':
    default:
      if (mgDl < 140) return { status: 'Normal', tone: 'sage' };
      if (mgDl <= 199) return { status: 'Watch', tone: 'warn' };
      return { status: 'High', tone: 'danger' };
  }
}

export function classifyBloodPressure(
  systolic: number,
  diastolic: number
): VitalClassification {
  if (systolic >= 180 || diastolic >= 120) {
    return { status: 'Very High', tone: 'danger', urgent: true };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { status: 'High (Stage 2)', tone: 'danger' };
  }
  if ((systolic >= 130 && systolic <= 139) || (diastolic >= 80 && diastolic <= 89)) {
    return { status: 'High (Stage 1)', tone: 'warn' };
  }
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return { status: 'Elevated', tone: 'warn' };
  }
  return { status: 'Normal', tone: 'sage' };
}

export interface VitalVerdictResult {
  headline: string;
  tone: VitalTone;
  sugarClass?: VitalClassification;
  bpClass?: VitalClassification;
  summary: string;
}

export interface VitalReadingInput {
  sugarMgDl?: number;
  sugarType?: SugarReadingType;
  systolic?: number;
  diastolic?: number;
  pulseBpm?: number;
  sweetsWeek?: SweetsFrequency;
  notes?: string;
}

export function generateVitalVerdict(
  input: VitalReadingInput,
  previousEntriesForProfile: VitalEntry[],
  profile?: VitalProfile
): VitalVerdictResult {
  const hasSugar = typeof input.sugarMgDl === 'number' && input.sugarMgDl > 0;
  const hasBP =
    typeof input.systolic === 'number' &&
    input.systolic > 0 &&
    typeof input.diastolic === 'number' &&
    input.diastolic > 0;

  if (!hasSugar && !hasBP) {
    return {
      headline: 'Ready to log',
      tone: 'neutral',
      summary: 'Enter a blood sugar or blood pressure reading to generate this week’s verdict.',
    };
  }

  const sugarType = input.sugarType || 'fasting';
  const sugarMeta = SUGAR_TYPE_OPTIONS.find((s) => s.id === sugarType) || SUGAR_TYPE_OPTIONS[0];
  const sugarClass = hasSugar ? classifyBloodSugar(input.sugarMgDl!, sugarType) : undefined;
  const bpClass = hasBP ? classifyBloodPressure(input.systolic!, input.diastolic!) : undefined;

  // Find most recent comparable previous reading for this person
  const prevSameTypeSugar = hasSugar
    ? previousEntriesForProfile.find(
        (e) => typeof e.sugarMgDl === 'number' && e.sugarMgDl > 0 && e.sugarType === sugarType
      )
    : undefined;
  const prevAnyBP = hasBP
    ? previousEntriesForProfile.find(
        (e) =>
          typeof e.systolic === 'number' &&
          e.systolic > 0 &&
          typeof e.diastolic === 'number' &&
          e.diastolic > 0
      )
    : undefined;

  const sentences: string[] = [];
  const personPrefix = profile && !profile.isSelf ? `${profile.name}'s ` : '';

  // Urgent conditions first
  if (bpClass?.urgent) {
    sentences.push(
      `${personPrefix}Blood pressure is very high at ${input.systolic}/${input.diastolic} mmHg — rest quietly for 5 minutes, re-check, and seek prompt medical attention if it stays elevated or if there are symptoms.`
    );
  }
  if (sugarClass?.urgent) {
    sentences.push(
      `${personPrefix}Blood sugar is low at ${input.sugarMgDl} mg/dL — take a fast-acting carbohydrate right away and re-check in 15 minutes.`
    );
  }

  // Sugar analysis + sweets context
  if (hasSugar && sugarClass && !sugarClass.urgent) {
    const delta =
      prevSameTypeSugar && prevSameTypeSugar.sugarMgDl
        ? Math.round(input.sugarMgDl! - prevSameTypeSugar.sugarMgDl)
        : null;
    const deltaText =
      delta !== null && delta !== 0
        ? ` (${delta > 0 ? '+' : ''}${delta} vs last ${sugarMeta.shortLabel.toLowerCase()})`
        : delta === 0
        ? ' (steady vs last check)'
        : '';

    if (sugarClass.tone === 'sage') {
      sentences.push(
        `${personPrefix}${sugarMeta.label} sugar is right in the normal range at ${input.sugarMgDl} mg/dL${deltaText}.`
      );
      if (input.sweetsWeek === 'none' || input.sweetsWeek === '1-2') {
        sentences.push('Keeping sweets light and staying consistent with daily walks is paying off.');
      } else if (input.sweetsWeek === '3-4' || input.sweetsWeek === 'daily') {
        sentences.push(
          'Even though today’s check looks normal, easing back on frequent halwa/mithai keeps next week steady too.'
        );
      }
    } else if (sugarClass.tone === 'warn') {
      sentences.push(
        `${personPrefix}${sugarMeta.label} sugar is slightly up at ${input.sugarMgDl} mg/dL${deltaText}.`
      );
      if (input.sweetsWeek === '3-4' || input.sweetsWeek === 'daily') {
        const freqText = input.sweetsWeek === 'daily' ? 'daily/festive sweets' : 'halwa/sweets 3–4 times this week';
        sentences.push(
          `Since you had ${freqText}, cutting back on evening mithai and adding a 20-min post-dinner walk usually helps bring this down.`
        );
      } else if (input.sweetsWeek === '1-2') {
        sentences.push(
          'Pairing carbs with protein/fiber and taking a relaxed 15–20 min walk after dinner can smooth this out by next week.'
        );
      } else {
        sentences.push(
          'Since sweets were off the menu this week, check dinner rice/roti portions, sleep quality, and post-meal walking.'
        );
      }
    } else {
      sentences.push(
        `${personPrefix}${sugarMeta.label} sugar is high at ${input.sugarMgDl} mg/dL${deltaText}.`
      );
      if (input.sweetsWeek === '3-4' || input.sweetsWeek === 'daily') {
        sentences.push(
          'Pause sweets, halwa, and kheer for the next few days, prioritize light post-meal walks, and share repeated high readings with a doctor.'
        );
      } else {
        sentences.push(
          'Keep evening meals lighter on refined carbs, stay hydrated, and review repeated readings above range with your doctor.'
        );
      }
    }
  }

  // Blood Pressure analysis
  if (hasBP && bpClass && !bpClass.urgent) {
    const sysDelta =
      prevAnyBP && prevAnyBP.systolic ? Math.round(input.systolic! - prevAnyBP.systolic) : null;
    const bpDeltaText =
      sysDelta !== null && Math.abs(sysDelta) >= 3
        ? ` (${sysDelta > 0 ? '+' : ''}${sysDelta} systolic vs last check)`
        : '';

    if (bpClass.tone === 'sage') {
      sentences.push(
        `Blood pressure looks calm and normal at ${input.systolic}/${input.diastolic} mmHg${bpDeltaText}.`
      );
    } else if (bpClass.tone === 'warn') {
      sentences.push(
        `Blood pressure is ${bpClass.status.toLowerCase()} at ${input.systolic}/${input.diastolic} mmHg${bpDeltaText} — watch salty snacks/pickles and aim for steady daily walks.`
      );
    } else {
      sentences.push(
        `Blood pressure is ${bpClass.status.toLowerCase()} at ${input.systolic}/${input.diastolic} mmHg${bpDeltaText} — re-check seated after 5 minutes of quiet rest and share persistent trends with a doctor.`
      );
    }
  }

  // Overall tone & crisp headline
  const tones: VitalTone[] = [sugarClass?.tone, bpClass?.tone].filter(
    (t): t is VitalTone => Boolean(t)
  );
  const overallTone: VitalTone = tones.includes('danger')
    ? 'danger'
    : tones.includes('warn')
    ? 'warn'
    : tones.includes('sage')
    ? 'sage'
    : 'neutral';

  let headline = 'Steady Reading';
  if (bpClass?.urgent) headline = 'Very High BP — Re-Check Now';
  else if (sugarClass?.urgent) headline = 'Low Sugar Alert';
  else if (overallTone === 'sage') headline = 'All Clear & Steady';
  else if (overallTone === 'warn') headline = 'Slightly Elevated — Watch Pace';
  else if (overallTone === 'danger') headline = 'Above Range — Follow Up';

  return {
    headline,
    tone: overallTone,
    sugarClass,
    bpClass,
    summary: sentences.join(' '),
  };
}
