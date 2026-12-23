import { MonthlyReviewData, WeeklyReviewData } from '../services/reviewEngine';
import { formatSleepDuration } from '../services/reviewEngine';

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
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

async function exportCanvas(canvas: HTMLCanvasElement, filename: string, shareTitle: string): Promise<'shared' | 'downloaded'> {
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), 'image/png');
  });

  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: shareTitle,
        text: `${shareTitle} — ARC 616`,
      });
      return 'shared';
    } catch {
      // Fall back to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

export interface ReviewPosterPayload {
  kind: 'weekly' | 'monthly';
  athleteName: string;
  weekly?: WeeklyReviewData;
  monthly?: MonthlyReviewData;
}

export async function generateAndShareReviewPoster(
  payload: ReviewPosterPayload
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Deep matte obsidian canvas
  ctx.fillStyle = '#0B0D0F';
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural border
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 40);
  ctx.strokeStyle = '#1E2328';
  ctx.lineWidth = 2;
  ctx.stroke();

  const isWeekly = payload.kind === 'weekly' && payload.weekly;
  const wData = payload.weekly;
  const mData = payload.monthly;

  const kicker = isWeekly ? 'ARC 616 · WEEKLY REVIEW' : 'ARC 616 · MONTHLY REVIEW';
  const periodLabel = isWeekly ? wData!.rangeLabel : mData!.monthLabel;
  const grade = isWeekly ? wData!.grade : mData!.grade;
  const score = isWeekly ? wData!.score : mData!.score;
  const topWin = isWeekly ? wData!.topWin : mData!.topWin;
  const nextFocus = isWeekly ? wData!.nextFocus : mData!.nextMonthFocus;
  const unit = isWeekly ? wData!.unit : mData!.unit;

  // Header
  ctx.fillStyle = '#838D96';
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText(kicker, 96, 140);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 60px Inter, sans-serif';
  ctx.fillText(periodLabel, 96, 224);

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '500 28px Inter, sans-serif';
  ctx.fillText((payload.athleteName || 'Athlete').trim(), 96, 274);

  // Grade & Score Hero Card
  drawRoundedRect(ctx, 96, 336, W - 192, 310, 32);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText(isWeekly ? 'SUNDAY VERDICT' : 'MONTHLY VERDICT', 140, 400);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 132px Inter, sans-serif';
  ctx.fillText(grade, 140, 560);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9CC8BA';
  ctx.font = '700 84px Inter, sans-serif';
  ctx.fillText(`${score}`, W - 140, 520);
  ctx.fillStyle = '#838D96';
  ctx.font = '500 26px Inter, sans-serif';
  ctx.fillText('BIOMETRIC SCORE / 100', W - 140, 568);
  ctx.textAlign = 'left';

  // 4 Key Metric Cards (2x2 grid)
  const metrics = isWeekly
    ? [
        { label: 'WORKOUTS', value: `${wData!.workoutsCompleted}` },
        { label: 'TOTAL TONNAGE', value: `${wData!.totalTonnageDisplay.toLocaleString()} ${unit}` },
        { label: 'AVG STEPS', value: wData!.avgSteps > 0 ? wData!.avgSteps.toLocaleString() : '—' },
        { label: 'AVG SLEEP', value: formatSleepDuration(wData!.avgSleepMinutes) },
      ]
    : [
        { label: 'WORKOUTS', value: `${mData!.workoutsCompleted}` },
        { label: 'TOTAL TONNAGE', value: `${mData!.totalTonnageDisplay.toLocaleString()} ${unit}` },
        { label: 'DISTANCE WALKED', value: mData!.estimatedKmWalked > 0 ? `~${mData!.estimatedKmWalked} km` : '—' },
        { label: 'AVG SLEEP', value: formatSleepDuration(mData!.avgSleepMinutes) },
      ];

  const cardW = (W - 192 - 28) / 2;
  const cardH = 190;
  metrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 96 + col * (cardW + 28);
    const y = 690 + row * (cardH + 28);

    drawRoundedRect(ctx, x, y, cardW, cardH, 28);
    ctx.fillStyle = '#14181B';
    ctx.fill();
    ctx.strokeStyle = '#1E2328';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#838D96';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillText(m.label, x + 32, y + 62);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 48px Inter, sans-serif';
    ctx.fillText(m.value, x + 32, y + 140);
  });

  // #1 Win Card
  drawRoundedRect(ctx, 96, 1140, W - 192, 240, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#9CC8BA';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText('#1 WIN', 140, 1200);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 32px Inter, sans-serif';
  const winLines = wrapLines(ctx, topWin, W - 280, 3);
  winLines.forEach((line, i) => ctx.fillText(line, 140, 1260 + i * 44));

  // #1 Focus Card
  drawRoundedRect(ctx, 96, 1412, W - 192, 240, 28);
  ctx.fillStyle = '#14181B';
  ctx.fill();
  ctx.strokeStyle = '#1E2328';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#838D96';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText(isWeekly ? '#1 FOCUS FOR NEXT WEEK' : 'NEXT MONTH’S FOCUS', 140, 1472);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 32px Inter, sans-serif';
  const focusLines = wrapLines(ctx, nextFocus, W - 280, 3);
  focusLines.forEach((line, i) => ctx.fillText(line, 140, 1532 + i * 44));

  // Footer
  ctx.fillStyle = '#838D96';
  ctx.font = '500 24px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ARC 616 · BUILT IN SILENCE', W / 2, H - 104);
  ctx.textAlign = 'left';

  const slug = isWeekly ? `arc616-weekly-${wData!.endDate}.png` : `arc616-monthly-${mData!.yearMonth}.png`;
  return exportCanvas(canvas, slug, `${kicker} (${periodLabel})`);
}
