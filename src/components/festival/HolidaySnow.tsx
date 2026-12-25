import React, { useEffect, useRef, useState } from 'react';
import {
  FESTIVAL_SNOW_EVENT,
  getStoredSnowEnabled,
  isHolidayFestivalActive,
} from '../../utils/holidayFestival';

interface Flake {
  x: number;
  y: number;
  size: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  kind: 'dot' | 'star' | 'flake' | 'gold';
}

/**
 * Hardware-accelerated 60fps floating snow & delicate gold sparkle canvas.
 * Runs only when `isHolidayFestivalActive() && letItSnow`.
 */
export const HolidaySnow: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [festivalActive] = useState(() => isHolidayFestivalActive());
  const [snowEnabled, setSnowEnabled] = useState(() => getStoredSnowEnabled());

  useEffect(() => {
    const onSnowChange = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setSnowEnabled(typeof detail === 'boolean' ? detail : getStoredSnowEnabled());
    };
    window.addEventListener(FESTIVAL_SNOW_EVENT, onSnowChange);
    return () => window.removeEventListener(FESTIVAL_SNOW_EVENT, onSnowChange);
  }, []);

  useEffect(() => {
    if (!festivalActive || !snowEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const FLAKE_COUNT = 52;
    const flakes: Flake[] = Array.from({ length: FLAKE_COUNT }, (_, idx) => {
      const kind: Flake['kind'] =
        idx % 9 === 0 ? 'gold' : idx % 5 === 0 ? 'flake' : idx % 3 === 0 ? 'star' : 'dot';
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: 2 + Math.random() * 4,
        speedY: 0.35 + Math.random() * 0.75,
        swayAmp: 0.35 + Math.random() * 0.7,
        swaySpeed: 0.008 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.3 + Math.random() * 0.5,
        kind,
      };
    });

    const drawCrystal = (x: number, y: number, r: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI) / 3;
        const dx = Math.cos(angle) * r;
        const dy = Math.sin(angle) * r;
        ctx.moveTo(x - dx, y - dy);
        ctx.lineTo(x + dx, y + dy);
      }
      ctx.stroke();
    };

    let tick = 0;
    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY;
        f.x += Math.sin(tick * f.swaySpeed + f.phase) * f.swayAmp;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        if (f.kind === 'gold') {
          const twinkle = 0.45 + 0.55 * Math.sin(tick * 0.05 + f.phase);
          ctx.fillStyle = `rgba(255, 215, 0, ${(f.opacity * twinkle).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (f.kind === 'flake') {
          drawCrystal(f.x, f.y, f.size * 0.75, `rgba(242, 244, 245, ${f.opacity.toFixed(2)})`);
        } else if (f.kind === 'star') {
          ctx.fillStyle = `rgba(255, 255, 255, ${(f.opacity * 0.9).toFixed(2)})`;
          ctx.fillRect(f.x - f.size * 0.35, f.y - 0.5, f.size * 0.7, 1);
          ctx.fillRect(f.x - 0.5, f.y - f.size * 0.35, 1, f.size * 0.7);
        } else {
          ctx.fillStyle = `rgba(242, 244, 245, ${f.opacity.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [festivalActive, snowEnabled]);

  if (!festivalActive || !snowEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="holiday-snow-canvas"
      className="fixed inset-0 z-30 pointer-events-none"
    />
  );
};

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
  shape: 'rect' | 'circle' | 'spark';
}

/**
 * Full-screen festive confetti & gold sparkle burst triggered on "Tap Cheer".
 */
export const CheerConfettiBurst: React.FC<{ burstTrigger: number }> = ({ burstTrigger }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstTrigger <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = ['#FFD700', '#F5B041', '#D32F2F', '#2E7D32', '#FFFFFF', '#9CC8BA'];
    const originX = width * 0.5;
    const originY = height * 0.72;

    const particles: ConfettiParticle[] = Array.from({ length: 68 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 5 + Math.random() * 9.5;
      return {
        x: originX + (Math.random() - 0.5) * 80,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 3.5 + Math.random() * 5,
        color: palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.22,
        alpha: 1,
        shape: i % 4 === 0 ? 'spark' : i % 3 === 0 ? 'circle' : 'rect',
      };
    });

    let rafId = 0;
    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24; // gravity
        p.vx *= 0.985;
        p.rotation += p.vr;
        p.alpha -= 0.012;

        if (p.alpha <= 0) continue;
        alive++;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'spark') {
          ctx.fillRect(-p.size * 0.65, -1, p.size * 1.3, 2);
          ctx.fillRect(-1, -p.size * 0.65, 2, p.size * 1.3);
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstTrigger]);

  if (burstTrigger <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none"
    />
  );
};
