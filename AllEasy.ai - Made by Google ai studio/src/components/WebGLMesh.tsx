import React, { useEffect, useRef } from 'react';

export default function WebGLMesh() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Mouse positioning for subtle interactive ripples
    const mouse = { x: width / 2, y: height / 2, tx: width / 2, ty: height / 2 };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('resize', handleResize);

    // Grid of wave fields for ferrofluidic/magnetic flow feeling
    interface NodePoint {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      vx: number;
      vy: number;
      angle: number;
    }

    const points: NodePoint[] = [];
    const spacing = 55;
    const cols = Math.ceil(width / spacing) + 2;
    const rows = Math.ceil(height / spacing) + 2;

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = i * spacing - spacing;
        const y = j * spacing - spacing;
        points.push({
          x,
          y,
          baseX: x,
          baseY: y,
          vx: 0,
          vy: 0,
          angle: Math.random() * Math.PI * 2,
        });
      }
    }

    let time = 0;

    const render = () => {
      time += 0.002;

      // Ease mouse
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, width, height);

      // Render custom background glowing circles for premium mesh gradient
      const glow1X = width / 2 + Math.sin(time * 2) * (width * 0.2);
      const glow1Y = height / 2 + Math.cos(time * 1.5) * (height * 0.2);
      const glowGradient1 = ctx.createRadialGradient(glow1X, glow1Y, 0, glow1X, glow1Y, width * 0.45);
      glowGradient1.addColorStop(0, 'rgba(99, 102, 241, 0.07)'); // Indigo-500
      glowGradient1.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = glowGradient1;
      ctx.fillRect(0, 0, width, height);

      const glow2X = width / 3 + Math.cos(time * 1.2) * (width * 0.25);
      const glow2Y = height / 1.5 + Math.sin(time * 1.8) * (height * 0.2);
      const glowGradient2 = ctx.createRadialGradient(glow2X, glow2Y, 0, glow2X, glow2Y, width * 0.4);
      glowGradient2.addColorStop(0, 'rgba(139, 92, 246, 0.055)'); // Purple-500
      glowGradient2.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = glowGradient2;
      ctx.fillRect(0, 0, width, height);

      // Render slow moving field lines
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.04)';
      ctx.lineWidth = 1;

      // For every active point, modify its coordinate relative to the mouse and sine fields
      points.forEach((p) => {
        const dx = mouse.x - p.baseX;
        const dy = mouse.y - p.baseY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Sine wave offsets
        const waveX = Math.sin(p.baseY * 0.003 + time * 10) * 12;
        const waveY = Math.cos(p.baseX * 0.003 + time * 12) * 12;

        // Push away from mouse slightly
        let forceX = 0;
        let forceY = 0;
        if (dist < 320) {
          const force = (320 - dist) * 0.12;
          forceX = (dx / dist) * -force;
          forceY = (dy / dist) * -force;
        }

        p.x += (p.baseX + waveX + forceX - p.x) * 0.05;
        p.y += (p.baseY + waveY + forceY - p.y) * 0.05;
      });

      // Draw beautiful dynamic mesh connecting lines
      ctx.beginPath();
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const idx = i * rows + j;
          const p = points[idx];
          if (!p) continue;

          // Connect to right neighbor
          if (i < cols - 1) {
            const nextIdx = (i + 1) * rows + j;
            const np = points[nextIdx];
            if (np) {
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(np.x, np.y);
            }
          }

          // Connect to bottom neighbor
          if (j < rows - 1) {
            const nextIdx = i * rows + (j + 1);
            const np = points[nextIdx];
            if (np) {
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(np.x, np.y);
            }
          }
        }
      }
      ctx.stroke();

      // Highlight subtle node dots with mouse proximity
      points.forEach((p, index) => {
        if (index % 4 !== 0) return; // Reduce rendering load
        const dx = mouse.x - p.x;
        const dy = mouse.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 180) {
          const alpha = (180 - dist) / 180 * 0.18;
          ctx.fillStyle = `rgba(139, 92, 246, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 block pointer-events-none z-0" />;
}
