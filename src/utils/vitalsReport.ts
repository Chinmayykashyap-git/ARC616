import { SweetsFrequency, VitalEntry, VitalProfile } from '../types';
import { SWEETS_FREQUENCY_OPTIONS } from './vitalsVerdict';

export type TrendArrow = '↑' | '↓' | '→';

export interface SugarBucketSummary {
  count: number;
  avg: number | null;
  latest: number | null;
  trend: TrendArrow;
}

export interface FourWeekVitalsSummary {
  profile: VitalProfile;
  windowLabel: string;
  readingCount: number;
  fasting: SugarBucketSummary;
  postMeal: SugarBucketSummary;
  bp: {
    count: number;
    avgSystolic: number | null;
    avgDiastolic: number | null;
    latestSystolic: number | null;
    latestDiastolic: number | null;
    avgPulse: number | null;
    trend: TrendArrow;
  };
  sweetsContext: string;
  disclaimer: string;
  generatedDateLabel: string;
}

function computeTrendArrow(chronologicalValues: number[], threshold = 5): TrendArrow {
  if (chronologicalValues.length < 2) return '→';
  const latest = chronologicalValues[chronologicalValues.length - 1];
  const earlier = chronologicalValues.slice(0, -1);
  const earlierAvg = earlier.reduce((s, v) => s + v, 0) / earlier.length;
  const diff = latest - earlierAvg;
  if (diff >= threshold) return '↑';
  if (diff <= -threshold) return '↓';
  return '→';
}

function formatDateShort(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatGender(g: VitalProfile['gender']): string {
  if (g === 'female') return 'Female';
  if (g === 'other') return 'Other';
  return 'Male';
}

export function buildFourWeekVitalsSummary(
  profile: VitalProfile,
  allEntriesForProfile: VitalEntry[],
  now = new Date()
): FourWeekVitalsSummary {
  const cutoffMs = now.getTime() - 28 * 86400000;
  const startWindowDate = new Date(cutoffMs);
  const windowLabel = `${startWindowDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })} – ${formatDateShort(now)}`;

  const recentEntries = allEntriesForProfile
    .filter((e) => !e.deleted && new Date(e.recordedAt).getTime() >= cutoffMs)
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)); // oldest -> newest

  const fastingVals = recentEntries
    .filter((e) => typeof e.sugarMgDl === 'number' && e.sugarMgDl > 0 && (e.sugarType || 'fasting') === 'fasting')
    .map((e) => e.sugarMgDl!);

  const postMealVals = recentEntries
    .filter(
      (e) =>
        typeof e.sugarMgDl === 'number' &&
        e.sugarMgDl > 0 &&
        (e.sugarType === 'pp_2hr' || e.sugarType === 'pp_1hr' || e.sugarType === 'random')
    )
    .map((e) => e.sugarMgDl!);

  const bpEntries = recentEntries.filter(
    (e) =>
      typeof e.systolic === 'number' &&
      e.systolic > 0 &&
      typeof e.diastolic === 'number' &&
      e.diastolic > 0
  );

  const pulseVals = recentEntries
    .filter((e) => typeof e.pulseBpm === 'number' && e.pulseBpm > 0)
    .map((e) => e.pulseBpm!);

  // Sweets frequency context (count distribution + latest)
  const sweetsVals = recentEntries
    .map((e) => e.sweetsWeek)
    .filter((v): v is SweetsFrequency => Boolean(v));
  let sweetsContext = 'Not recorded in last 4 weeks';
  if (sweetsVals.length > 0) {
    const counts = new Map<SweetsFrequency, number>();
    sweetsVals.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    let topFreq = sweetsVals[sweetsVals.length - 1];
    let topCount = 0;
    counts.forEach((c, freq) => {
      if (c > topCount) {
        topCount = c;
        topFreq = freq;
      }
    });
    const latestFreq = sweetsVals[sweetsVals.length - 1];
    const latestLabel =
      SWEETS_FREQUENCY_OPTIONS.find((o) => o.id === latestFreq)?.label || latestFreq;
    const topLabel = SWEETS_FREQUENCY_OPTIONS.find((o) => o.id === topFreq)?.label || topFreq;
    sweetsContext =
      latestFreq === topFreq
        ? `Typical & latest: ${latestLabel}`
        : `Latest: ${latestLabel} · Typical: ${topLabel}`;
  }

  const avgOf = (arr: number[]) =>
    arr.length > 0 ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) : null;

  return {
    profile,
    windowLabel,
    readingCount: recentEntries.length,
    fasting: {
      count: fastingVals.length,
      avg: avgOf(fastingVals),
      latest: fastingVals.length > 0 ? fastingVals[fastingVals.length - 1] : null,
      trend: computeTrendArrow(fastingVals, 5),
    },
    postMeal: {
      count: postMealVals.length,
      avg: avgOf(postMealVals),
      latest: postMealVals.length > 0 ? postMealVals[postMealVals.length - 1] : null,
      trend: computeTrendArrow(postMealVals, 7),
    },
    bp: {
      count: bpEntries.length,
      avgSystolic: avgOf(bpEntries.map((e) => e.systolic!)),
      avgDiastolic: avgOf(bpEntries.map((e) => e.diastolic!)),
      latestSystolic: bpEntries.length > 0 ? bpEntries[bpEntries.length - 1].systolic! : null,
      latestDiastolic: bpEntries.length > 0 ? bpEntries[bpEntries.length - 1].diastolic! : null,
      avgPulse: avgOf(pulseVals),
      trend: computeTrendArrow(
        bpEntries.map((e) => e.systolic!),
        5
      ),
    },
    sweetsContext,
    disclaimer: 'For personal tracking only — not a medical diagnosis.',
    generatedDateLabel: formatDateShort(now),
  };
}

export function formatWhatsAppVitalsText(summary: FourWeekVitalsSummary): string {
  const { profile, windowLabel, fasting, postMeal, bp, sweetsContext, disclaimer } = summary;
  const lines: string[] = [
    `ARC 616 — 4-Week Vitals Summary`,
    `Period: ${windowLabel} (${summary.readingCount} ${summary.readingCount === 1 ? 'reading' : 'readings'})`,
    `Profile: ${profile.name} · ${profile.age} yrs · ${profile.weightKg} kg · ${formatGender(profile.gender)}`,
    ``,
    `Blood Sugar (mg/dL):`,
    fasting.avg !== null
      ? `• Fasting Avg: ${fasting.avg} mg/dL (Latest: ${fasting.latest} ${fasting.trend}, n=${fasting.count})`
      : `• Fasting: No readings in last 4 weeks`,
    postMeal.avg !== null
      ? `• Post-Meal / Random Avg: ${postMeal.avg} mg/dL (Latest: ${postMeal.latest} ${postMeal.trend}, n=${postMeal.count})`
      : `• Post-Meal / Random: No readings in last 4 weeks`,
    ``,
    `Blood Pressure (mmHg):`,
    bp.avgSystolic !== null && bp.avgDiastolic !== null
      ? `• Average: ${bp.avgSystolic}/${bp.avgDiastolic} mmHg${bp.avgPulse ? ` · Pulse ${bp.avgPulse} bpm` : ''}`
      : `• Average: No readings in last 4 weeks`,
    bp.latestSystolic !== null && bp.latestDiastolic !== null
      ? `• Latest: ${bp.latestSystolic}/${bp.latestDiastolic} mmHg ${bp.trend} (n=${bp.count})`
      : '',
    ``,
    `Weekly Sweets / Halwa / Kheer: ${sweetsContext}`,
    ``,
    `Note: ${disclaimer}`,
  ];

  return lines.filter((line, idx) => !(line === '' && lines[idx - 1] === '')).join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadVitalsSummaryPng(summary: FourWeekVitalsSummary): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian canvas
  ctx.fillStyle = '#0B0D0F';
  ctx.fillRect(0, 0, width, height);

  // Subtle top brand bar
  ctx.fillStyle = '#9CC8BA';
  ctx.font = '600 26px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('ΛRC 616  ·  4-WEEK VITALS SUMMARY', 72, 92);

  ctx.fillStyle = '#838D96';
  ctx.font = '500 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.windowLabel, 72, 134);

  // Profile Card
  drawRoundedRect(ctx, 64, 174, width - 128, 162, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('PROFILE', 100, 224);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.profile.name, 100, 276);

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '500 26px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${summary.profile.age} yrs  ·  ${summary.profile.weightKg} kg  ·  ${formatGender(summary.profile.gender)}  ·  ${summary.readingCount} readings`,
    100,
    316
  );

  // Blood Sugar Card
  drawRoundedRect(ctx, 64, 368, width - 128, 316, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('BLOOD SUGAR (mg/dL)', 100, 420);

  // Two inner tiles: Fasting & Post-Meal
  const tileW = (width - 128 - 72 - 24) / 2;
  drawRoundedRect(ctx, 100, 446, tileW, 206, 22);
  ctx.fillStyle = '#0B0D0F';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('FASTING AVG', 128, 490);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 56px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.fasting.avg !== null ? `${summary.fasting.avg}` : '—',
    128,
    560
  );

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '500 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.fasting.latest !== null
      ? `Latest ${summary.fasting.latest} ${summary.fasting.trend} (${summary.fasting.count} logs)`
      : 'No fasting logs',
    128,
    616
  );

  const rightX = 100 + tileW + 24;
  drawRoundedRect(ctx, rightX, 446, tileW, 206, 22);
  ctx.fillStyle = '#0B0D0F';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('POST-MEAL / RANDOM', rightX + 28, 490);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 56px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.postMeal.avg !== null ? `${summary.postMeal.avg}` : '—',
    rightX + 28,
    560
  );

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '500 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.postMeal.latest !== null
      ? `Latest ${summary.postMeal.latest} ${summary.postMeal.trend} (${summary.postMeal.count} logs)`
      : 'No post-meal logs',
    rightX + 28,
    616
  );

  // Blood Pressure Card
  drawRoundedRect(ctx, 64, 716, width - 128, 250, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('BLOOD PRESSURE (mmHg)', 100, 768);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 62px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.bp.avgSystolic !== null && summary.bp.avgDiastolic !== null
      ? `${summary.bp.avgSystolic} / ${summary.bp.avgDiastolic}`
      : '— / —',
    100,
    852
  );

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '500 25px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    summary.bp.latestSystolic !== null && summary.bp.latestDiastolic !== null
      ? `Latest: ${summary.bp.latestSystolic}/${summary.bp.latestDiastolic} mmHg ${summary.bp.trend}${
          summary.bp.avgPulse ? `  ·  Avg Pulse ${summary.bp.avgPulse} bpm` : ''
        }  (${summary.bp.count} logs)`
      : 'No BP logs in the last 4 weeks',
    100,
    916
  );

  // Weekly Sweets Context Card
  drawRoundedRect(ctx, 64, 998, width - 128, 152, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 20px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('WEEKLY SWEETS / HALWA / KHEER CONTEXT', 100, 1052);

  ctx.fillStyle = '#F2F4F5';
  ctx.font = '600 30px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.sweetsContext, 100, 1108);

  // Footer Disclaimer
  ctx.fillStyle = '#838D96';
  ctx.font = '500 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.disclaimer, 72, 1244);

  ctx.fillStyle = '#525B63';
  ctx.font = '600 18px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(`GENERATED ${summary.generatedDateLabel.toUpperCase()}  ·  ARC 616`, 72, 1284);

  const safeName = summary.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'vitals';
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `arc616-vitals-${safeName}-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
}
