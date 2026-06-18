import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  rotation: number;
  rotSpeed: number;
}

export const TransitionCharacter: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  const [offsetRatio, setOffsetRatio] = useState(0); // -1 to 1
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const charRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      const cx = window.innerWidth / 2;
      setOffsetRatio((e.clientX - cx) / cx);
    };
    window.addEventListener('mousemove', handleMove);
    return () => window.removeEventListener('mousemove', handleMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let rafId: number;
    const resize = () => {
       if (canvas.parentElement) {
         canvas.width = canvas.parentElement.clientWidth;
         canvas.height = canvas.parentElement.clientHeight;
       } else {
         canvas.width = canvas.clientWidth || window.innerWidth;
         canvas.height = canvas.clientHeight || window.innerHeight;
       }
    }
    window.addEventListener('resize', resize);
    resize();
    
    const particles: Particle[] = [];
    
    const loop = () => {
       ctx.clearRect(0, 0, canvas.width, canvas.height);
       
       if (charRef.current) {
          const rect = charRef.current.getBoundingClientRect();
          const parentRect = canvas.parentElement?.getBoundingClientRect() || { left: 0, top: 0 };
          // Find feet position explicitly avoiding weird shifts relative to the containerized canvas
          const feetX = (rect.left + rect.width / 2) - parentRect.left;
          const feetY = (rect.bottom - 40) - parentRect.top; 
          
          if (Math.random() < 0.35) {
             particles.push({
               x: feetX + (Math.random() - 0.5) * 60,
               y: feetY + (Math.random() - 0.5) * 20,
               vx: (Math.random() - 0.5) * 0.4,
               vy: (Math.random() - 0.5) * 0.2 - 0.3, // naturally rising ink fog
               life: 1.0,
               size: 30 + Math.random() * 40,
               rotation: Math.random() * Math.PI * 2,
               rotSpeed: (Math.random() - 0.5) * 0.02
             });
          }
       }
       
       for (let i = particles.length - 1; i >= 0; i--) {
         const p = particles[i];
         p.life -= 0.01; // fade out life
         p.x += p.vx;
         p.y += p.vy;
         p.rotation += p.rotSpeed;
         p.size += 0.3; // expand slightly
         
         if (p.life <= 0) {
           particles.splice(i, 1);
         } else {
           ctx.save();
           ctx.translate(p.x, p.y);
           ctx.rotate(p.rotation);
           
           const alpha = Math.min(1.0, p.life) * 0.12; // very faint ink
           const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
           grad.addColorStop(0, `rgba(18, 18, 18, ${alpha})`);
           grad.addColorStop(0.5, `rgba(18, 18, 18, ${alpha * 0.5})`);
           grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
           
           ctx.fillStyle = grad;
           ctx.beginPath();
           ctx.arc(0, 0, p.size, 0, Math.PI * 2);
           ctx.fill();
           ctx.restore();
         }
       }
       
       rafId = requestAnimationFrame(loop);
    };
    loop();
    
    return () => {
       window.removeEventListener('resize', resize);
       cancelAnimationFrame(rafId);
    };
  }, []);

  // Determine if looking back (left) or forward (right)
  // By default, character looks right.
  const isLookingBack = offsetRatio < -0.1;
  const scaleX = isLookingBack ? -1 : 1;
  // Lean slightly towards the mouse
  const rotateAngle = offsetRatio * 15; // ±15 degrees max lean

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none mix-blend-multiply z-[49]" />
      <motion.div 
        ref={charRef}
        initial={{ opacity: 0, x: -60, scale: 0.85 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 60, scale: 0.95 }}
        transition={{ duration: 1.5, ease: [0.25, 0.1, 0.25, 1] }}
        onAnimationComplete={() => {
           if (onComplete) onComplete();
        }}
        className="absolute z-50 inset-0 m-auto w-max h-max pointer-events-none flex flex-col items-center justify-center mix-blend-multiply"
      >
       <div className="text-stone-900 font-serif flex flex-col items-center gap-6">
          <motion.div
            animate={{ 
              scaleX: scaleX, 
              rotate: rotateAngle,
              x: offsetRatio * 20
            }}
            transition={{ type: "spring", stiffness: 150, damping: 20 }}
          >
             {/* Ancient Scholar Silhouette SVG */}
             <svg width="240" height="280" viewBox="0 0 400 400" className="opacity-95 drop-shadow-2xl">
               <defs>
                 <radialGradient id="lantern-glow" cx="50%" cy="50%" r="50%">
                   <stop offset="0%" stopColor="#dbfa20" stopOpacity="0.8" />
                   <stop offset="50%" stopColor="#dbfa20" stopOpacity="0.3" />
                   <stop offset="100%" stopColor="#dbfa20" stopOpacity="0" />
                 </radialGradient>
               </defs>

               <g className="animate-[pulse_3s_ease-in-out_infinite]">
                 {/* Glowing effect behind lantern */}
                 <circle cx="335" cy="215" r="55" fill="url(#lantern-glow)" className="animate-[pulse_2s_ease-in-out_infinite] opacity-80" />
                 <circle cx="335" cy="215" r="35" fill="url(#lantern-glow)" className="animate-[pulse_1.2s_ease-in-out_infinite] opacity-90" />

                 {/* Back Arm/Sleeve & Back Leg */}
                 <g fill="#292d32" stroke="#dbfa20" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
                   {/* Back sleeve */}
                   <path d="M 175 130 C 150 170, 110 240, 100 270 L 135 280 C 150 230, 165 180, 175 130 Z" />
                   {/* Back leg */}
                   <path d="M 150 320 L 110 375 L 85 365 L 115 340 L 135 320 Z" />
                 </g>

                 {/* Main Body */}
                 <g fill="#292d32" stroke="#dbfa20" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
                   {/* Front leg */}
                   <path d="M 210 320 L 220 380 L 260 385 L 265 370 L 235 350 L 230 320 Z" />
                   {/* Main Robe */}
                   <path d="M 190 90 
                            L 210 90
                            C 220 110, 225 150, 220 200
                            C 215 250, 225 290, 235 325 
                            L 125 325 
                            C 110 300, 110 270, 125 240 
                            C 140 200, 150 140, 190 90 
                            Z" />
                   {/* Collar/Neck fold */}
                   <path d="M 190 90 L 210 115" fill="none" strokeWidth="1.5" />
                   <path d="M 210 90 L 205 115 L 220 140" fill="none" strokeWidth="1.5" />
                   {/* Body Fold lines */}
                   <path d="M 155 170 C 145 220, 140 280, 145 325" fill="none" strokeWidth="1.5" />
                   <path d="M 175 150 C 175 200, 180 260, 190 325" fill="none" strokeWidth="1.5" />
                   <path d="M 140 240 C 130 280, 125 300, 130 325" fill="none" strokeWidth="1.5" />
                 </g>

                 {/* Head */}
                 <g fill="#292d32" stroke="#dbfa20" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" transform="translate(-48.5, -22.5) scale(1.25)">
                   {/* Face profile */}
                   <path d="M 190 90 
                            L 200 90 
                            L 206 85 
                            L 203 82 
                            L 208 79 
                            L 204 75 
                            L 212 68 
                            L 206 58 
                            C 206 48, 196 44, 188 47
                            C 180 50, 176 60, 178 70
                            C 180 80, 184 87, 190 90 Z" />
                   {/* Hair bun */}
                   <path d="M 186 48 C 180 34, 198 33, 202 46 Z" />
                   {/* Hair stick */}
                   <line x1="172" y1="41" x2="212" y2="46" strokeWidth="2" />
                 </g>

                 {/* Front Arm & Sleeve */}
                 <g fill="#292d32" stroke="#dbfa20" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
                   {/* Hand */}
                   <path d="M 270 145 C 285 145, 290 148, 290 152 C 290 156, 280 155, 270 155 Z" />
                   {/* Flowing Sleeve */}
                   <path d="M 195 110
                            C 220 120, 250 135, 275 145
                            L 260 155
                            C 240 190, 210 250, 195 285
                            L 150 230
                            C 165 175, 180 130, 195 110 Z" />
                   {/* Sleeve fold lines */}
                   <path d="M 225 135 C 220 170, 200 230, 180 265" fill="none" strokeWidth="1.5" />
                   <path d="M 250 145 C 240 180, 220 240, 195 280" fill="none" strokeWidth="1.5" />
                 </g>

                 {/* Lantern Stick */}
                 <line x1="280" y1="150" x2="340" y2="140" stroke="#dbfa20" strokeWidth="4" strokeLinecap="round" />
                 
                 {/* Lantern String */}
                 <line x1="335" y1="141" x2="335" y2="180" stroke="#dbfa20" strokeWidth="2" />

                 {/* Lantern Body */}
                 <g>
                   {/* Cap top */}
                   <path d="M 315 178 L 355 178 L 350 185 L 320 185 Z" fill="#292d32" stroke="#dbfa20" strokeWidth="2" strokeLinejoin="round" />
                   {/* Lantern Paper */}
                   <rect x="317" y="185" width="36" height="55" rx="5" fill="#dbfa20" stroke="#dbfa20" strokeWidth="2" className="animate-[pulse_1s_ease-in-out_infinite]" />
                   {/* Ribs */}
                   <line x1="326" y1="185" x2="326" y2="240" stroke="#292d32" strokeWidth="1.5" />
                   <line x1="335" y1="185" x2="335" y2="240" stroke="#292d32" strokeWidth="1.5" />
                   <line x1="344" y1="185" x2="344" y2="240" stroke="#292d32" strokeWidth="1.5" />
                   {/* Cap bottom */}
                   <path d="M 320 240 L 350 240 L 355 247 L 315 247 Z" fill="#292d32" stroke="#dbfa20" strokeWidth="2" strokeLinejoin="round" />
                   {/* Tassel */}
                   <line x1="335" y1="247" x2="335" y2="265" stroke="#dbfa20" strokeWidth="2" />
                 </g>
               </g>
             </svg>
          </motion.div>
          <div 
            className="text-lg tracking-[0.8em] font-black text-stone-900 opacity-80"
            style={{ fontFamily: "'KaiTi', 'Noto Serif SC', 'ZCOOL XiaoWei', serif", textIndent: "0.8em" }}
          >
            {isLookingBack ? "回眸顾盼" : "步入新章"}
          </div>
       </div>
    </motion.div>
    </>
  );
};
