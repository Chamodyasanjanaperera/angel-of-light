'use client';

import { useEffect, useRef } from 'react';

interface DustRevealCanvasProps {
  active: boolean;
  variant: 1 | 2;
}

const PHOTO_SETS: Record<1 | 2, { src: string; x: number; y: number; w: number; rot: number }[]> = {
  1: [
    { src: '/assets/photos/chukus-sunlit.jpg', x: 0.16, y: 0.28, w: 0.22, rot: -0.05 },
    { src: '/assets/photos/cosmos-1.jpg', x: 0.83, y: 0.26, w: 0.21, rot: 0.04 },
    { src: '/assets/photos/mirror-garden.jpg', x: 0.18, y: 0.74, w: 0.21, rot: 0.045 },
    { src: '/assets/photos/cosmos-4.jpg', x: 0.82, y: 0.73, w: 0.22, rot: -0.04 },
  ],
  2: [
    { src: '/assets/photos/chukus-portrait.jpg', x: 0.17, y: 0.27, w: 0.22, rot: -0.04 },
    { src: '/assets/photos/awarakale-chukus.jpg', x: 0.83, y: 0.28, w: 0.22, rot: 0.05 },
    { src: '/assets/photos/cosmos-5.jpg', x: 0.17, y: 0.74, w: 0.21, rot: 0.035 },
    { src: '/assets/photos/cosmos-7.jpg', x: 0.83, y: 0.74, w: 0.21, rot: -0.045 },
  ],
};

interface DustTrailPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number; // 1.0 -> 0.0 over ~1.8s so dark dust flows back smoothly!
  seed: number;
}

/**
 * Interactive Dust-Reveal Background for Sections 04 & 05:
 * Warm real photos of Chukus rest beneath a dark midnight dust veil.
 * Moving the cursor organically swirls the dark dust away along an irregular feathered path
 * to reveal her smiling photos underneath; particles smoothly flow back within ~1.8s when idle.
 */
export default function DustRevealCanvas({ active, variant }: DustRevealCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailRef = useRef<DustTrailPoint[]>([]);
  const lastPtrRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 1;
    let height = 1;
    let lastTime = performance.now();
    let tabHidden = document.hidden;

    // Offscreen mask canvas for smooth feathered dust reveal
    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d');

    // Preload current variant's 4 photos
    const specs = PHOTO_SETS[variant];
    const loadedImgs: (HTMLImageElement | null)[] = specs.map(() => null);
    specs.forEach((spec, idx) => {
      const img = new Image();
      img.src = spec.src;
      img.onload = () => {
        loadedImgs[idx] = img;
      };
    });

    // Floating warm dust specks that swirl near the cursor
    const dustSpecks = Array.from({ length: 68 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00008 - Math.random() * 0.00016,
      alpha: 0.14 + Math.random() * 0.28,
    }));

    function resize() {
      if (!canvas) return;
      const parent = canvas.parentElement;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);

      maskCanvas.width = Math.max(1, Math.floor(width * 0.5));
      maskCanvas.height = Math.max(1, Math.floor(height * 0.5));
    }

    resize();
    window.addEventListener('resize', resize);

    function onPointerMove(e: PointerEvent) {
      if (!active || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

      const prev = lastPtrRef.current;
      const vx = prev ? x - prev.x : 0;
      const vy = prev ? y - prev.y : 0;
      const speed = Math.hypot(vx, vy);
      lastPtrRef.current = { x, y };

      // Add organic multi-lobe feathered clear blobs along cursor path
      const count = speed > 18 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const jitterX = (Math.random() - 0.5) * 34;
        const jitterY = (Math.random() - 0.5) * 34;
        trailRef.current.push({
          x: x + jitterX,
          y: y + jitterY,
          vx: vx * 0.08 + (Math.random() - 0.5) * 0.6,
          vy: vy * 0.08 + (Math.random() - 0.5) * 0.6,
          radius: 78 + Math.min(54, speed * 1.1) + Math.random() * 34,
          life: 1.0,
          seed: Math.random() * Math.PI * 2,
        });
      }
      if (trailRef.current.length > 90) {
        trailRef.current.splice(0, trailRef.current.length - 90);
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onVisibility = () => {
      tabHidden = document.hidden;
      if (tabHidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        lastTime = performance.now();
        if (!rafId) rafId = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    function render(now: number) {
      if (tabHidden) return;
      rafId = requestAnimationFrame(render);
      if (!active || !ctx || !maskCtx) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // 1. Draw the 4 hidden warm photos cleanly onto the main canvas
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = variant === 2 ? '#0d0b0a' : '#080a10';
      ctx.fillRect(0, 0, width, height);

      specs.forEach((spec, idx) => {
        const img = loadedImgs[idx];
        if (!img) return;
        const cardW = Math.max(150, Math.min(310, width * spec.w));
        const cardH = cardW * (img.height / Math.max(1, img.width));
        const cx = width * spec.x;
        const cy = height * spec.y;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(spec.rot);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(img, -cardW / 2, -cardH / 2, cardW, cardH);

        // Soft antique gold hairline border around each hidden memory
        ctx.strokeStyle = 'rgba(232, 195, 122, 0.36)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);
        ctx.restore();
      });

      // 2. Build the dark dust veil on the offscreen mask canvas, punching irregular organic holes where the cursor moved
      const mw = maskCanvas.width;
      const mh = maskCanvas.height;
      const sx = mw / Math.max(1, width);
      const sy = mh / Math.max(1, height);

      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.clearRect(0, 0, mw, mh);

      // Rich dark midnight-amber dust veil
      const veilGrad = maskCtx.createRadialGradient(
        mw * 0.5,
        mh * 0.5,
        mw * 0.1,
        mw * 0.5,
        mh * 0.5,
        mw * 0.78
      );
      if (variant === 2) {
        veilGrad.addColorStop(0, 'rgba(13, 10, 9, 0.94)');
        veilGrad.addColorStop(1, 'rgba(6, 6, 9, 0.985)');
      } else {
        veilGrad.addColorStop(0, 'rgba(8, 10, 16, 0.945)');
        veilGrad.addColorStop(1, 'rgba(5, 6, 11, 0.985)');
      }
      maskCtx.fillStyle = veilGrad;
      maskCtx.fillRect(0, 0, mw, mh);

      // Erase irregular feathered dust paths (life decays to 0 in ~1.8s so dust flows back smoothly!)
      maskCtx.globalCompositeOperation = 'destination-out';
      const trail = trailRef.current;
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i];
        p.life -= dt / 1.85;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.life <= 0) {
          trail.splice(i, 1);
          continue;
        }
        const ease = p.life * p.life * (3 - 2 * p.life);
        const r = p.radius * (0.45 + 0.55 * ease) * sx;
        const px = p.x * sx;
        const py = p.y * sy;
        const g = maskCtx.createRadialGradient(px, py, r * 0.08, px, py, r);
        g.addColorStop(0, `rgba(0, 0, 0, ${(ease * 0.96).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(0, 0, 0, ${(ease * 0.52).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        maskCtx.fillStyle = g;
        maskCtx.beginPath();
        maskCtx.arc(px, py, r, 0, Math.PI * 2);
        maskCtx.fill();
      }

      // Composite dark dust veil over the hidden photos
      ctx.drawImage(maskCanvas, 0, 0, width, height);

      // 3. Swirling golden dust motes over the veil
      for (const s of dustSpecks) {
        s.x = (s.x + s.vx + 1) % 1;
        s.y = (s.y + s.vy + 1) % 1;
        ctx.fillStyle = `rgba(232, 195, 122, ${s.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!tabHidden) {
      rafId = requestAnimationFrame(render);
    }

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [active, variant]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
      aria-hidden="true"
    />
  );
}
