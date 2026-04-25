import React, { useEffect, useRef, useState } from 'react';

interface CometTrailProps {
  targetRect: DOMRect | null;
  color: string;
  rotation: number;
  active: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const CometTrail: React.FC<CometTrailProps> = ({ targetRect, color, rotation, active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const requestRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', resize);
    resize();

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (targetRect && active) {
        const targetX = targetRect.left + targetRect.width / 2;
        const targetY = targetRect.top + targetRect.height / 2;

        if (!lastPos.current) {
          lastPos.current = { x: targetX, y: targetY };
        }

        // Smoothly move towards target
        const dx = targetX - lastPos.current.x;
        const dy = targetY - lastPos.current.y;
        lastPos.current.x += dx * 0.2;
        lastPos.current.y += dy * 0.2;

        // Emit particles
        for (let i = 0; i < 5; i++) {
          particles.current.push({
            x: lastPos.current.x,
            y: lastPos.current.y,
            vx: (Math.random() - 0.5) * 2 - (dx * 0.1),
            vy: (Math.random() - 0.5) * 2 - (dy * 0.1),
            life: 1,
            maxLife: 0.5 + Math.random() * 0.5,
            size: 2 + Math.random() * 4,
            color: color
          });
        }

        // Draw Comet Head
        ctx.save();
        ctx.translate(lastPos.current.x, lastPos.current.y);
        ctx.rotate((rotation * Math.PI) / 180);
        
        // Glow effect
        ctx.shadowBlur = 20;
        ctx.shadowColor = color;
        ctx.fillStyle = color;
        
        // Spherical head
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner core
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
      }

      // Update and draw particles
      for (let i = particles.current.length - 1; i >= 0; i--) {
        const p = particles.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.02;

        if (p.life <= 0) {
          particles.current.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10 * p.life;
        ctx.shadowColor = p.color;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(requestRef.current);
    };
  }, [targetRect, color, rotation, active]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-40"
      style={{ filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.2))' }}
    />
  );
};

export default CometTrail;
