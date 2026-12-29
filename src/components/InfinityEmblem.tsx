import { useEffect, useRef } from 'react';

export function InfinityMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bkInfGrad" x1="0" y1="12" x2="48" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="50%" stopColor="#E9D5FF" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <path
        d="M12.5 19C7.8 19 4 15.86 4 12C4 8.14 7.8 5 12.5 5C18.2 5 21.8 10.6 24 12C26.2 13.4 29.8 19 35.5 19C40.2 19 44 15.86 44 12C44 8.14 40.2 5 35.5 5C29.8 5 26.2 10.6 24 12C21.8 13.4 18.2 19 12.5 19Z"
        stroke="url(#bkInfGrad)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Interactive 3D projected lemniscate ribbon rendered on HTML5 canvas.
 * Lightweight, zero external WebGL bundle, respects prefers-reduced-motion.
 */
export function InfinityRibbonCanvas({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.55;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.35;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const particles = Array.from({ length: 48 }, (_, i) => ({
      t: (i / 48) * Math.PI * 2,
      speed: 0.002 + (i % 5) * 0.0005,
      radius: 1.1 + (i % 3) * 0.7,
      offset: ((i * 19) % 100) / 100 - 0.5,
    }));

    let time = 0;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      pointerX += (targetX - pointerX) * 0.05;
      pointerY += (targetY - pointerY) * 0.05;

      if (!prefersReduced) {
        time += 0.011;
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      const scale = Math.min(w * 0.33, h * 0.48, 280);
      const rotY = Math.sin(time * 0.5) * 0.25 + pointerX;
      const rotX = 0.2 + Math.cos(time * 0.35) * 0.14 + pointerY;

      const project = (x: number, y: number, z: number) => {
        // Rotate Y
        const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
        const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
        // Rotate X
        const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
        const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
        const fov = 4.2;
        const p = fov / (fov + z2);
        return {
          sx: cx + x1 * scale * p,
          sy: cy + y2 * scale * p,
          depth: z2,
          p,
        };
      };

      const steps = 160;
      const pts: Array<{ sx: number; sy: number; depth: number; p: number; t: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const denom = 1 + Math.sin(t) * Math.sin(t);
        const x = (Math.cos(t) / denom) * 1.15;
        const y = ((Math.sin(t) * Math.cos(t)) / denom) * 0.92;
        const z = Math.sin(t) * 0.42;
        pts.push({ ...project(x, y, z), t });
      }

      // Draw luminous multi-pass ribbon segments
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const depthNorm = Math.max(0, Math.min(1, 0.55 - a.depth * 0.8));
        const pulse = 0.5 + 0.5 * Math.sin(a.t * 2 - time * 2.4);
        const alpha = 0.14 + depthNorm * 0.42 + pulse * 0.16;

        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = `rgba(167, 139, 250, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (1.8 + depthNorm * 3.8) * a.p;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = `rgba(245, 243, 255, ${(alpha * 0.45).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, 1.1 * a.p);
        ctx.stroke();
      }

      // Draw orbiting ambient photons along the 3D lemniscate
      for (const pt of particles) {
        if (!prefersReduced) {
          pt.t += pt.speed;
        }
        const denom = 1 + Math.sin(pt.t) * Math.sin(pt.t);
        const x = (Math.cos(pt.t) / denom) * (1.15 + pt.offset * 0.12);
        const y = ((Math.sin(pt.t) * Math.cos(pt.t)) / denom) * (0.92 + pt.offset * 0.12);
        const z = Math.sin(pt.t) * 0.42 + pt.offset * 0.18;
        const proj = project(x, y, z);
        const alpha = Math.max(0.15, Math.min(0.85, 0.55 - proj.depth * 0.6));

        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, pt.radius * proj.p, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(216, 180, 254, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  );
}
