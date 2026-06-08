import React, { useEffect, useRef, useState } from "react";
import { PoemData } from "../types";
import { CHAPTER_PRESETS, hexToRgbString } from "../constants";

// ==========================================
// (PatternGenerator removed for dual-particle swarm system)

interface InkCanvasProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  theme: PoemData;
  visualIntensity: number; // 0.5 to 2.0
  activeNoteTrigger: number; // For interactive pluck effects
  currentMovement: number; // 1, 2, 3, 4, 5
  movementWord?: string; // e.g. "入 山"
  handPos?: {x: number, y: number} | null;
  onPlayPentatonicNote?: (noteIndex: number, x: number, y: number) => void;
}

// Ancient Chinese Gongche (工尺谱) notation symbols for aesthetic score markers
const GONGCHE_SYMBOLS = ["合", "四", "一", "上", "尺", "工", "凡", "六", "五", "乙"];

export const InkCanvas: React.FC<InkCanvasProps> = ({
  analyser,
  isPlaying,
  theme,
  visualIntensity,
  activeNoteTrigger,
  currentMovement,
  movementWord,
  handPos,
  onPlayPentatonicNote
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 320 });
  const handPosRef = useRef<{x: number, y: number} | null>(null);

  useEffect(() => {
    handPosRef.current = handPos || null;
  }, [handPos]);

  // Handle Resize using a ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({
          width: Math.max(width, 300),
          height: Math.max(height, 240),
        });
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  // Internal state variables for canvas animations to run at 60fps bypass re-renders
  const animState = useRef({
    phase: 0,
    bassPulse: 0,
    midPulse: 0,
    treblePulse: 0,
    rotationAngle: 0,
    patternTimer: 0,
    lastTargetPos: null as { x: number, y: number } | null,
    lastPentatonicCol: -1,
    lastNoteTime: 0,
    floatingPentatonics: [] as Array<{
      text: string;
      x: number;
      y: number;
      life: number;
      color: string;
      size: number;
      rotation: number;
      rotationSpeed: number;
      vx: number;
      vy: number;
      offsetX: number;
      time: number;
    }>,
    patternParticles: [] as Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: string;
      size: number;
      type: 'ink' | 'gold';
      alpha: number;
      mass: number;
    }>,
    birdTooltip: {
      active: false,
      timer: 0,
      opacity: 0,
      x: 0,
      y: 0,
      hasShown: false
    },
    // Active note markers drifting along the central threads
    notes: [] as Array<{
      x: number;
      laneIndex: number;
      size: number;
      symbol: string;
      speed: number;
    }>,
    // Splatter bleeds from interactive guzheng plucks
    splatters: [] as Array<{
      x: number;
      y: number;
      radius: number;
      alpha: number;
      life: number;
      dx: number;
      dy: number;
    }>,
    // Tension lines vibrational history
    pluckVibrations: [] as Array<{
      id: number;
      freq: number;
      amplitude: number;
      decay: number;
    }>,
    // Fireflies / Golden ambient particles
    particles: [] as Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      alpha: number;
      color: string;
      life: number;
    }>,
    // Flying birds silhouettes responding to treble frequencies
    birds: [] as Array<{
      id: number;
      x: number;
      y: number;
      baseY: number;
      speed: number;
      scale: number;
      flapPhase: number;
      flapSpeed: number;
      life: number;
      pathOffset: number;
    }>,
    // Disassembling calligraphy radicals (Vocal)
    calligraphy: [] as Array<{
      id: number;
      char: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      scale: number;
      life: number;
      alphaFactor: number;
    }>,
    // Interactive mouse/touch calligraphy ink trails
    inkTrail: [] as Array<{
      x: number;
      y: number;
      r: number;
      alpha: number;
      life: number; // 1 to 0
      type: "smoke" | "brush";
      color: string;
      vx: number;
      vy: number;
    }>,
    isPointerDown: false,
    lastPointerPos: null as { x: number; y: number } | null,
  });

  // Helper to slice and interpolate fluid ink trail points for 100% calligraphic continuity
  const addTrailPoints = (lastX: number, lastY: number, curX: number, curY: number, isBrush: boolean) => {
    const state = animState.current;
    const dx = curX - lastX;
    const dy = curY - lastY;
    const dist = Math.hypot(dx, dy);
    
    // Smooth stepping
    const step = isBrush ? 3 : 8;
    const steps = Math.max(1, Math.floor(dist / step));
    
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 1 : i / steps;
      const rx = lastX + dx * t;
      const ry = lastY + dy * t;
      
      const type = isBrush ? "brush" : "smoke";
      
      const themeColorHex = CHAPTER_PRESETS[currentMovement]?.color || '#121212';
      const color = hexToRgbString(themeColorHex);

      state.inkTrail.push({
        x: rx,
        y: ry,
        r: isBrush ? (5 + Math.random() * 3.5) : (2.5 + Math.random() * 2),
        alpha: isBrush ? 0.88 : 0.32,
        life: 1.0,
        type,
        color,
        vx: isBrush ? (Math.random() - 0.5) * 0.15 : (Math.random() - 0.5) * 0.1,
        vy: isBrush ? (Math.random() - 0.5) * 0.15 : -0.2 - Math.random() * 0.3, // smoke drifts upward
      });
    }

    // Performance safety cap
    if (state.inkTrail.length > 350) {
      state.inkTrail.splice(0, state.inkTrail.length - 350);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Mapping ratios to canvas coords
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mappedX = x * scaleX;
    const mappedY = y * scaleY;

    const state = animState.current;
    state.isPointerDown = true;
    state.lastPointerPos = { x, y };

    // Spawn localized traditional splatter bleed
    state.splatters.push({
      x: mappedX,
      y: mappedY,
      radius: 7 + Math.random() * 7,
      alpha: 0.85,
      life: 1.0,
      dx: (Math.random() - 0.5) * 0.16,
      dy: (Math.random() - 0.5) * 0.12,
    });
    
    // Localized string vibration
    state.pluckVibrations.push({
      id: Date.now() + Math.random(),
      freq: 0.15 + Math.random() * 0.1,
      amplitude: 12 * visualIntensity,
      decay: 0.92,
    });

    // Ink sparks
    const preset = CHAPTER_PRESETS[currentMovement] || CHAPTER_PRESETS[1];
    const themeColorHex = preset.color;
    const colorStr = hexToRgbString(themeColorHex);
    
    for (let p = 0; p < 6; p++) {
      state.particles.push({
        x: mappedX,
        y: mappedY,
        vx: preset.flow === 'fast' ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 2,
        vy: preset.flow === 'fast' ? (Math.random() - 0.5) * 4 - 2 : (Math.random() - 0.5) * 2 - 1,
        size: preset.shape === 'heavy' ? 3 + Math.random() * 2 : 1.2 + Math.random() * 2,
        alpha: 0.9,
        color: `rgba(${colorStr}, 0.85)`,
        life: 0.8,
      });
    }

    addTrailPoints(mappedX, mappedY, mappedX, mappedY, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const state = animState.current;
    const isBrush = state.isPointerDown;

    if (state.lastPointerPos) {
      const lastMappedX = state.lastPointerPos.x * scaleX;
      const lastMappedY = state.lastPointerPos.y * scaleY;
      addTrailPoints(lastMappedX, lastMappedY, x, y, isBrush);
    } else {
      addTrailPoints(x, y, x, y, isBrush);
    }

    state.lastPointerPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerUpOrLeave = () => {
    animState.current.isPointerDown = false;
    animState.current.lastPointerPos = null;
  };

  // Generate drifting notes scrolling from right to left (like ancient music manuscripts)
  useEffect(() => {
    const state = animState.current;
    state.notes = [];
    for (let i = 0; i < 12; i++) {
      state.notes.push({
        x: 200 + Math.random() * 800,
        laneIndex: i % 5,
        size: 5 + Math.random() * 6,
        symbol: GONGCHE_SYMBOLS[Math.floor(Math.random() * GONGCHE_SYMBOLS.length)],
        speed: 0.5 + Math.random() * 0.9,
      });
    }
  }, [theme]);

  // Capture active string plucking triggers
  useEffect(() => {
    if (activeNoteTrigger > 0) {
      const state = animState.current;
      const rx = dimensions.width * (0.2 + Math.random() * 0.6);
      const ry = dimensions.height * (0.45 + Math.random() * 0.15);

      // Add a dynamic physical ink bleed spot (焦墨晕染)
      state.splatters.push({
        x: rx,
        y: ry,
        radius: 6 + Math.random() * 12,
        alpha: 0.9,
        life: 1.0,
        dx: (Math.random() - 0.5) * 0.25,
        dy: (Math.random() - 0.5) * 0.15,
      });

      // Spawn bright gold sparks on pluck!
      for (let p = 0; p < 12; p++) {
        state.particles.push({
          x: rx,
          y: ry,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4 - 1.5,
          size: 1.5 + Math.random() * 3,
          alpha: 1.0,
          color: Math.random() > 0.4 ? "rgba(219, 250, 32, 0.95)" : "rgba(185, 45, 40, 0.9)", // Lime or Red
          life: 1.0,
        });
      }

      // Maintain a healthy cap on interactive splatters
      if (state.splatters.length > 25) {
        state.splatters.shift();
      }

      // Trigger a localized string pluck wave
      state.pluckVibrations.push({
        id: Date.now() + Math.random(),
        freq: 0.12 + Math.random() * 0.15,
        amplitude: 28 * visualIntensity,
        decay: 0.91,
      });
    }
  }, [activeNoteTrigger, dimensions, visualIntensity]);

  // High-performance canvas compilation and animation render loop (60 FPS)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const bufferLength = analyser ? analyser.frequencyBinCount : 128;
    const freqData = new Uint8Array(bufferLength);
    const waveData = new Uint8Array(bufferLength);

    // Generate a static noise pattern canvas for ink grain/stippling shading
    const noiseCanvas = document.createElement("canvas");
    noiseCanvas.width = 120;
    noiseCanvas.height = 120;
    const nCtx = noiseCanvas.getContext("2d");
    let noisePattern: CanvasPattern | null = null;
    if (nCtx) {
      for (let y = 0; y < noiseCanvas.height; y++) {
        for (let x = 0; x < noiseCanvas.width; x++) {
          if (Math.random() > 0.55) {
            nCtx.fillStyle = `rgba(18, 18, 18, ${Math.random() * 0.3})`;
            nCtx.fillRect(x, y, 1, 1);
          }
        }
      }
      noisePattern = ctx.createPattern(noiseCanvas, "repeat");
    }

    const render = () => {
      const cw = dimensions.width;
      const ch = dimensions.height;

      // Extract real-time frequency data from Web Audio
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(waveData);
      } else {
        // Fallback procedural wave when paused (simulated tranquil ambient rhythm)
        const t = Date.now() / 1000;
        for (let i = 0; i < bufferLength; i++) {
          const pulse = Math.sin(t * 1.5) * 0.5 + 0.5;
          freqData[i] = Math.max(0, (25 + Math.sin(t * 1.8 + i * 0.1) * 15 + pulse * 40) * visualIntensity);
          waveData[i] = 128 + Math.sin(t * 2.5 + i * 0.08) * (15 + pulse * 25) * visualIntensity;
        }
      }

      const state = animState.current;
      
      // Initialize Chapter 5 Swarm Particles (Ink & Gold)
      if (state.patternParticles.length === 0) {
        const particles: Array<{
          x: number; y: number; vx: number; vy: number;
          color: string; size: number;
          type: 'ink' | 'gold'; alpha: number; mass: number;
        }> = [];
        const count = 500; // Balanced density for dual layers
        for (let i = 0; i < count; i++) {
          const isGold = Math.random() < 0.2; // 20% Gold Foil
          const type = isGold ? 'gold' : 'ink';
          
          let color, size, alpha, mass;
          if (isGold) {
             color = "#D4AF37"; // Classical Gold
             size = Math.random() * 1.5 + 0.5; // Smaller, sharp
             alpha = 0.8 + Math.random() * 0.2; // Higher opacity
             mass = 0.8 + Math.random() * 0.4; // Lighter/Heavier mix? Gold might be heavier or more easily displaced
          } else {
             color = "#0a0a0a"; // Pure dark/grey ink
             size = Math.random() * 6 + 2; // Larger, soft
             alpha = 0.1 + Math.random() * 0.25; // Highly translucent
             mass = 1.0 + Math.random() * 0.5;
          }

          particles.push({
            x: cw * 0.5 + (Math.random() - 0.5) * cw * 0.8,
            y: ch * 0.5 + (Math.random() - 0.5) * ch * 0.8,
            vx: (Math.random() - 0.5) * 1,
            vy: (Math.random() - 0.5) * 1,
            color, size, type, alpha, mass
          });
        }
        state.patternParticles = particles;
      }

      // Classify dynamic frequencies (bass, mid, treble) to drive visual structures
      let bassSum = 0;
      let midSum = 0;
      let trebleSum = 0;
      const binStep = Math.floor(bufferLength / 3);

      for (let i = 0; i < binStep; i++) bassSum += freqData[i];
      for (let i = binStep; i < binStep * 2; i++) midSum += freqData[i];
      for (let i = binStep * 2; i < bufferLength; i++) trebleSum += freqData[i];

      const bassAvg = (bassSum / binStep / 255) * visualIntensity;
      const midAvg = (midSum / binStep / 255) * visualIntensity;
      const trebleAvg = (trebleSum / (bufferLength - binStep * 2) / 255) * visualIntensity;

      // Smooth damping (spring inertia)
      state.bassPulse += (bassAvg - state.bassPulse) * 0.18;
      state.midPulse += (midAvg - state.midPulse) * 0.15;
      state.treblePulse += (trebleAvg - state.treblePulse) * 0.15;

      // Movement pacing multiplier
      let speedMult = 1.0;
      if (currentMovement === 1) speedMult = 0.6;
      if (currentMovement === 3) speedMult = 1.95; // Apocalyptic pace!
      if (currentMovement === 4) speedMult = 0.25; // Peaceful, tranquil echo

      state.phase += (0.012 + state.midPulse * 0.025) * speedMult;
      state.rotationAngle += (0.004 + state.treblePulse * 0.012) * speedMult;
      
      const centerY = ch * 0.52;

      // Spawn flying birds dynamically reacting to treble frequencies (WIND / 骨笛风)
      if (state.treblePulse > 0.1 && Math.random() < state.treblePulse * 0.15 && state.birds.length < 15) {
        const spawnY = Math.random() * ch * 0.6;
        state.birds.push({
          id: Math.random(),
          x: cw + 50,
          y: spawnY,
          baseY: spawnY,
          speed: (1.5 + Math.random() * 2 + state.treblePulse * 3.5) * speedMult,
          scale: 0.5 + Math.random() * 0.7 + state.treblePulse * 0.4,
          flapPhase: Math.random() * Math.PI * 2,
          flapSpeed: 0.2 + Math.random() * 0.2 + state.treblePulse * 0.2,
          life: 1.0,
          pathOffset: Math.random() * 1000,
        });

        // Trigger culture tooltip for Chapter 1 only once
        if (currentMovement === 1 && !state.birdTooltip.hasShown) {
           state.birdTooltip.active = true;
           state.birdTooltip.hasShown = true;
           state.birdTooltip.timer = 180; // 3 secs
           state.birdTooltip.x = cw * 0.5;
           state.birdTooltip.y = ch * 0.25;
        }
      }

      // Spawn calligraphy particles reacting to mid frequencies (VOCAL / 祭司吟)
      const radicals = ["氵", "木", "风", "云", "雨", "神", "山", "海", "道", "天", "龠", "巫"];
      if (state.midPulse > 0.08 && Math.random() < state.midPulse * 0.2 && state.calligraphy.length < 12) {
        state.calligraphy.push({
          id: Math.random(),
          char: radicals[Math.floor(Math.random() * radicals.length)],
          x: cw * (0.2 + Math.random() * 0.6),
          y: ch * (0.3 + Math.random() * 0.4),
          vx: (Math.random() - 0.5) * 1.5,
          vy: -0.5 - Math.random() - state.midPulse * 2,
          scale: 1.0 + Math.random() * 2.0 + state.midPulse * 2.5,
          life: 1.0,
          alphaFactor: 0.4 + Math.random() * 0.4,
        });
      }

      // 1. FILL CANVAS: Traditional Imperial Silk / Aged Xuan Ivory Paper (宣纸)
      // 使用带透明度的全局背景 opacity 渐变，产生长短不一的拖尾(motion blur)从而增强"烟雨朦胧"的层次感
      if (currentMovement !== 1) {
        const mistBgGrad = ctx.createLinearGradient(0, 0, 0, ch);
        mistBgGrad.addColorStop(0, "rgba(235, 235, 235, 0.85)");
        mistBgGrad.addColorStop(0.45, "rgba(235, 235, 235, 0.35)");
        mistBgGrad.addColorStop(1, "rgba(235, 235, 235, 0.95)");
        ctx.fillStyle = mistBgGrad;
        ctx.fillRect(0, 0, cw, ch);
      } else {
        // 第一章游园采用极其干净冷峻的矢量灰背 (Reference image style)
        ctx.fillStyle = "rgba(235, 235, 235, 1.0)";
        ctx.fillRect(0, 0, cw, ch);
      }

      // Radial paper texture vignetting
      const radialGrad = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.1, cw / 2, ch / 2, cw * 0.88);
      radialGrad.addColorStop(0, "rgba(246, 243, 235, 0)");
      radialGrad.addColorStop(1, "rgba(231, 222, 203, 0.35)");
      ctx.fillStyle = radialGrad;
      ctx.fillRect(0, 0, cw, ch);

      // ------------------------------------------
      // RESPIRE CHINESE SHANSHUI COLOR WASH (纸本设色呼吸层)
      // ------------------------------------------
      ctx.save();
      const breathStrength = Math.sin(state.phase * 0.6) * 0.03 + 0.08;
      let washGrad1 = "rgba(0, 0, 0, 0)";
      let washGrad2 = "rgba(0, 0, 0, 0)";

      if (currentMovement === 1) {
        // 第一乐章【宫】土：厚重沉稳，方圆相济。低亮度、高饱和的“厚色”
        washGrad1 = `rgba(180, 140, 90, ${0.25 + breathStrength * 1.5})`; // Deep earth / loess
        washGrad2 = `rgba(100, 70, 40, ${0.15 + breathStrength * 0.8})`; // Dark soil
      } else if (currentMovement === 2) {
        // 第二乐章【商】金：清冷肃杀，锐利如芒。高光亮，冷色调“清冷色”
        washGrad1 = `rgba(224, 224, 224, ${0.12 + breathStrength * 1.8})`; // Bright silver
        washGrad2 = `rgba(160, 170, 180, ${0.08 + breathStrength * 0.9})`; // Steel / Iron
      } else if (currentMovement === 3) {
        // 第三乐章【角】木：生机盎然，柔韧蔓延。鲜亮的生命色
        washGrad1 = `rgba(46, 139, 87, ${0.15 + breathStrength * 1.2})`; // Sea green / bamboo
        washGrad2 = `rgba(20, 80, 40, ${0.1 + breathStrength * 0.6})`; // Deep forest
      } else if (currentMovement === 4) {
        // 第四乐章【徵】火：炽热飞扬，灿烂夺目。急促的高饱和赤红
        washGrad1 = `rgba(178, 34, 34, ${0.2 + state.bassPulse * 0.4})`; // Firebrick / Cinnabar
        washGrad2 = `rgba(80, 15, 15, ${0.1 + state.midPulse * 0.2})`; // Ash / Ember
      } else {
        // 第五乐章【羽】水：空灵流转，水墨晕染。高透明度、极具透气感的“水色”
        washGrad1 = `rgba(25, 30, 40, ${0.08 + breathStrength * 0.5})`; // Translucent dark water 
        washGrad2 = `rgba(40, 50, 70, ${0.04 + breathStrength * 0.2})`; // Misty deep blue
      }

      const colorWash = ctx.createRadialGradient(cw * 0.5, ch * 0.5, cw * 0.1, cw * 0.5, ch * 0.5, cw * 0.75);
      colorWash.addColorStop(0, washGrad1);
      colorWash.addColorStop(1, washGrad2);
      ctx.fillStyle = colorWash;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();

      // ------------------------------------------
      // CENTRAL CONCENTRIC INK RIPPLES (重墨晕染圈 - BASS)
      // ------------------------------------------
      if (state.bassPulse > 0.05) {
        ctx.save();
        const rippleCount = 3 + Math.floor(state.bassPulse * 4);
        for(let r = 0; r < rippleCount; r++) {
          const radiusBase = (r + 1) * (30 + state.bassPulse * 80) + (state.phase * 50) % 40;
          
          ctx.beginPath();
          ctx.arc(cw * 0.5, centerY, radiusBase, 0, Math.PI * 2);
          
          const alpha = Math.max(0, 0.4 - (radiusBase / (cw * 0.4))) * state.bassPulse;
          
          let rippleColor = `rgba(18, 18, 18, ${alpha})`; // Default Ink
          if (currentMovement === 1) rippleColor = `rgba(210, 180, 140, ${alpha * 1.2})`; // Earth
          else if (currentMovement === 2) rippleColor = `rgba(224, 224, 224, ${alpha * 1.5})`; // Silver
          else if (currentMovement === 3) rippleColor = `rgba(46, 139, 87, ${alpha * 1.2})`; // Green
          else if (currentMovement === 4) rippleColor = `rgba(178, 34, 34, ${alpha * 1.4})`; // Red
          else if (currentMovement === 5) rippleColor = `rgba(10, 10, 15, ${alpha * 0.5})`; // Water/Ink

          ctx.strokeStyle = rippleColor;
            
          ctx.lineWidth = currentMovement === 2 || currentMovement === 4 ? 0.5 + r * 0.2 + state.bassPulse * 1 : 1 + r * 0.5 + state.bassPulse * 2;
          ctx.stroke();
          
          // Outer ink bleed
          if (r === rippleCount - 1) {
            ctx.shadowColor = "rgba(0,0,0,0.5)";
            ctx.shadowBlur = 10 * state.bassPulse;
            ctx.lineWidth = 4 * state.bassPulse;
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // ------------------------------------------
      // DRIFTING INK MIST & CLOUDS (飘逸的云雾)
      // ------------------------------------------
      if (currentMovement === 2 || currentMovement === 4) {
        ctx.save();
        const numClouds = currentMovement === 4 ? 4 : 8;
        for (let m = 0; m < numClouds; m++) {
          const speed = 0.5 + m * 0.2;
          let mistX = ((cw * 0.1) + state.phase * 30 * speed * speedMult + m * (cw * 0.4)) % (cw * 1.6) - cw * 0.3;
          const mistY = ch * 0.15 + Math.sin(state.phase * 0.5 + m) * 35;
          const width = 120 + m * 20 + state.bassPulse * 60;
          const height = 40 + m * 10 + state.midPulse * 20;

          const mistGrad = ctx.createRadialGradient(mistX, mistY, 0, mistX, mistY, width);
          if (m % 2 === 0) {
             mistGrad.addColorStop(0, `rgba(255, 255, 255, ${0.4 + state.treblePulse * 0.2})`);
             mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          } else {
             mistGrad.addColorStop(0, `rgba(20, 25, 20, ${0.04 + state.bassPulse * 0.03})`);
             mistGrad.addColorStop(1, 'rgba(20, 25, 20, 0)');
          }
          
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.ellipse(mistX, mistY, width, height, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // ------------------------------------------
      // FLOWING WATER CURRENTS (流动的水流)
      // ------------------------------------------
      if (currentMovement === 2 || currentMovement === 3) {
        ctx.save();
        const waterLines = currentMovement === 3 ? 12 : 6;
        for(let w = 0; w < waterLines; w++) {
           ctx.beginPath();
           ctx.lineWidth = 1 + state.treblePulse * 1.5;
           ctx.strokeStyle = `rgba(18, 25, 30, ${0.05 + 0.03 * Math.sin(state.phase + w)})`;
           
           const baseY = currentMovement === 3 ? (ch * 0.6 + w * 25) : (ch * 0.78 + w * 18);
           const xStep = 15;
           
           for(let x = -20; x <= cw + 20; x += xStep) {
              const waveSpd = state.phase * (2.2 + w * 0.3) * (currentMovement === 3 ? 2 : 1);
              const xNode = x * 0.01 + w;
              const wave1 = Math.sin(xNode * 2 + waveSpd) * (8 + state.midPulse * 12) * (currentMovement === 3 ? 2.5 : 1);
              const wave2 = Math.cos(xNode * 3.5 - waveSpd * 1.5) * (4 + state.bassPulse * 8);
              const currY = baseY + wave1 + wave2;

              if (x === -20) {
                 ctx.moveTo(x, currY);
              } else {
                 const prevX = x - xStep;
                 const prevXNode = prevX * 0.01 + w;
                 const prevWave1 = Math.sin(prevXNode * 2 + waveSpd) * (8 + state.midPulse * 12) * (currentMovement === 3 ? 2.5 : 1);
                 const prevWave2 = Math.cos(prevXNode * 3.5 - waveSpd * 1.5) * (4 + state.bassPulse * 8);
                 const prevY = baseY + prevWave1 + prevWave2;
                 const cpX = (prevX + x) / 2;
                 ctx.bezierCurveTo(cpX, prevY, cpX, currY, x, currY);
              }
           }
           ctx.stroke();
        }
        ctx.restore();
      }

      // Render physical background water splatters (古墨重叠)
      if (currentMovement !== 1) {
        for (let i = state.splatters.length - 1; i >= 0; i--) {
          const s = state.splatters[i];
          s.life -= 0.005 * speedMult;
          s.x += s.dx * speedMult;
          s.y += s.dy * speedMult;
          
          if (s.life <= 0) {
            state.splatters.splice(i, 1);
            continue;
          }

          ctx.save();
          
          // Phase 1: Core Splatter
          ctx.beginPath();
          const coreRadius = s.radius * (1.0 + (1.0 - s.life) * 1.2);
          ctx.arc(s.x, s.y, coreRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(18, 18, 18, ${s.life * 0.4 * visualIntensity})`;
          ctx.fill();

          // Phase 2: Secondary Ink Dissipation / Absorption
          ctx.beginPath();
          // Absorbs and expands much wider at the end of its life
          const dissipationRadius = s.radius * (1.5 + Math.pow(1.0 - s.life, 2) * 5.0);
          
          let dissipateColor = "0, 0, 0";
          if (currentMovement === 2) dissipateColor = "219, 180, 32"; // Gold bleed
          else if (currentMovement === 3) dissipateColor = "185, 45, 40"; // Crimson bleed
          else if (currentMovement === 4) dissipateColor = "28, 48, 77"; // Indigo wash

          ctx.arc(s.x, s.y, dissipationRadius, 0, Math.PI * 2);
          
          // Radial gradient for smooth fade at the edges of the dissipation
          const distGrad = ctx.createRadialGradient(s.x, s.y, coreRadius, s.x, s.y, dissipationRadius);
          distGrad.addColorStop(0, `rgba(${dissipateColor}, ${(s.life * 0.25) * visualIntensity})`);
          distGrad.addColorStop(1, `rgba(${dissipateColor}, 0)`);
          
          ctx.fillStyle = distGrad;
          ctx.fill();

          // Grain shading effect (纸张纹理吸墨)
          if (noisePattern) {
             ctx.globalAlpha = s.life * 0.35;
             ctx.beginPath();
             ctx.arc(s.x, s.y, dissipationRadius, 0, Math.PI * 2);
             ctx.fillStyle = noisePattern;
             ctx.fill();
          }
          ctx.restore();
        }
      }

      // ------------------------------------------
      // INTERACTIVE CALLIGRAPHY INK TRAIL STROKES (水墨画笔与烟气)
      // ------------------------------------------
      ctx.save();
      for (let i = state.inkTrail.length - 1; i >= 0; i--) {
        const p = state.inkTrail[i];
        p.life -= p.type === "brush" ? 0.012 * speedMult : 0.016 * speedMult;
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;

        if (p.life <= 0) {
          state.inkTrail.splice(i, 1);
          continue;
        }

        const currentAlpha = p.alpha * p.life;
        
        if (p.type === "brush") {
          // Splat-bleeding effect: as brush strokes age, they expand slightly and fade to simulate water expansion in the fiber
          const currentRadius = p.r * (1.0 + (1.0 - p.life) * 1.35);
          
          // Draw a rich radial water-bleeding gradient
          const inkGrad = ctx.createRadialGradient(p.x, p.y, p.r * 0.12, p.x, p.y, currentRadius);
          inkGrad.addColorStop(0, `rgba(${p.color}, ${currentAlpha})`);
          inkGrad.addColorStop(0.35, `rgba(${p.color}, ${currentAlpha * 0.55})`);
          inkGrad.addColorStop(0.8, `rgba(${p.color}, ${currentAlpha * 0.15})`);
          inkGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

          ctx.fillStyle = inkGrad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
          ctx.fill();

          // Occasionally trigger beautiful organic ink grain/micro-specks
          if (noisePattern && Math.random() < 0.03) {
            ctx.save();
            ctx.globalAlpha = currentAlpha * 0.45;
            ctx.fillStyle = noisePattern;
            ctx.beginPath();
            ctx.arc(p.x, p.y, currentRadius * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else {
          // Smoke/fog effect: light atmospheric trailing incense drift
          const currentRadius = p.r * (1.0 + (1.0 - p.life) * 3.5);
          
          const smokeGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentRadius);
          smokeGrad.addColorStop(0, `rgba(${p.color}, ${currentAlpha * 0.38})`);
          smokeGrad.addColorStop(0.6, `rgba(${p.color}, ${currentAlpha * 0.12})`);
          smokeGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

          ctx.fillStyle = smokeGrad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // ------------------------------------------
      // DYNAMIC GOLDEN SOUNDWARD PARTICLES (火花飞散 / 古卷流萤)
      // ------------------------------------------
      // Periodic trickle spawn
      const pPreset = CHAPTER_PRESETS[currentMovement] || CHAPTER_PRESETS[1];
      const pColorHex = pPreset.color;
      const pColorStr = hexToRgbString(pColorHex);
      
      if (Math.random() < 0.25 * (1 + state.treblePulse * 3)) {
        state.particles.push({
          x: cw * 0.9,
          y: ch * (0.3 + Math.random() * 0.4),
          vx: -2 - Math.random() * 2 * visualIntensity,
          vy: (Math.random() - 0.5) * 1.2,
          size: pPreset.shape === 'heavy' ? 2 + Math.random() * 3.5 : 1 + Math.random() * 2.5,
          alpha: 0.8,
          color: `rgba(${pColorStr}, 0.8)`,
          life: 1.0,
        });
      }

      for (let idx = state.particles.length - 1; idx >= 0; idx--) {
        const p = state.particles[idx];
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;
        p.life -= 0.012 * speedMult;
        p.alpha = Math.max(0, p.life);

        if (p.life <= 0 || p.x < 0 || p.y < 0 || p.y > ch) {
          state.particles.splice(idx, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + state.treblePulse * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        // Bloom effect
        ctx.shadowColor = p.color;
        ctx.shadowBlur = pPreset.shape === 'spark' || pPreset.flow === 'rapid' ? 8 : 4;
        ctx.fill();
        ctx.restore();
      }

      // Update manual pluck vibrations decay
      state.pluckVibrations.forEach((v) => {
        v.amplitude *= v.decay;
      });
      state.pluckVibrations = state.pluckVibrations.filter((v) => v.amplitude > 0.1);

      // ------------------------------------------
      // CALLIGRAPHY RADICALS (VOCAL: Dissolving Ink Words) - Drawing soft water ink blobs instead of text/characters
      // ------------------------------------------
      ctx.save();
      for (let i = state.calligraphy.length - 1; i >= 0; i--) {
        const c = state.calligraphy[i];
        c.life -= 0.008 * speedMult;
        c.x += c.vx * speedMult;
        c.y += c.vy * speedMult;
        c.scale += 0.02 * speedMult; // Gently expands as it dissolves

        if (c.life <= 0) {
          state.calligraphy.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, c.life * c.alphaFactor);
        
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(c.scale, c.scale);
        
        // Draw soft water ink blobs instead of text/characters for elegant, clean animation
        const radius = 6 * (1 + (1 - c.life) * 2.5);
        const radGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        let colorStr = "18, 18, 18";
        if (currentMovement === 2) colorStr = "219, 180, 32";
        else if (currentMovement === 3) colorStr = "185, 45, 40";
        radGrad.addColorStop(0, `rgba(${colorStr}, ${alpha * 0.45})`);
        radGrad.addColorStop(1, `rgba(${colorStr}, 0)`);
        
        ctx.fillStyle = radGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // ==========================================
      // GEOMETRIC ARCHITECTURE -> Movement specific distributions
      // ==========================================

      // Determine dynamic elevations
      let mountainHeightScale = 1.0;
      if (currentMovement === 1) mountainHeightScale = 0.85;
      if (currentMovement === 3) mountainHeightScale = 2.45;

      const laneCount = 5;
      const laneSpacing = currentMovement === 1 ? 8 : (11 + state.bassPulse * 10);

      // ------------------------------------------
      // 1. HORIZONTAL HARMONIC THREADS (Parallel Guqin Strings / Main Axis)
      // ------------------------------------------
      if (currentMovement === 1 || currentMovement === 2 || currentMovement === 4) {
        ctx.save();
        for (let l = 0; l < laneCount; l++) {
          const laneY = centerY + (l - (laneCount - 1) / 2) * laneSpacing;
          
          ctx.strokeStyle = `rgba(18, 18, 18, ${0.12 + (l === 2 ? 0.22 : 0.08)})`;
          ctx.lineWidth = l === 2 ? 1.05 : 0.65;
          ctx.beginPath();

          for (let x = cw * 0.06; x <= cw * 0.94; x += 6) {
            const xRatio = (x - cw * 0.06) / (cw * 0.88);
            const waveIdx = Math.min(bufferLength - 1, Math.floor(xRatio * bufferLength));
            let audioVibe = ((waveData[waveIdx] - 128) / 128) * (currentMovement === 1 ? 5 : 20) * visualIntensity;

            const timePhaseOffset = Math.cos(state.phase * 8.0 + x * 0.02);
            const interference = Math.cos(x * 0.15 + timePhaseOffset * 5.0) * (state.treblePulse * 18 * visualIntensity);
            audioVibe += currentMovement === 1 ? (interference * 0.2) : interference;

            let activePluckOffset = 0;
            state.pluckVibrations.forEach((pv) => {
              const distance = Math.abs(x - cw * 0.5);
              if (distance < 280) {
                const damp = (280 - distance) / 280;
                activePluckOffset += Math.sin(distance * pv.freq - state.phase * 4.0) * pv.amplitude * damp;
              }
            });

            // Crisp vector look for movement 1 
            const ambientWave = currentMovement === 1 
                ? (Math.sin(x * 0.005 + state.phase) * (5 + state.midPulse * 8)) 
                : (Math.sin(x * 0.008 + state.phase * 2.0) * (5 + state.midPulse * 16));
                
            const finalY = laneY + audioVibe + activePluckOffset + ambientWave;

            if (x === cw * 0.06) {
              ctx.moveTo(x, finalY);
            } else {
              ctx.lineTo(x, finalY);
            }
          }
          ctx.stroke();
        }
        ctx.restore();

        // Main flat axis line
        ctx.strokeStyle = currentMovement === 1 ? "rgba(18, 18, 18, 0.85)" : "rgba(18, 18, 18, 0.35)";
        ctx.lineWidth = currentMovement === 1 ? 2.0 : 1.35;
        ctx.beginPath();
        ctx.moveTo(cw * 0.05, centerY);
        ctx.lineTo(cw * 0.95, centerY);
        ctx.stroke();

        ctx.fillStyle = "rgba(18, 18, 18, 0.95)";
        ctx.fillRect(cw * 0.05 - 4, centerY - 3, 8, 6);
      }

      // ------------------------------------------
      // 2. THE LEFT COILING LOOPING HILLS 
      // ------------------------------------------
      if (currentMovement === 1 || currentMovement === 3) {
        ctx.save();
        ctx.lineWidth = currentMovement === 1 ? 1.2 : 0.95;

        // Custom crisp geometry box for movement 1
        if (currentMovement === 1) {
            ctx.fillStyle = "#121212";
            // Tiny triangle and box on the left like the image
            ctx.fillRect(cw * 0.12, centerY - 15, 18, 15);
            ctx.beginPath();
            ctx.moveTo(cw * 0.12 - 12, centerY);
            ctx.lineTo(cw * 0.12, centerY - 8);
            ctx.lineTo(cw * 0.12, centerY);
            ctx.fill();
            
            // Dot above box
            ctx.beginPath();
            ctx.arc(cw * 0.12 + 9, centerY - 24, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        const loopCount = currentMovement === 1 ? 4 : 5;
        for (let i = 0; i < loopCount; i++) {
          const horizontalSway = currentMovement === 1 ? Math.sin(state.phase * 0.4 + i * 1.5) * (8 + state.bassPulse * 12) : Math.sin(state.phase * 0.4 + i * 1.5) * (15 + state.bassPulse * 28);
          const stepOffset = i * 26 + horizontalSway;
          const startX = cw * 0.18 + stepOffset;
          const endX = cw * 0.42 + i * 14 + horizontalSway;
          const loopWidth = endX - startX;

          const mountainBreath = currentMovement === 1 ? Math.sin(state.phase * 0.6 + i * 2.0) * 6 : Math.sin(state.phase * 0.6 + i * 2.0) * 14;
          const basePeakHeight = 120 + i * 36;
          const dynamicElevation = basePeakHeight * mountainHeightScale + (currentMovement === 1 ? state.bassPulse * 60 : state.bassPulse * 140) + mountainBreath;

          ctx.strokeStyle = currentMovement === 1 ? "#121212" : (i % 2 === 1 ? "rgba(18, 18, 18, 0.8)" : "rgba(18, 18, 18, 0.38)");
          if (currentMovement !== 1 && i % 2 === 0) ctx.setLineDash([2, 4]);

          ctx.beginPath();
          ctx.moveTo(startX, centerY);
          ctx.bezierCurveTo(
            startX + loopWidth * 0.15, centerY - dynamicElevation * 1.08,
            endX - loopWidth * 0.1, centerY - dynamicElevation * 1.08,
            endX, centerY
          );
          ctx.stroke();

          // Reflective loops
          if (currentMovement !== 1) {
             ctx.save();
             ctx.strokeStyle = "rgba(18, 18, 18, 0.09)";
             ctx.setLineDash([]);
             ctx.beginPath();
             ctx.moveTo(startX, centerY);
             ctx.bezierCurveTo(
               startX + loopWidth * 0.15, centerY + dynamicElevation * 0.48,
               endX - loopWidth * 0.1, centerY + dynamicElevation * 0.48,
               endX, centerY
             );
             ctx.stroke();
             ctx.restore();
          }

          // SOLID LACQUER DOTS
          ctx.setLineDash([]);
          ctx.fillStyle = currentMovement === 1 ? "#121212" : (i === 1 ? "rgba(185, 45, 40, 0.95)" : "rgba(18, 18, 18, 0.9)");
          const nodeCount = currentMovement === 1 ? 2 : 3 + i;
          for (let n = 0; n < nodeCount; n++) {
            const slideFactor = currentMovement === 1 ? Math.sin(state.phase * 0.25 + n * 0.8 + i) * 0.04 : Math.sin(state.phase * 0.25 + n * 0.8 + i) * 0.08;
            const pathT = 0.18 + (n / (nodeCount - 1)) * 0.65 + slideFactor;
            
            const p0 = { x: startX, y: centerY };
            const p1 = { x: startX + loopWidth * 0.15, y: centerY - dynamicElevation * 1.08 };
            const p2 = { x: endX - loopWidth * 0.1, y: centerY - dynamicElevation * 1.08 };
            const p3 = { x: endX, y: centerY };

            const mt = 1 - pathT;
            const rx = mt * mt * mt * p0.x + 3 * mt * mt * pathT * p1.x + 3 * mt * pathT * pathT * p2.x + pathT * pathT * pathT * p3.x;
            const ry = mt * mt * mt * p0.y + 3 * mt * mt * pathT * p1.y + 3 * mt * pathT * pathT * p2.y + pathT * pathT * pathT * p3.y;

            ctx.beginPath();
            const dotSize = currentMovement === 1 ? (3.5 + Math.sin(state.phase * 1.4 + n) * 1.0) * (1.0 + state.treblePulse * 0.25) : (3.5 + (i * 1.1) + Math.sin(state.phase * 1.4 + n) * 1.8) * (1.0 + state.treblePulse * 0.45);
            ctx.arc(rx, ry, dotSize, 0, Math.PI * 2);
            ctx.fill();

            // Trace circles
            if (currentMovement === 1 && n === 1) {
                ctx.strokeStyle = "#121212";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(rx, ry, 12, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (currentMovement !== 1) {
                ctx.strokeStyle = "rgba(18, 18, 18, 0.12)";
                ctx.lineWidth = 0.5;
                ctx.setLineDash([1, 4]);
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx, centerY);
                ctx.stroke();
                ctx.setLineDash([]);
            }
          }
        }
        ctx.restore();
      }

      // ------------------------------------------
      // 4. THE EYE-LIKE CONCENTRIC PORTAL
      // ------------------------------------------
      if (currentMovement === 2) {
        ctx.save();
        const eyeX = cw * 0.5;
        const eyeWidth = cw * 0.15;
        const halfWidth = eyeWidth / 2;
        
        ctx.strokeStyle = "rgba(18, 18, 18, 0.85)";
        ctx.lineWidth = 1.25;

        const blinkAmount = 34 + state.midPulse * 45 + Math.sin(state.phase * 1.2) * 8;

        // Upper lip
        ctx.beginPath();
        ctx.moveTo(eyeX - halfWidth, centerY);
        ctx.quadraticCurveTo(eyeX, centerY - blinkAmount, eyeX + halfWidth, centerY);
        ctx.stroke();

        // Lower lip
        ctx.beginPath();
        ctx.moveTo(eyeX - halfWidth, centerY);
        ctx.quadraticCurveTo(eyeX, centerY + blinkAmount, eyeX + halfWidth, centerY);
        ctx.stroke();

        ctx.strokeStyle = "rgba(18, 18, 18, 0.14)";
        for (let j = 1; j <= 5; j++) {
          ctx.beginPath();
          ctx.ellipse(eyeX, centerY, (blinkAmount * 0.25) * j, (blinkAmount * 0.2) * j, state.rotationAngle, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = "rgba(185, 45, 40, 0.98)";
        ctx.beginPath();
        ctx.arc(eyeX, centerY, 8 + state.treblePulse * 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#121212";
        ctx.beginPath();
        ctx.arc(eyeX, centerY, 3.5 + Math.sin(state.phase * 2.0) * 0.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ------------------------------------------
      // 5. THE HANGING PENDULUM PINS (Swinging wooden notes)
      // ------------------------------------------
      if (currentMovement === 4) {
        ctx.save();
        const pinStartX = cw * 0.48;
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = "rgba(18, 18, 18, 0.75)";

        for (let p = 0; p < 7; p++) {
          const px = pinStartX + p * 25;
          const baseLen = 40 + p * 15 + Math.sin(state.phase * 0.3 + p) * 10;
          const swingAngle = Math.sin(state.phase * 1.2 + p * 0.7) * (0.02 + state.midPulse * 0.08);
          
          const endX = px + Math.sin(swingAngle) * baseLen;
          const endY = centerY + 10 + Math.cos(swingAngle) * baseLen;

          ctx.beginPath();
          ctx.moveTo(px, centerY + 10);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          ctx.fillStyle = p === 3 ? "rgba(185, 45, 40, 0.95)" : "rgba(18, 18, 18, 0.95)";
          ctx.beginPath();
          ctx.arc(endX, endY, 4 + p * 0.5 + state.bassPulse * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // ------------------------------------------
      // SWAYING BAMBOO FOREST
      // ------------------------------------------
      if (currentMovement === 3) {
        ctx.save();
        for (let b = 0; b < 12; b++) {
          const isRight = b >= 6;
          const baseX = isRight ? cw * 0.75 + (b - 6) * 35 : cw * 0.05 + b * 20;
          const xOffset = Math.sin(b * 999) * 15;
          const bx = baseX + xOffset;
          
          const swayPhase = state.phase * 0.8 + b * 2.5;
          const sway = Math.sin(swayPhase) * (20 + state.bassPulse * 30) * (isRight ? -1 : 1);
          
          const rootY = ch + 20;
          const height = 180 + Math.sin(b * 123) * 60 + state.midPulse * 45;
          const topX = bx + sway;
          const topY = rootY - height;

          ctx.strokeStyle = `rgba(32, 40, 20, ${0.45 + (b % 2) * 0.25})`;
          ctx.lineWidth = 4 + (b % 3);
          ctx.lineCap = "round";
          
          ctx.beginPath();
          ctx.moveTo(bx, rootY);
          ctx.quadraticCurveTo(bx + sway * 0.5, rootY - height * 0.5, topX, topY);
          ctx.stroke();

          const leafCount = 5 + b % 4;
          ctx.fillStyle = `rgba(32, 40, 20, ${0.55 + (b % 2) * 0.1})`;
          for(let l = 0; l < leafCount; l++) {
             const leafNodeT = 0.3 + (l / leafCount) * 0.7;
             const nodeX = bx * (1 - leafNodeT) + topX * leafNodeT;
             const nodeY = rootY * (1 - leafNodeT) + topY * leafNodeT;
             
             const leafAngle = (Math.PI / 4) * (l % 2 === 0 ? 1 : -1) + sway * 0.01 + (state.treblePulse * 0.6) * (l % 2 === 0 ? 1 : -1);
             const leafLength = 15 + state.treblePulse * 18;
             
             ctx.beginPath();
             ctx.ellipse(nodeX + Math.cos(leafAngle) * 12, nodeY + Math.sin(leafAngle) * 12, leafLength, 3, leafAngle, 0, Math.PI * 2);
             ctx.fill();
          }
        }
        ctx.restore();
      }

      // ------------------------------------------
      // 6. THE SPIRAL VORTEX (Expanding Sub-Bass swirl system)
      // ------------------------------------------
      if (currentMovement === 1 || currentMovement === 2) {
        ctx.save();
        // In Movement 1, hang it exactly below the center line like the image
        const spiralX = currentMovement === 1 ? cw * 0.68 : cw * 0.62;
        const spiralY = currentMovement === 1 ? centerY + 50 : centerY + 10;
        
        ctx.strokeStyle = currentMovement === 1 ? "#121212" : "rgba(18, 18, 18, 0.45)";
        ctx.lineWidth = currentMovement === 1 ? 1.0 : 0.75;

        if (currentMovement === 1) {
            // Drop a line down to the spiral
            ctx.beginPath();
            ctx.moveTo(spiralX, centerY);
            ctx.lineTo(spiralX, spiralY);
            ctx.stroke();
        }

        ctx.beginPath();
        const turns = currentMovement === 1 ? 7.5 : 4.5;
        const maxAngle = turns * Math.PI * 2;
        const shapeMod = currentMovement === 1 ? 0 : Math.sin(state.phase * 0.7) * 0.35 + 0.35;
        const spacing = currentMovement === 1 ? 1.8 : 1.4 + state.bassPulse * 3.4 + shapeMod;

        for (let a = 0; a <= maxAngle; a += 0.08) {
          const radius = a * spacing;
          const rotationOffset = currentMovement === 1 ? (state.phase * 0.4) : (state.phase * 0.95);
          const radX = spiralX + Math.cos(a + rotationOffset) * radius;
          const radY = spiralY + Math.sin(a + rotationOffset) * radius;

          if (a === 0) {
            ctx.moveTo(radX, radY);
          } else {
            ctx.lineTo(radX, radY);
          }
        }
        ctx.stroke();

        const dotRadius = turns * spacing;
        const rotatePhase = (currentMovement === 1 ? (state.phase * 0.4) : (state.phase * 0.95)) + maxAngle;
        const spiralDotX = spiralX + Math.cos(rotatePhase) * dotRadius;
        const spiralDotY = spiralY + Math.sin(rotatePhase) * dotRadius;

        ctx.fillStyle = "#121212";
        ctx.beginPath();
        ctx.arc(spiralX, spiralY, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = currentMovement === 1 ? "#121212" : "rgba(185, 45, 40, 0.95)";
        ctx.beginPath();
        ctx.arc(spiralDotX, spiralDotY, currentMovement === 1 ? 4 : (2.8 + state.treblePulse * 3.5), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ------------------------------------------
      // 7. THE RIGHT RISING TENSION LINE (Guqin String Pluck Resonance / Procedural Ink Growth)
      // ------------------------------------------
      if (currentMovement === 1 || currentMovement === 3) {
        ctx.save();
        const slopeStartX = currentMovement === 1 ? cw * 0.78 : cw * 0.69;
        const slopeEndX = cw * 0.95;
        const tensionPeakX = slopeEndX - 8;
        
        const tensionBaseHeight = currentMovement === 1 ? 120 : 60;
        const waveShift = currentMovement === 1 ? Math.sin(state.phase * 0.5) * 6 : Math.sin(state.phase * 0.5) * 12;
        
        // Aggregate interactive pluck energy for a physical Guqin string wobble
        let totalPluckEnergy = 0;
        state.pluckVibrations.forEach(pv => {
           totalPluckEnergy += pv.amplitude;
        });

        const tensionElevation = tensionBaseHeight * (currentMovement === 3 ? 1.95 : 1.0) + (currentMovement === 1 ? state.treblePulse * 30 : state.treblePulse * 75) + waveShift + totalPluckEnergy * 0.8;
        const peakY = centerY - tensionElevation;

        // Draw multiple procedural ink strands to simulate string vibration, motion blur, and ink bleeding
        const numStrands = currentMovement === 1 ? 3 : 5 + Math.floor(Math.min(totalPluckEnergy * 0.1, 4));
        
        for (let s = 0; s < numStrands; s++) {
            ctx.beginPath();
            
            // Dynamic ink alpha based on energy and strand index
            const strandAlpha = currentMovement === 1 ? (0.8 - s * 0.2) : (0.9 - s * 0.15 + state.treblePulse * 0.1);
            ctx.strokeStyle = currentMovement === 1 
                ? `rgba(18, 18, 18, ${Math.max(0.1, strandAlpha)})` 
                : (s === 1 && totalPluckEnergy > 10 ? `rgba(185, 45, 40, ${Math.max(0.1, strandAlpha * 0.9)})` : `rgba(18, 18, 18, ${Math.max(0.1, strandAlpha)})`);
                
            ctx.lineWidth = currentMovement === 1 ? Math.max(0.5, 1.5 - s * 0.3) : Math.max(0.5, 1.2 - s * 0.15 + totalPluckEnergy * 0.05);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            ctx.moveTo(slopeStartX, centerY);
            
            // Draw along the curvature with quadraticCurveTo, adding perpendicular flutter based on frequency
            const segments = currentMovement === 1 ? 12 : 18;
            
            let prevX = slopeStartX;
            let prevY = centerY;
            
            for (let i = 1; i <= segments; i++) {
                const t = i / segments;
                
                // Base quadratic curve calculation
                const cpX = slopeStartX + (tensionPeakX - slopeStartX) * 0.42;
                const cpY = centerY;
                
                // Point on quadratic bezier
                const mt = 1 - t;
                const baseX = mt * mt * slopeStartX + 2 * mt * t * cpX + t * t * tensionPeakX;
                const baseY = mt * mt * centerY + 2 * mt * t * cpY + t * t * peakY;
                
                // Real-time procedural flutter (Guqin string wobble / fluid ink bleed)
                // Wobble amplitude is highest in the middle of the string (t * mt is max at t=0.5)
                const flutterFreq = state.phase * (4 + s * 1.5) + i * (0.5 + state.treblePulse);
                const flutterAmt = t * mt * (state.midPulse * 15 + totalPluckEnergy * (1.5 + s * 0.6));
                
                // Alternating phase for different strands to create a volumetric string vibration effect
                const dir = s === 0 ? 0 : (s % 2 === 0 ? 1 : -1);
                const flutterX = Math.sin(flutterFreq) * flutterAmt * dir;
                const flutterY = Math.cos(flutterFreq * 1.2) * flutterAmt * dir;

                const targetX = baseX + flutterX;
                const targetY = baseY + flutterY;
                
                // Refined "sense of growth" rendering using quadraticCurveTo
                if (i === 1) {
                   ctx.lineTo(targetX, targetY);
                } else if (i === segments) {
                   ctx.quadraticCurveTo(prevX, prevY, targetX, targetY);
                } else {
                   const cpMidX = (prevX + targetX) / 2;
                   const cpMidY = (prevY + targetY) / 2;
                   ctx.quadraticCurveTo(prevX, prevY, cpMidX, cpMidY);
                }
                
                prevX = targetX;
                prevY = targetY;
            }
            ctx.stroke();
        }

        // The anchor bead / summit tension node
        ctx.fillStyle = "#121212";
        ctx.beginPath();
        const beadSize = currentMovement === 1 ? (4 + state.treblePulse * 3 + totalPluckEnergy * 0.05) : (4.5 + state.treblePulse * 6 + totalPluckEnergy * 0.1);
        ctx.arc(tensionPeakX, peakY, Math.min(beadSize, 15), 0, Math.PI * 2);
        ctx.fill();

        // Echo shadow line for movement 3
        if (currentMovement !== 1) {
            ctx.strokeStyle = "rgba(18, 18, 18, 0.15)";
            ctx.beginPath();
            ctx.moveTo(slopeStartX, centerY);
            ctx.bezierCurveTo(
              slopeStartX + (tensionPeakX - slopeStartX) * 0.42, centerY + 10,
              tensionPeakX - 10, centerY + 10,
              tensionPeakX, peakY + 14
            );
            ctx.stroke();
        }
        ctx.restore();
      }



      // ------------------------------------------
      // 8. DRIFTING GONGCHE NOTATION SCROLL (谱面漫流工尺)
      // ------------------------------------------
      state.notes.forEach((note) => {
        const driftSpeed = note.speed * (1.0 + state.treblePulse * 1.6) * speedMult;
        note.x -= driftSpeed;

        // Reset note cycle when exiting boundaries
        if (note.x < cw * 0.08) {
          note.x = cw * 0.92 + Math.random() * 120;
          note.laneIndex = Math.floor(Math.random() * laneCount);
        }

        const laneY = centerY + (note.laneIndex - (laneCount - 1) / 2) * laneSpacing;
        const xRatio = (note.x - cw * 0.06) / (cw * 0.88);
        const waveIdx = Math.min(bufferLength - 1, Math.floor(Math.max(0, Math.min(1, xRatio)) * bufferLength));
        let audioVibe = ((waveData[waveIdx] - 128) / 128) * 20 * visualIntensity;

        // 基于时间余弦函数的相位偏移效果：干涉条纹映射到漂浮音符
        const timePhaseOffset = Math.cos(state.phase * 8.0 + note.x * 0.02);
        const interference = Math.cos(note.x * 0.15 + timePhaseOffset * 5.0) * (state.treblePulse * 18 * visualIntensity);
        audioVibe += interference;

        let activePluckOffset = 0;
        state.pluckVibrations.forEach((pv) => {
          const distance = Math.abs(note.x - cw * 0.5);
          if (distance < 280) {
            const damp = (280 - distance) / 280;
            activePluckOffset += Math.sin(distance * pv.freq - state.phase * 4.0) * pv.amplitude * damp;
          }
        });

        const ambientWave = Math.sin(note.x * 0.008 + state.phase * 2.0) * (5 + state.midPulse * 16);
        const noteY = laneY + audioVibe + activePluckOffset + ambientWave;

        // Draw note indicator (exquisite hollow circles, bars, and gongche characters replaced with geometric rings)
        if (note.x >= cw * 0.06 && note.x <= cw * 0.94) {
          ctx.save();
          ctx.translate(note.x, noteY);

          if (Math.round(note.x) % 3 === 0) {
            // Draw a tiny secondary ink-dot or hollow ring instead of character
            ctx.strokeStyle = "rgba(18, 18, 18, 0.4)";
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(0, -11, 2, 0, Math.PI * 2);
            ctx.stroke();

            // Tiny vertical grid line hanging character
            ctx.strokeStyle = "rgba(18, 18, 18, 0.16)";
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(0, 0);
            ctx.stroke();
          }

          // Small black note pin
          ctx.fillStyle = "rgba(18, 18, 18, 0.88)";
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      });

      // ==========================================
      // CHAPTER 5 - 万象 (Plum Blossom Particles)
      // ==========================================
      if (currentMovement === 5 && state.patternParticles) {
        ctx.save();
        const hp = handPosRef.current;
        let targetX = cw * 0.5;
        let targetY = ch * 0.5;
        let hasInteraction = false;
        
        if (hp) {
           targetX = hp.x * cw;
           targetY = hp.y * ch;
           hasInteraction = true;
        } else if (state.lastPointerPos) {
           targetX = state.lastPointerPos.x * (cw / Number(canvasRef.current?.getBoundingClientRect().width || cw));
           targetY = state.lastPointerPos.y * (ch / Number(canvasRef.current?.getBoundingClientRect().height || ch));
           hasInteraction = true;
        }
        
        let velX = 0;
        let velY = 0;
        if (hasInteraction) {
           if (state.lastTargetPos) {
              velX = targetX - state.lastTargetPos.x;
              velY = targetY - state.lastTargetPos.y;
              
              // String crossing logic!
              // 5 strings positioned at 10%, 30%, 50%, 70%, 90% of screen width.
              const stringPositions = [0.1, 0.3, 0.5, 0.7, 0.9];
              for (let i = 0; i < 5; i++) {
                 const sx = stringPositions[i] * cw;
                 // If the hand crossed this string's X position
                 if ((state.lastTargetPos.x < sx && targetX >= sx) || 
                     (state.lastTargetPos.x > sx && targetX <= sx)) {
                    
                    const now = performance.now();
                    if (now - state.lastNoteTime > 200) {
                        state.lastNoteTime = now;
                        if (onPlayPentatonicNote) {
                           onPlayPentatonicNote(i, sx, targetY);
                        }
                        
                        if (!state.floatingPentatonics) {
                           state.floatingPentatonics = [];
                        }
                        const notesWords = ["宫", "商", "角", "徵", "羽"];
                        const presetIdx = i + 1; // 1 to 5 for ChapterPresets
                        const notePreset = CHAPTER_PRESETS[presetIdx] || CHAPTER_PRESETS[1];
                        const presetColorHex = notePreset.color;
                        const presetColorRgbStr = hexToRgbString(presetColorHex);

                        state.floatingPentatonics.push({
                           text: notesWords[i],
                           x: sx,
                           y: targetY - 25,
                           life: 1.0,
                           color: presetColorHex, // use preset color
                           size: 40 + Math.random() * 20,
                           rotation: (Math.random() - 0.5) * 0.4,
                           rotationSpeed: (Math.random() - 0.5) * 0.05,
                           vx: (Math.random() - 0.5) * 2,
                           vy: notePreset.flow === 'fast' || notePreset.flow === 'rapid' ? -4 - Math.random() * 3 : -2 - Math.random() * 1.5,
                           offsetX: Math.random() * Math.PI * 2,
                           time: 0
                        });
                        
                        // Radial ink splash (richer particle explosion)
                        const particleCount = notePreset.flow === 'rapid' ? 40 + Math.floor(Math.random() * 20) : 20 + Math.floor(Math.random() * 10);
                        for (let np = 0; np < particleCount; np++) {
                           const angle = Math.random() * Math.PI * 2;
                           const speed = notePreset.flow === 'slow' ? 1 + Math.random() * 3 : (notePreset.flow === 'rapid' ? 3 + Math.random() * 12 : 1 + Math.random() * 7);
                           state.particles.push({
                              x: sx,
                              y: targetY,
                              vx: Math.cos(angle) * speed,
                              vy: Math.sin(angle) * speed - (1 + Math.random() * 2), // Biased upward
                              size: notePreset.shape === 'heavy' ? 2 + Math.random() * 6 : 1 + Math.random() * 4,
                              alpha: 1.0,
                              color: `rgba(${presetColorRgbStr}, 0.85)`,
                              life: 1.0
                           });
                        }
                        // Burst Swarm Particles!
                        state.patternParticles.forEach(p => {
                           const dx = p.x - sx;
                           const dy = p.y - targetY;
                           const dist = Math.hypot(dx, dy);
                           if (dist < 400) {
                              const influence = Math.max(0, (400 - dist) / 400);
                              let baseSplash = p.type === 'gold' ? 35 : 18; 
                              if (notePreset.flow === 'rapid' || notePreset.flow === 'fast') {
                                 baseSplash *= 2.5; // explosive
                              } else if (notePreset.flow === 'slow') {
                                 baseSplash *= 0.4; // heavy, viscous
                              }
                              p.vx += (dx / Math.max(dist, 1)) * influence * baseSplash * (Math.random() + 0.5);
                              p.vy += (dy / Math.max(dist, 1)) * influence * baseSplash * (Math.random() + 0.5);
                           }
                        });

                        break; // Only trigger one string per frame to avoid multi-triggering
                    }
                 }
              }

              // clamp velocity to prevent explosions
              const vMag = Math.hypot(velX, velY);
              if (vMag > 60) {
                 velX = (velX / vMag) * 60;
                 velY = (velY / vMag) * 60;
              }
           }
           state.lastTargetPos = { x: targetX, y: targetY };
        } else {
           state.lastTargetPos = null;
        }

        // --- Swarm / Boids Physics Update ---
        const swirlCenterX = cw * 0.5;
        const swirlCenterY = ch * 0.5;

        state.patternParticles.forEach(p => {
           let forceX = 0;
           let forceY = 0;

           // 1. Hand interaction (Fluid repulsion/drag)
           if (hasInteraction) {
              const dx = p.x - targetX;
              const dy = p.y - targetY;
              const dist = Math.hypot(dx, dy);
              if (dist < 220) {
                 const influence = (220 - dist) / 220;
                 
                 // Repulsion (push away slightly)
                 const repulse = influence * 8;
                 forceX += (dx / Math.max(dist, 1)) * repulse;
                 forceY += (dy / Math.max(dist, 1)) * repulse;
                 
                 // Drag (pull along with movement)
                 forceX += velX * influence * 0.8;
                 forceY += velY * influence * 0.8;
                 
                 // Swirl / Vortex effect
                 const cross = velX * dy - velY * dx;
                 const swirlDir = Math.sign(cross) || 1;
                 const swirlForce = influence * Math.hypot(velX, velY) * 0.25 * swirlDir;
                 forceX += -(dy / Math.max(dist, 1)) * swirlForce;
                 forceY += (dx / Math.max(dist, 1)) * swirlForce;
              }
           }
           
           // 2. Swarm Central Vortex (Flocking tendency)
           const dxC = p.x - swirlCenterX;
           const dyC = p.y - swirlCenterY;
           const distC = Math.hypot(dxC, dyC);
           
           // Gentle pull towards center if straying too far
           if (distC > 100) {
               forceX -= (dxC / distC) * 0.05 * p.mass;
               forceY -= (dyC / distC) * 0.05 * p.mass;
           }
           
           // Mild perpetual swirling like a slow vortex
           forceX += -(dyC / Math.max(distC, 1)) * 0.3 * p.mass;
           forceY += (dxC / Math.max(distC, 1)) * 0.3 * p.mass;
           
           // Apply forces
           p.vx += forceX / p.mass;
           p.vy += forceY / p.mass;
           
           // Friction (Gold is slightly less affected by friction, feels sand-like)
           const friction = p.type === 'gold' ? 0.95 : 0.92;
           p.vx *= friction;
           p.vy *= friction;
           
           p.x += p.vx;
           p.y += p.vy;

           // Screen wrapping / bouncing (soft boundary)
           if (p.x < -100) p.x = cw + 100;
           if (p.x > cw + 100) p.x = -100;
           if (p.y < -100) p.y = ch + 100;
           if (p.y > ch + 100) p.y = -100;
           
           // --- Velocity-Based Shape Morphing Rendering ---
           const speed = Math.hypot(p.vx, p.vy);
           
           ctx.save();
           ctx.translate(p.x, p.y);
           
           if (p.type === 'gold') {
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.alpha;
              ctx.shadowColor = p.color;
              ctx.shadowBlur = 4; // Emissive glow for gold foil
           } else {
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.alpha;
              ctx.shadowBlur = 0;
           }

           if (speed > 1.0) {
              const angle = Math.atan2(p.vy, p.vx);
              ctx.rotate(angle);
              // Stretch along velocity vector
              const stretch = Math.min(speed * 0.8, 25);
              const width = Math.max(p.size * 2 + stretch, p.size * 2);
              const height = Math.max(p.size * 2 - stretch * 0.1, p.size * 0.5);

              if (p.type === 'ink') {
                  // Simulate brush stroke streak / diffuse dot
                  ctx.beginPath();
                  ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2);
                  ctx.fill();
              } else {
                  // Sharp shard for gold foil
                  ctx.fillRect(-width/2, -height/2, width, height);
              }
           } else {
              // Slow/idle: draw as regular circle
              ctx.beginPath();
              ctx.arc(0, 0, p.size, 0, Math.PI * 2);
              ctx.fill();
           }
           ctx.restore();
        });
        
        // Draw hand tracking indicator in Canvas
        if (hasInteraction) {
          ctx.beginPath();
          ctx.arc(targetX, targetY, 8 + state.bassPulse * 10, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(185, 45, 40, 0.5)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // ==========================================
      // ANCIENT FRAMING DETAILS & CULTURAL MARKS (印章、题款) - Replaced with solid pure cinnabar red accent mark (no characters inside)
      // ==========================================
      ctx.save();

      // Cinnabar red traditional seal (No characters inside, just a pure artistic stamp block)
      const sealX = cw * 0.04;
      const sealY = ch * 0.08;
      ctx.fillStyle = "rgba(185, 45, 40, 0.95)"; // Traditional cinnabar red
      ctx.fillRect(sealX, sealY, 14, 14);

      if (movementWord) {
        ctx.fillStyle = "rgba(18, 18, 18, 0.9)";
        ctx.font = "bold 32px 'KaiTi', 'Noto Serif SC', 'ZCOOL XiaoWei', serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(movementWord, sealX + 24, sealY - 10);
      }

      // Fine dust grain overlay representing antique xuan-paper fiber and gold filings
      ctx.fillStyle = "rgba(125, 115, 95, 0.05)";
      for (let i = 0; i < 280; i++) {
        const nx = Math.random() * cw;
        const ny = Math.random() * ch;
        ctx.fillRect(nx, ny, 1, 1);
      }

      ctx.restore();

      // ------------------------------------------
      // FLYING BIRDS SILHOUETTES (飞鸟游走)
      // ------------------------------------------
      ctx.save();
      for (let i = state.birds.length - 1; i >= 0; i--) {
        const b = state.birds[i];
        
        b.x -= b.speed;
        b.flapPhase += b.flapSpeed;
        
        // Bezier dynamic path based on treble pulse and phase
        const pulseEffect = Math.sin(b.x * 0.01 + b.pathOffset) * (30 + state.treblePulse * 40);
        b.y = b.baseY + pulseEffect;

        if (b.x < -100) {
          state.birds.splice(i, 1);
          continue;
        }

        ctx.fillStyle = currentMovement === 1 ? "#121212" : `rgba(18, 18, 18, ${0.65 + state.treblePulse * 0.35})`;
        
        // Draw bird silhouette (水墨写意飞鸟)
        ctx.beginPath();
        const flap = Math.sin(b.flapPhase) * 8 * b.scale;
        
        // Left wing
        ctx.moveTo(b.x, b.y);
        ctx.bezierCurveTo(
           b.x + 6 * b.scale, b.y - 10 * b.scale + flap,
           b.x + 12 * b.scale, b.y - 5 * b.scale,
           b.x + 16 * b.scale, b.y - 8 * b.scale + flap
        );
        // Body
        ctx.quadraticCurveTo(b.x + 10 * b.scale, b.y + 2 * b.scale, b.x, b.y + 3 * b.scale);
        
        // Right wing
        ctx.moveTo(b.x, b.y);
        ctx.bezierCurveTo(
           b.x - 6 * b.scale, b.y - 10 * b.scale + flap,
           b.x - 12 * b.scale, b.y - 5 * b.scale,
           b.x - 16 * b.scale, b.y - 8 * b.scale + flap
        );
        // Body
        ctx.quadraticCurveTo(b.x - 10 * b.scale, b.y + 2 * b.scale, b.x, b.y + 3 * b.scale);

        ctx.fill();
      }
      ctx.restore();

      // ------------------------------------------
      // BIRD TOOLTIP (文化科普框)
      // ------------------------------------------
      if (state.birdTooltip.active) {
         state.birdTooltip.opacity += 0.05;
         if (state.birdTooltip.opacity > 1) state.birdTooltip.opacity = 1;
         state.birdTooltip.timer--;
         if (state.birdTooltip.timer <= 0) {
            state.birdTooltip.active = false;
         }
      } else {
         state.birdTooltip.opacity -= 0.05;
         if (state.birdTooltip.opacity < 0) state.birdTooltip.opacity = 0;
      }

      if (state.birdTooltip.opacity > 0) {
         ctx.save();
         const tOp = state.birdTooltip.opacity;
         const tx = state.birdTooltip.x;
         const ty = state.birdTooltip.y;
         
         ctx.translate(tx, ty);
         
         // Semi-transparent ink-wash textured box
         ctx.fillStyle = `rgba(246, 243, 235, ${tOp * 0.85})`;
         ctx.shadowColor = `rgba(18, 18, 18, ${tOp * 0.15})`;
         ctx.shadowBlur = 15;
         ctx.shadowOffsetY = 4;
         
         const text = "竹音·轻灵飞鸟 —— 对应木材质的箫笛等吹奏乐器";
         ctx.font = "italic 16px 'KaiTi', 'Noto Serif SC', serif";
         const tw = ctx.measureText(text).width;
         
         // Box background
         ctx.beginPath();
         ctx.roundRect(-tw/2 - 20, -25, tw + 40, 50, 8);
         ctx.fill();
         
         // Ink frame
         ctx.strokeStyle = `rgba(18, 18, 18, ${tOp * 0.3})`;
         ctx.lineWidth = 1;
         ctx.stroke();

         ctx.shadowBlur = 0;
         ctx.shadowOffsetY = 0;
         
         // Text
         ctx.fillStyle = `rgba(18, 18, 18, ${tOp * 0.9})`;
         ctx.textAlign = "center";
         ctx.textBaseline = "middle";
         ctx.fillText(text, 0, 0);
         
         ctx.restore();
      }

      // ------------------------------------------
      // FLOATING PENTATONICS (GONG, SHANG, JUE, ZHI, YU)
      // ------------------------------------------
      if (currentMovement === 5 && state.floatingPentatonics) {
        ctx.save();
        for (let i = state.floatingPentatonics.length - 1; i >= 0; i--) {
          const fp = state.floatingPentatonics[i];
          fp.time += 0.05;
          fp.life -= 0.0111; // ~1.5 seconds at 60fps
          
          // Easing logic/Velocity updates
          fp.vy *= 0.96; // friction
          fp.vx *= 0.94; // friction
          fp.x += fp.vx + Math.sin(fp.time + fp.offsetX) * 1.5; // Sine wave drift
          fp.y += fp.vy - 1.2; // base upward drift + dynamic drift
          fp.rotation += fp.rotationSpeed;

          if (fp.life <= 0) {
            state.floatingPentatonics.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.translate(fp.x, fp.y);
          ctx.rotate(fp.rotation);

          ctx.font = `bold ${fp.size}px 'Noto Serif SC', 'Songti SC', 'KaiTi', serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          // Cinnabar/Jade ink subtle glowing aura
          ctx.shadowColor = fp.color;
          ctx.shadowBlur = 15;
          
          // 1.5 seconds opacity decay from 1.0 down to 0.0
          ctx.globalAlpha = Math.max(0, fp.life);
          ctx.fillStyle = fp.color;
          ctx.fillText(fp.text, 0, 0);
          
          ctx.globalAlpha = 1.0;
          ctx.shadowBlur = 0;
          ctx.restore();
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [dimensions, analyser, isPlaying, theme, visualIntensity, currentMovement, activeNoteTrigger]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-[#f6f3eb] rounded-none overflow-hidden flex flex-col justify-end"
      style={{ 
        boxShadow: "inset 0 0 50px rgba(184, 142, 102, 0.08), 0 8px 30px rgba(45, 38, 30, 0.06)"
      }}
    >
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="block absolute inset-0 w-full h-full transition-opacity duration-300 cursor-crosshair touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrLeave}
        onPointerCancel={handlePointerUpOrLeave}
        onPointerLeave={handlePointerUpOrLeave}
      />
    </div>
  );
};
