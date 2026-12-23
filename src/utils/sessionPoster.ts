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

  // Deep Emerald-Teal Background Gradient
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#061816');
  bg.addColorStop(0.5, '#0B2B26');
  bg.addColorStop(1, '#051412');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient Radial Glows
  const mintGlow = ctx.createRadialGradient(W * 0.5, 220, 40, W * 0.5, 220, 560);
  mintGlow.addColorStop(0, 'rgba(110, 231, 183, 0.22)');
  mintGlow.addColorStop(1, 'rgba(6, 24, 22, 0)');
  ctx.fillStyle = mintGlow;
  ctx.fillRect(0, 0, W, 900);

  const goldGlow = ctx.createRadialGradient(W * 0.85, 1380, 30, W * 0.85, 1380, 460);
  goldGlow.addColorStop(0, 'rgba(216, 178, 124, 0.16)');
  goldGlow.addColorStop(1, 'rgba(6, 24, 22, 0)');
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 900, W, 1020);

  // Subtle Outer Framing Border
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.16)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 48);
  ctx.stroke();

  // Top Brand Emblem
  ctx.fillStyle = '#D8B27C';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`ARC 616  ·  CYCLE ${input.cycleNumber} DAY ${input.dayNumber}`, W / 2, 165);

  ctx.fillStyle = '#8EB0A8';
  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.dateLabel.toUpperCase(), W / 2, 215);

  // Editorial Headline (wrap cleanly if long)
  ctx.fillStyle = '#ECFAF6';
  ctx.font = '600 72px "Playfair Display", Georgia, serif';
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
    ctx.fillText(l, W / 2, 345 + idx * 88);
  });

  const subY = 365 + lines.slice(0, 3).length * 88;
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '500 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.routineTitle, W / 2, subY);

  // Luminous Mint-Emerald Hero Tonnage Card
  const heroY = subY + 80;
  const heroGrad = ctx.createLinearGradient(100, heroY, W - 100, heroY + 340);
  heroGrad.addColorStop(0, '#A7F3D0');
  heroGrad.addColorStop(1, '#6EE7B7');
  ctx.fillStyle = heroGrad;
  drawRoundedRect(ctx, 100, heroY, W - 200, 340, 44);
  ctx.fill();

  ctx.fillStyle = 'rgba(6, 33, 29, 0.72)';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('TOTAL VOLUME LIFTED', W / 2, heroY + 82);

  ctx.fillStyle = '#06211D';
  ctx.font = '700 96px "JetBrains Mono", monospace';
  ctx.fillText(input.tonnageText, W / 2, heroY + 196);

  ctx.fillStyle = 'rgba(6, 33, 29, 0.78)';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.tonnageEquivalent, W / 2, heroY + 270);

  // 4 Secondary Frosted Glass Metric Tiles (2x2)
  const tileY = heroY + 390;
  const tileW = (W - 200 - 32) / 2;
  const tileH = 188;
  const stats = [
    { label: 'DURATION', val: `${input.durationMinutes} min`, accent: '#ECFAF6' },
    { label: 'HARD SETS', val: `${input.setsCompleted}`, accent: '#A7F3D0' },
    { label: 'PERSONAL RECORDS', val: `${input.prCount}`, accent: '#D8B27C' },
    { label: 'ACTIVE STREAK', val: `${Math.max(1, input.activeStreak)} days`, accent: '#34D399' },
  ];

  stats.forEach((st, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = 100 + col * (tileW + 32);
    const ty = tileY + row * (tileH + 28);
    ctx.fillStyle = 'rgba(18, 59, 52, 0.52)';
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.18)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, tx, ty, tileW, tileH, 32);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8EB0A8';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(st.label, tx + 36, ty + 62);

    ctx.fillStyle = st.accent;
    ctx.font = '700 58px "JetBrains Mono", monospace';
    ctx.fillText(st.val, tx + 36, ty + 142);
  });

  // Trained Muscles Summary Box
  const musY = tileY + tileH * 2 + 74;
  ctx.fillStyle = 'rgba(18, 59, 52, 0.45)';
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.16)';
  drawRoundedRect(ctx, 100, musY, W - 200, 260, 36);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#D8B27C';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('MUSCLES TRAINED · FRONT & REAR', 142, musY + 62);

  const primaryList = input.trainedMuscles.primary.map((m) => MUSCLE_LABELS[m]).join('  ·  ') || 'Recovery & Mobility';
  const secondaryList = input.trainedMuscles.secondary.map((m) => MUSCLE_LABELS[m]).join('  ·  ');

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`● Primary: ${primaryList.slice(0, 44)}`, 142, musY + 132);

  if (secondaryList) {
    ctx.fillStyle = '#D8B27C';
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`● Secondary: ${secondaryList.slice(0, 46)}`, 142, musY + 196);
  }

  // Minimal Editorial Footer Anchor
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(142, 176, 168, 0.72)';
  ctx.font = '500 26px "JetBrains Mono", monospace';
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
      // Fallback to direct download if user cancels or platform blocks file share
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
