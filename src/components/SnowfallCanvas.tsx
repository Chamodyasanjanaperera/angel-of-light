'use client';

import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  isGold: boolean;
  depth: 0 | 1 | 2;
}

/**
 * Lightweight, dreamy 2D Canvas Snowfall Overlay:
 * - Translucent ivory-white flakes with occasional warm candlelight-gold glints
 * - 3 depth layers + gentle sinusoidal wind sway
 * - Capped at ~55 flakes desktop / ~28 mobile
 * - Pauses when document.hidden is true and respects prefers-reduced-motion
 */
export default function SnowfallCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Respect user reduced-motion preference
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let paused = document.hidden;
    let lastTime = performance.now();

    const makeFlake = (randomY: boolean): Snowflake => {
      const r = Math.random();
      const depth: 0 | 1 | 2 = r < 0.45 ? 0 : r < 0.82 ? 1 : 2;
      const isGold = Math.random() < 0.18;
      if (depth === 0) {
        // Far, delicate mist flakes
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -10,
          radius: 0.9 + Math.random() * 0.9,
          speedY: 14 + Math.random() * 10,
          swayAmp: 8 + Math.random() * 10,
          swaySpeed: 0.45 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
          opacity: 0.18 + Math.random() * 0.2,
          isGold,
          depth,
        };
      }
      if (depth === 1) {
        // Mid-ground drifting snow
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -14,
          radius: 1.5 + Math.random() * 1.2,
          speedY: 22 + Math.random() * 14,
          swayAmp: 14 + Math.random() * 14,
          swaySpeed: 0.6 + Math.random() * 0.4,
          phase: Math.random() * Math.PI * 2,
          opacity: 0.28 + Math.random() * 0.24,
          isGold,
          depth,
        };
      }
      // Near, soft warm bokeh flakes
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -18,
        radius: 2.4 + Math.random() * 1.6,
        speedY: 32 + Math.random() * 16,
        swayAmp: 18 + Math.random() * 16,
        swaySpeed: 0.72 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.22 + Math.random() * 0.22,
        isGold,
        depth,
      };
    };

    let flakes: Snowflake[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 860 ? 28 : 55;
      if (flakes.length > targetCount) {
        flakes.length = targetCount;
      } else {
        while (flakes.length < targetCount) {
          flakes.push(makeFlake(true));
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const tick = (now: number) => {
      if (paused) return;
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        const drawX = f.x + Math.sin(t * f.swaySpeed + f.phase) * f.swayAmp;

        if (f.y > height + 20) {
          flakes[i] = makeFlake(false);
          continue;
        }

        const r = f.radius;
        const grad = ctx.createRadialGradient(drawX, f.y, 0, drawX, f.y, r * 2.1);
        if (f.isGold) {
          grad.addColorStop(0, `rgba(248, 223, 166, ${(f.opacity * 1.1).toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(232, 195, 122, ${(f.opacity * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(232, 195, 122, 0)');
        } else {
          grad.addColorStop(0, `rgba(246, 240, 228, ${f.opacity.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(246, 240, 228, ${(f.opacity * 0.35).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(246, 240, 228, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(drawX, f.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (!paused) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="snowfall-canvas" aria-hidden="true" />;
}
