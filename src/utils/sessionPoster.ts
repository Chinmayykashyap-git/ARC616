import { DailyTargetMuscleSummary, MUSCLE_LABELS } from '../services/calculations';

export interface SessionPosterInput {
  headline: string;
  routineTitle: string;
  cycleNumber: number;
  dayNumber: number;
  dateLabel: string;
  tonnageText: string;
  tonnageEquivalent: string;
  durationMinutes: number;
  setsCompleted: number;
  prCount: number;
  activeStreak: number;
  trainedMuscles: DailyTargetMuscleSummary;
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

export async function generateAndShareSessionPoster(input: SessionPosterInput): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Matte Charcoal-Pine Canvas (#111B1C)
  ctx.fillStyle = '#111B1C';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 40);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#8CE6AE';
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ARC 616  ·  CYCLE ${input.cycleNumber} DAY ${input.dayNumber}`, W / 2, 165);

  ctx.fillStyle = '#8A9B9A';
  ctx.font = '500 26px Inter, system-ui, sans-serif';
  ctx.fillText(input.dateLabel.toUpperCase(), W / 2, 215);

  // Headline
  ctx.fillStyle = '#F3F6F5';
  ctx.font = '700 66px Inter, system-ui, sans-serif';
  const words = input.headline.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > W - 180) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, idx) => {
    ctx.fillText(l, W / 2, 340 + idx * 82);
  });

  const subY = 360 + lines.slice(0, 3).length * 82;
  ctx.fillStyle = '#8A9B9A';
  ctx.font = '500 32px Inter, system-ui, sans-serif';
  ctx.fillText(input.routineTitle, W / 2, subY);

  // Mint Hero Card (#B8F5CE -> #86E4AC)
  const heroY = subY + 76;
  const heroGrad = ctx.createLinearGradient(100, heroY, W - 100, heroY + 330);
  heroGrad.addColorStop(0, '#B8F5CE');
  heroGrad.addColorStop(1, '#86E4AC');
  ctx.fillStyle = heroGrad;
  drawRoundedRect(ctx, 100, heroY, W - 200, 330, 36);
  ctx.fill();

  ctx.fillStyle = 'rgba(12, 27, 24, 0.72)';
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillText('TOTAL VOLUME LIFTED', W / 2, heroY + 82);

  ctx.fillStyle = '#0C1B18';
  ctx.font = '700 94px Inter, system-ui, sans-serif';
  ctx.fillText(input.tonnageText, W / 2, heroY + 194);

  ctx.fillStyle = 'rgba(12, 27, 24, 0.78)';
  ctx.font = '500 30px Inter, system-ui, sans-serif';
  ctx.fillText(input.tonnageEquivalent, W / 2, heroY + 266);

  // 4 Matte Metric Tiles (#182526)
  const tileY = heroY + 380;
  const tileW = (W - 200 - 32) / 2;
  const tileH = 184;
  const stats = [
    { label: 'DURATION', val: `${input.durationMinutes} min`, accent: '#F3F6F5' },
    { label: 'HARD SETS', val: `${input.setsCompleted}`, accent: '#8CE6AE' },
    { label: 'PERSONAL RECORDS', val: `${input.prCount}`, accent: '#8CE6AE' },
    { label: 'ACTIVE STREAK', val: `${Math.max(1, input.activeStreak)} days`, accent: '#F3F6F5' },
  ];

  stats.forEach((st, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = 100 + col * (tileW + 32);
    const ty = tileY + row * (tileH + 28);
    ctx.fillStyle = '#182526';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, tx, ty, tileW, tileH, 28);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8A9B9A';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(st.label, tx + 36, ty + 62);

    ctx.fillStyle = st.accent;
    ctx.font = '700 56px Inter, system-ui, sans-serif';
    ctx.fillText(st.val, tx + 36, ty + 140);
  });

  // Trained Muscles Card
  const musY = tileY + tileH * 2 + 72;
  ctx.fillStyle = '#182526';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  drawRoundedRect(ctx, 100, musY, W - 200, 250, 32);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8A9B9A';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText('MUSCLES TRAINED', 142, musY + 62);

  const primaryList = input.trainedMuscles.primary.map((m) => MUSCLE_LABELS[m]).join(' · ') || 'Recovery & Mobility';
  const secondaryList = input.trainedMuscles.secondary.map((m) => MUSCLE_LABELS[m]).join(' · ');

  ctx.fillStyle = '#8CE6AE';
  ctx.font = '600 32px Inter, system-ui, sans-serif';
  ctx.fillText(`Primary: ${primaryList.slice(0, 44)}`, 142, musY + 130);

  if (secondaryList) {
    ctx.fillStyle = '#8A9B9A';
    ctx.font = '500 28px Inter, system-ui, sans-serif';
    ctx.fillText(`Secondary: ${secondaryList.slice(0, 46)}`, 142, musY + 190);
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(138, 155, 154, 0.7)';
  ctx.font = '500 24px Inter, system-ui, sans-serif';
  ctx.fillText('ARC 616 · BUILT IN SILENCE', W / 2, H - 115);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png', 1);
  });

  const filename = `arc616-c${input.cycleNumber}d${input.dayNumber}-${new Date().toISOString().slice(0, 10)}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  const navShare = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (typeof navShare.share === 'function' && navShare.canShare?.({ files: [file] })) {
    try {
      await navShare.share({
        title: `ARC 616 — ${input.routineTitle}`,
        text: `${input.headline} (${input.tonnageText})`,
        files: [file],
      });
      return 'shared';
    } catch {
      // Fallback to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}
