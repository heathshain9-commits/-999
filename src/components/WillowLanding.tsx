import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Sparkles } from "lucide-react";

interface WillowLandingProps {
  onEnter: () => void;
}

export const WillowLanding: React.FC<WillowLandingProps> = ({ onEnter }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 1200, height: 800 });
  const [dragProgress, setDragProgress] = useState(0); // 0 to 1 for split/up swipe visual feedback

  // Gesture Touch & Mouse States
  const startY = useRef<number | null>(null);
  const startX = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Resize listener
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Procedural Weeping Willow Canvas Simulation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    // Define Willow tendrils
    const tendrilCount = 45;
    const tendrils: Array<{
      startX: number;
      startY: number;
      length: number;
      segments: number;
      swayOffset: number;
      swaySpeed: number;
      swayAmp: number;
      flexibility: number;
    }> = [];

    for (let i = 0; i < tendrilCount; i++) {
      // Hang willows from the top of the viewport
      // Distribute mostly across the center-left and top-right area
      const parentX = (window.innerWidth * 0.1) + (i / tendrilCount) * (window.innerWidth * 0.8) + (Math.random() - 0.5) * 60;
      const parentY = -20 + Math.random() * 30;
      
      tendrils.push({
        startX: parentX,
        startY: parentY,
        length: window.innerHeight * 0.45 + Math.random() * (window.innerHeight * 0.28),
        segments: 18 + Math.floor(Math.random() * 12),
        swayOffset: i * 0.25 + Math.random() * Math.PI,
        swaySpeed: 0.0006 + Math.random() * 0.0008,
        swayAmp: 0.04 + Math.random() * 0.06,
        flexibility: 0.65 + Math.random() * 0.3,
      });
    }

    // Floating Leaf Particles soughing around the willow
    const leaves: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      angle: number;
      spin: number;
      alpha: number;
      phase: number;
    }> = [];

    for (let l = 0; l < 35; l++) {
      leaves.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: 0.5 + Math.random() * 1.5,
        vy: 0.2 + Math.random() * 0.8,
        size: 3 + Math.random() * 5,
        angle: Math.random() * Math.PI * 2,
        spin: 0.01 + Math.random() * 0.03,
        alpha: 0.2 + Math.random() * 0.5,
        phase: Math.random() * 1000,
      });
    }

    const render = () => {
      const cw = canvas.width;
      const ch = canvas.height;
      const time = Date.now();

      // Clear background to reveal gradient
      ctx.clearRect(0, 0, cw, ch);

      // Subtle atmospheric circular ink wash center
      const washGrad = ctx.createRadialGradient(cw / 2, ch * 0.45, 0, cw / 2, ch * 0.45, cw * 0.5);
      washGrad.addColorStop(0, "rgba(219, 250, 32, 0.08)");
      washGrad.addColorStop(0.5, "rgba(219, 250, 32, 0.02)");
      washGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = washGrad;
      ctx.beginPath();
      ctx.arc(cw / 2, ch * 0.45, cw * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Draw Weeping Willow Tendrils
      ctx.save();
      tendrils.forEach((ten, tIdx) => {
        ctx.beginPath();
        // Dynamic wind equation driven sough sways
        const windBaseSway = Math.sin(time * ten.swaySpeed + ten.swayOffset) * ten.swayAmp;
        const mainWindSway = Math.cos(time * 0.0004 + ten.swayOffset * 0.5) * 0.05; // overarching breeze
        const currentSway = windBaseSway + mainWindSway;

        let curX = ten.startX;
        let curY = ten.startY;

        ctx.moveTo(curX, curY);

        const segmentLength = ten.length / ten.segments;
        const points: Array<{ x: number; y: number }> = [{ x: curX, y: curY }];

        for (let s = 1; s <= ten.segments; s++) {
          const t = s / ten.segments;
          // Calculate cumulative curvature where tips swing the most
          const accumAngle = Math.sin(t * Math.PI * 0.5) * currentSway * ten.flexibility;
          
          curX += Math.sin(accumAngle) * segmentLength;
          curY += Math.cos(accumAngle) * segmentLength;

          points.push({ x: curX, y: curY });
        }

        // Draw refined smooth curves for the willow string
        ctx.strokeStyle = `rgba(180, 195, 175, ${0.15 - tIdx * 0.001 - dragProgress * 0.08})`;
        ctx.lineWidth = 1.05 - (tIdx % 3) * 0.15;
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let s = 1; s < points.length; s++) {
          const xc = (points[s - 1].x + points[s].x) / 2;
          const yc = (points[s - 1].y + points[s].y) / 2;
          ctx.quadraticCurveTo(points[s - 1].x, points[s - 1].y, xc, yc);
        }
        ctx.stroke();

        // Draw leaf nodes along branches
        ctx.fillStyle = `rgba(120, 135, 110, ${0.4 - (tIdx % 3) * 0.08 - dragProgress * 0.22})`; // Translucent Jade Ink-wash green
        for (let s = 3; s < points.length; s += 2) {
          const pt = points[s];
          const leafAngle = Math.atan2(pt.y - points[s - 1].y, pt.x - points[s - 1].x) + Math.PI / 2;
          
          // Left leaf
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(leafAngle - 0.4 + Math.sin(time * 0.001 + s) * 0.12);
          ctx.beginPath();
          // Exquisite elongated ellipse for traditional painting style
          ctx.ellipse(3, 0, 8 + (s % 4), 2.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Right leaf
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(leafAngle + 0.4 - Math.sin(time * 0.001 + s * 1.5) * 0.12);
          ctx.beginPath();
          ctx.ellipse(-3, 0, 8 + (s % 3), 2.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });
      ctx.restore();

      // Render Floating Leaf Particles
      leaves.forEach((l) => {
        l.x += l.vx;
        l.y += l.vy;
        l.angle += l.spin;

        // Reset if drifted boundaries
        if (l.x > cw + 20) l.x = -20;
        if (l.y > ch + 20) l.y = -20;

        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angle + Math.sin(time * 0.001 + l.phase) * 0.1);
        
        const isGlowing = l.phase % 3 === 0;
        ctx.fillStyle = isGlowing 
          ? `rgba(219, 250, 32, ${(l.alpha * 0.8) - dragProgress * 0.15})`
          : `rgba(160, 175, 150, ${l.alpha - dragProgress * 0.15})`;
          
        if (isGlowing) {
          ctx.shadowColor = "rgba(219, 250, 32, 0.4)";
          ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        ctx.ellipse(0, 0, l.size, l.size * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Simple calligraphy circle for aesthetic framing
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cw / 2, ch * 0.45, Math.min(cw * 0.25, ch * 0.35), 0, Math.PI * 2);
      ctx.stroke();

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [dimensions, dragProgress]);

  // Touch and Mouse Gesture events to trigger enter
  const handleStart = (clientX: number, clientY: number) => {
    startY.current = clientY;
    startX.current = clientX;
    setIsDragging(true);
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!isDragging || startY.current === null || startX.current === null) return;
    const deltaY = clientY - startY.current;
    const deltaX = clientX - startX.current;

    // We can support Swipe Up (negative deltaY) or Swipe Out/Split (deltaX)
    const progress = Math.min(1, Math.max(0, -deltaY / 30)) + Math.min(1, Math.max(0, Math.abs(deltaX) / 30));
    setDragProgress(progress);

    if (deltaY < -30 || Math.abs(deltaX) > 40) {
      // Trigger Entry Transition!
      setIsDragging(false);
      onEnter();
    }
  };

  const handleEnd = () => {
    setIsDragging(false);
    startY.current = null;
    startX.current = null;
    // Animate drag progress back to 0 if not triggered
    let count = dragProgress;
    const shrink = () => {
      if (count > 0.01) {
        count *= 0.8;
        setDragProgress(count);
        requestAnimationFrame(shrink);
      } else {
        setDragProgress(0);
      }
    };
    shrink();
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.deltaY > 10) {
      onEnter();
    } else if (e.deltaY < -10) {
      onEnter();
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={(e) => handleStart(e.clientX, e.clientY)}
      onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
      onTouchStart={(e) => handleStart(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchMove={(e) => handleMove(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchEnd={handleEnd}
      onWheel={handleWheel}
      className="fixed inset-0 w-screen h-screen z-50 overflow-hidden cursor-grab active:cursor-grabbing flex flex-col justify-between p-8 select-none touch-none bg-gradient-to-br from-[#1c300f] via-[#3d5423] to-[#0a1105]"
    >
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* Top Chinese Calligraphy Inscription Label */}
      <div className="relative text-center mt-12 space-y-2 pointer-events-none">
        <div className="flex justify-center items-center gap-2">
          <span className="h-[1px] w-12 bg-white/20"></span>
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#dbfa20] font-bold opacity-80">
            Songs of Kunlun Scroll
          </span>
          <span className="h-[1px] w-12 bg-white/20"></span>
        </div>
      </div>

      {/* Centerpiece Calligraphed Titles with magnificent negative space */}
      <div className="relative text-center my-auto flex flex-col items-center justify-center space-y-6 pointer-events-none">
        {/* Absolute Stamp */}
        <div 
          className="text-[#dbfa20]/5 font-serif font-black select-none pointer-events-none leading-none absolute translate-y-[-20%] scale-150"
          style={{ 
            fontSize: "12vw",
            fontFamily: "'KaiTi', 'Noto Serif SC', 'ZCOOL XiaoWei', serif",
            writingMode: "vertical-rl"
          }}
        >
          太和
        </div>

        <div className="space-y-4 relative">
          <h1 
            className="text-4xl md:text-6xl font-black text-[#dbfa20] tracking-[0.5rem] md:tracking-[1rem] pl-[0.5rem] md:pl-[1rem] select-none text-shadow-sm"
            style={{ fontFamily: "'KaiTi', 'Noto Serif SC', 'ZCOOL XiaoWei', serif", textShadow: "0 0 40px rgba(219,250,32,0.2)" }}
          >
            昆仑谣之五音疗愈
          </h1>
          <p className="text-[#dbfa20]/70 text-xs tracking-[0.4em] font-serif pl-[0.4em] font-black uppercase">
            一弦清商泛云川 · 书写山水长卷
          </p>
        </div>

        <div className="w-16 h-[1px] bg-[#dbfa20]/20 my-4" />

        {/* Traditional Stamp and Description under title */}
        <div className="max-w-md mx-auto text-center px-6">
          <p 
            className="text-stone-300/80 leading-relaxed text-xs md:text-sm font-serif pointer-events-none text-center"
            style={{ writingMode: "horizontal-tb", letterSpacing: "0.15em" }}
          >
            “昆仑万迭迎青汉，一弦清商泛云川。”
            <br />
            翻阅浩荡玄音，拨开层层柳蔓，入此太和之仙境。
          </p>
        </div>
      </div>

      {/* Lower Entry Command Micro Interaction */}
      <div className="relative text-center mb-12 flex flex-col items-center space-y-4">
        <motion.div
          animate={{
            y: [0, -6, 0],
          }}
          transition={{
            duration: 2.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="flex flex-col items-center gap-3 cursor-pointer"
          onClick={onEnter}
        >
          <div className="relative overflow-hidden bg-white/5 backdrop-blur-xl border border-white/20 px-6 py-2.5 rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.2)] flex items-center gap-3 select-none active:scale-95 transition-all outline outline-1 outline-white/10 hover:bg-white/10 group">
            <Sparkles className="w-3.5 h-3.5 text-[#dbfa20] group-hover:rotate-12 transition-transform duration-300" />
            <span className="text-[#dbfa20] font-serif font-black text-xs tracking-widest pl-1">
              轻抚入卷
            </span>
          </div>

          <span className="text-[10px] text-[#dbfa20]/60 font-serif tracking-widest pointer-events-none mt-1 group-hover:text-[#dbfa20]/90 transition-colors">
            {dragProgress > 0.1 ? `「 拨开柳枝 ${Math.floor(dragProgress * 100)}% 」` : "「 向上滑动 或 向两侧抚动 进卷 」"}
          </span>
        </motion.div>

        {/* Micro brand seal in margin */}
        <div className="text-[8px] font-mono tracking-widest text-[#dbfa20]/30 font-bold uppercase select-none mt-4">
           Listening Wave Studios &copy; 2026 · AI Studio Generation
        </div>
      </div>
    </div>
  );
};
