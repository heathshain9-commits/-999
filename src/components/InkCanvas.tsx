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
  handPos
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
    bellsPhysics: [] as Array<{
      angle: number;
      angularVel: number;
      verticalDisp: number;
      verticalVel: number;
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
    
    // Greatly reduced ink sparks to keep screen clean
    for (let p = 0; p < 2; p++) {
      state.particles.push({
        x: mappedX,
        y: mappedY,
        vx: preset.flow === 'fast' ? (Math.random() - 0.5) * 2.5 : (Math.random() - 0.5) * 1.5,
        vy: preset.flow === 'fast' ? (Math.random() - 0.5) * 2.5 - 1.2 : (Math.random() - 0.5) * 1.5 - 0.8,
        size: preset.shape === 'heavy' ? 2 + Math.random() * 1.5 : 1.0 + Math.random() * 1.2,
        alpha: 0.85,
        color: `rgba(${colorStr}, 0.85)`,
        life: 0.7,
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

      // Spawn minimal bright gold sparks on pluck to maintain elegance
      for (let p = 0; p < 3; p++) {
        let pColor;
        if (currentMovement === 5) {
          pColor = Math.random() > 0.4 ? "rgba(40, 40, 40, 0.9)" : "rgba(80, 80, 80, 0.85)"; // Dark charcoal or Grey
        } else {
          // Dynamic chapter color
          const ptPreset = CHAPTER_PRESETS[currentMovement] || CHAPTER_PRESETS[1];
          const rgbStr = hexToRgbString(ptPreset.color);
          pColor = Math.random() > 0.5 ? `rgba(${rgbStr}, 0.9)` : `rgba(${rgbStr}, 0.7)`;
        }
        
        state.particles.push({
          x: rx,
          y: ry,
          vx: (Math.random() - 0.5) * 2.5,
          vy: (Math.random() - 0.5) * 2.5 - 1.0,
          size: 1.2 + Math.random() * 1.8,
          alpha: 0.9,
          color: pColor,
          life: 0.85,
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
  }, [activeNoteTrigger, dimensions, visualIntensity, currentMovement]);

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

      // 2D fractal/Perlin noise helper for organic wind/airflow vector fields
      const getNoise = (x: number, y: number, t: number) => {
        const s1 = Math.sin(x * 0.004 + t * 0.5) * Math.cos(y * 0.003 + t * 0.3);
        const s2 = Math.sin(x * 0.015 - t * 0.9) * Math.cos(y * 0.02 + t * 0.7) * 0.5;
        const s3 = Math.sin((x + y) * 0.001 + t * 0.2) * 0.3;
        return (s1 + s2 + s3) / 1.8; // range is roughly [-1, 1]
      };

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
        const count = 0; // Disabled swarm boids system as requested to remove visual clutter and match preceding chapters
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

      // Spawn flying birds dynamically with heavy constraints to keep the screen exceptionally clean
      if (state.treblePulse > 0.35 && Math.random() < state.treblePulse * 0.02 && state.birds.length < 2) {
        const spawnY = Math.random() * ch * 0.5;
        state.birds.push({
          id: Math.random(),
          x: cw + 50,
          y: spawnY,
          baseY: spawnY,
          speed: (1.2 + Math.random() * 1.5 + state.treblePulse * 2.0) * speedMult,
          scale: 0.4 + Math.random() * 0.4 + state.treblePulse * 0.2,
          flapPhase: Math.random() * Math.PI * 2,
          flapSpeed: 0.15 + Math.random() * 0.15,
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

      // Spawn minimal calligraphy particles reacting only to significant mid frequencies (VOCAL)
      const radicals = ["氵", "木", "风", "云", "雨", "神", "山", "海", "道", "天", "龠", "巫"];
      if (state.midPulse > 0.35 && Math.random() < state.midPulse * 0.03 && state.calligraphy.length < 2) {
        state.calligraphy.push({
          id: Math.random(),
          char: radicals[Math.floor(Math.random() * radicals.length)],
          x: cw * (0.3 + Math.random() * 0.4),
          y: ch * (0.4 + Math.random() * 0.2),
          vx: (Math.random() - 0.5) * 0.8,
          vy: -0.3 - Math.random() * 0.5,
          scale: 0.8 + Math.random() * 1.0,
          life: 1.0,
          alphaFactor: 0.25 + Math.random() * 0.25,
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
          
          // Phase 1: Core Splatter (Lowered opacity significantly to create extreme harmony and transparency)
          ctx.beginPath();
          const coreRadius = s.radius * (1.0 + (1.0 - s.life) * 1.2);
          ctx.arc(s.x, s.y, coreRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(18, 18, 18, ${s.life * 0.04 * visualIntensity})`;
          ctx.fill();

          // Phase 2: Secondary Ink Dissipation / Absorption (Deeply softened with high transparency)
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
          distGrad.addColorStop(0, `rgba(${dissipateColor}, ${(s.life * 0.02) * visualIntensity})`);
          distGrad.addColorStop(1, `rgba(${dissipateColor}, 0)`);
          
          ctx.fillStyle = distGrad;
          ctx.fill();

          // Grain shading effect (纸张纹理吸墨 - Deeply softened)
          if (noisePattern) {
             ctx.globalAlpha = s.life * 0.035;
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
      // DYNAMIC GOLDEN SOUNDWARD PARTICLES (火花飞散 / 古卷流萤) - Sparser & smaller for elegant spacing
      // ------------------------------------------
      // Periodic trickle spawn (Greatly restricted to keep view uncluttered)
      const pPreset = CHAPTER_PRESETS[currentMovement] || CHAPTER_PRESETS[1];
      const pColorHex = pPreset.color;
      const pColorStr = hexToRgbString(pColorHex);
      
      if (Math.random() < 0.03 * (1 + state.treblePulse * 0.5) && state.particles.length < 5) {
        state.particles.push({
          x: cw * 0.9,
          y: ch * (0.35 + Math.random() * 0.3),
          vx: -1.2 - Math.random() * 1.2 * visualIntensity,
          vy: (Math.random() - 0.5) * 0.8,
          size: pPreset.shape === 'heavy' ? 1 + Math.random() * 1.5 : 0.8 + Math.random() * 1.2,
          alpha: 0.7,
          color: `rgba(${pColorStr}, 0.7)`,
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
        // Lower opacity of fading ink blobs significantly for perfect serenity and transparency
        radGrad.addColorStop(0, `rgba(${colorStr}, ${alpha * 0.045})`);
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
      if (currentMovement === 1 || currentMovement === 2 || currentMovement === 4 || currentMovement === 5) {
        ctx.save();
        if (currentMovement === 4) {
          for (let l = 0; l < laneCount; l++) {
            const laneY = centerY + (l - (laneCount - 1) / 2) * laneSpacing;
            
            ctx.strokeStyle = `rgba(18, 18, 18, ${0.12 + (l === 2 ? 0.22 : 0.08)})`;
            ctx.lineWidth = l === 2 ? 1.05 : 0.65;
            ctx.beginPath();

            for (let x = cw * 0.06; x <= cw * 0.94; x += 6) {
              const xRatio = (x - cw * 0.06) / (cw * 0.88);
              const waveIdx = Math.min(bufferLength - 1, Math.floor(xRatio * bufferLength));
              let audioVibe = ((waveData[waveIdx] - 128) / 128) * 20 * visualIntensity;

              const timePhaseOffset = Math.cos(state.phase * 8.0 + x * 0.02);
              const interference = Math.cos(x * 0.15 + timePhaseOffset * 5.0) * (state.treblePulse * 18 * visualIntensity);
              audioVibe += interference;

              let activePluckOffset = 0;
              state.pluckVibrations.forEach((pv) => {
                const distance = Math.abs(x - cw * 0.5);
                if (distance < 280) {
                  const damp = (280 - distance) / 280;
                  activePluckOffset += Math.sin(distance * pv.freq - state.phase * 4.0) * pv.amplitude * damp;
                }
              });

              const ambientWave = (Math.sin(x * 0.008 + state.phase * 2.0) * (5 + state.midPulse * 16));
                  
              const finalY = laneY + audioVibe + activePluckOffset + ambientWave;

              if (x === cw * 0.06) {
                ctx.moveTo(x, finalY);
              } else {
                ctx.lineTo(x, finalY);
              }
            }
            ctx.stroke();
          }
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
      // 2. THE LEFT COILING LOOPING HILLS (Removed from Chapter 5/Yu to keep the layout clean as requested)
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
          const baseStart = cw * 0.18;
          const baseEnd = cw * 0.42;
          const startX = baseStart + stepOffset;
          const endX = baseEnd + i * 14 + horizontalSway;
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

          // SOLID LACQUER DOTS (Lowered opacity significantly to create harmony and transparency)
          ctx.setLineDash([]);
          ctx.fillStyle = currentMovement === 1 ? "rgba(18, 18, 18, 0.15)" : (i === 1 ? "rgba(185, 45, 40, 0.18)" : "rgba(18, 18, 18, 0.15)");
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

            // Trace circles (Softened white/black halos)
            if (currentMovement === 1 && n === 1) {
                ctx.strokeStyle = "rgba(18, 18, 18, 0.15)";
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

          ctx.fillStyle = p === 3 ? "rgba(185, 45, 40, 0.18)" : "rgba(18, 18, 18, 0.15)";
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

        ctx.fillStyle = "rgba(18, 18, 18, 0.15)";
        ctx.beginPath();
        ctx.arc(spiralX, spiralY, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = currentMovement === 1 ? "rgba(18, 18, 18, 0.15)" : "rgba(185, 45, 40, 0.18)";
        ctx.beginPath();
        ctx.arc(spiralDotX, spiralDotY, currentMovement === 1 ? 4 : (2.8 + state.treblePulse * 3.5), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ------------------------------------------
      // 7. THE RIGHT RISING TENSION LINE (Guqin String Pluck Resonance / Procedural Ink Growth)
      // ------------------------------------------
      if (currentMovement === 1) {
        ctx.save();
        const slopeStartX = cw * 0.78;
        const slopeEndX = cw * 0.95;
        const tensionPeakX = slopeEndX - 8;
        
        const tensionBaseHeight = 120;
        const waveShift = Math.sin(state.phase * 0.5) * 6;
        
        // Aggregate interactive pluck energy for a physical Guqin string wobble
        let totalPluckEnergy = 0;
        state.pluckVibrations.forEach(pv => {
           totalPluckEnergy += pv.amplitude;
        });

        const tensionElevation = tensionBaseHeight + state.treblePulse * 30 + waveShift + totalPluckEnergy * 0.8;
        const peakY = centerY - tensionElevation;

        // Draw multiple procedural ink strands to simulate string vibration, motion blur, and ink bleeding
        const numStrands = 3;
        
        for (let s = 0; s < numStrands; s++) {
            ctx.beginPath();
            
            // Dynamic ink alpha based on energy and strand index
            const strandAlpha = 0.8 - s * 0.2;
            ctx.strokeStyle = `rgba(18, 18, 18, ${Math.max(0.1, strandAlpha)})`;
                
            ctx.lineWidth = Math.max(0.5, 1.5 - s * 0.3);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            ctx.moveTo(slopeStartX, centerY);
            
            // Draw along the curvature with quadraticCurveTo, adding perpendicular flutter based on frequency
            const segments = 12;
            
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
        ctx.fillStyle = "rgba(18, 18, 18, 0.15)";
        ctx.beginPath();
        const beadSize = 4 + state.treblePulse * 3 + totalPluckEnergy * 0.05;
        ctx.arc(tensionPeakX, peakY, Math.min(beadSize, 15), 0, Math.PI * 2);
        ctx.fill();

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

          // Small black note pin (Softened to blend harmoniously)
          ctx.fillStyle = "rgba(18, 18, 18, 0.35)";
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      });

      // ==========================================
      // CHAPTER 5 - 万象 (Plum Blossom Particles)
      // ==========================================
      // Remove chapter 5 red pattern particles completely
      if (false && state.patternParticles) {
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
              
              // String crossing logic (Bypassed as requested by user to disable original custom interactions)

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
           
           // Apply Perlin noise dynamic wind/airflow force field (在风中呈现更自然的流动感)
           const windStrength = 0.12 * (1.0 + state.bassPulse * 1.5);
           const windXForce = getNoise(p.x, p.y, state.phase) * windStrength * p.mass;
           const windYForce = getNoise(p.x + 200, p.y + 200, state.phase) * (windStrength * 0.45) * p.mass;
           forceX += windXForce;
           forceY += windYForce;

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
      // PROCEDURAL CHINESE ARTISTIC SCENERY ELEMENTS
      // ==========================================
      {
        // ------------------------------------------
        // CHAPTER 1 (土/宫): Primal Palace, Layered Mountains, Waving Banner
        // ------------------------------------------
        if (currentMovement === 1) {
          ctx.save();
          // Draw 2-layered very soft and pale traditional Chinese ochre (土色) background mountain washes
          const mountainLayers = [
            { fill: "rgba(165, 142, 115, 0.025)", yOffset: -90, wave: 0.3 },
            { fill: "rgba(150, 130, 105, 0.045)", yOffset: -20, wave: 0.5 }
          ];

          mountainLayers.forEach((layer) => {
            ctx.fillStyle = layer.fill;
            ctx.beginPath();
            ctx.moveTo(0, centerY + layer.yOffset);
            
            const p1 = cw * 0.25;
            const p2 = cw * 0.65;
            ctx.bezierCurveTo(
              p1, centerY + layer.yOffset - 110 * layer.wave,
              p2, centerY + layer.yOffset - 60 * layer.wave,
              cw, centerY + layer.yOffset - 30 * layer.wave
            );
            ctx.lineTo(cw, ch);
            ctx.lineTo(0, ch);
            ctx.closePath();
            ctx.fill();
          });

          // Draw winding traditional Chinese hand-painted mountain path/road (蜿蜒的山路) leading down from palace steps
          ctx.save();
          const getRoadPath = (t: number) => {
             // Much wider winding sinusoidal path (弯度加大) with increasing amplitude towards the foreground (perspective swing)
             const x = cw * (0.5 - 0.25 * Math.sin(t * Math.PI * 2.45) * (0.3 + 0.7 * t));
             const y = centerY - 10 + t * (ch - centerY + 30); // Extends from palace steps down beyond screen bottom
             const width = 12 + t * 42; // Significantly wider path for realistic majestic feel
             return { x, y, width };
          };

          // Draw spectacular traditional mountain scenery on the left side (左下侧写意孤亭、青绿叠山与迎客松林群落)
          const drawLeftInkScenery = () => {
             ctx.save();
             
             // 1. Draw three layered green-blue/ochre ink hills (写意青绿山丘) on the Left
             const drawInkHill = (hx: number, hy: number, hw: number, hh: number, color1: string, color2: string) => {
                ctx.save();
                const hillGrad = ctx.createLinearGradient(hx - hw * 0.5, hy, hx + hw * 0.5, hy + hh);
                hillGrad.addColorStop(0, color1);
                hillGrad.addColorStop(1, color2);
                
                ctx.fillStyle = hillGrad;
                ctx.beginPath();
                ctx.moveTo(hx - hw * 0.5, hy + hh);
                ctx.bezierCurveTo(
                   hx - hw * 0.25, hy - hh * 0.15,
                   hx, hy - hh * 0.35,
                   hx + hw * 0.5, hy + hh
                );
                ctx.closePath();
                ctx.fill();
                
                // Fine brush strokes for outline
                ctx.strokeStyle = "rgba(42, 32, 22, 0.22)";
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(hx - hw * 0.5, hy + hh);
                ctx.bezierCurveTo(
                   hx - hw * 0.25, hy - hh * 0.15,
                   hx, hy - hh * 0.35,
                   hx + hw * 0.5, hy + hh
                );
                ctx.stroke();
                ctx.restore();
             };

             // Left Background Mountain Wash
             drawInkHill(cw * 0.14, centerY + 60, cw * 0.40, 150, "rgba(202, 179, 147, 0.45)", "rgba(185, 162, 130, 0.45)");
             // Left Midground Mountain Wash
             drawInkHill(cw * 0.26, centerY + 120, cw * 0.36, 170, "rgba(168, 131, 88, 0.6)", "rgba(155, 128, 92, 0.65)");
             // Left Foreground Rock Wash
             drawInkHill(cw * 0.08, centerY + 180, cw * 0.32, 200, "rgba(108, 82, 51, 0.75)", "rgba(92, 70, 43, 0.75)");

             // 2. Draw a beautiful, classically detailed Chinese Hermit Pavilion (写意高山孤亭) nestled atop the midground hill
             const pavX = cw * 0.18;
             const pavY = centerY + 105;
             ctx.save();
             ctx.translate(pavX, pavY);
             
             // Base / Slate foundation
             ctx.fillStyle = "rgba(68, 50, 35, 0.85)";
             ctx.fillRect(-14, 0, 28, 4);
             
             // Wooden pillars (立柱)
             ctx.strokeStyle = "#4e321b";
             ctx.lineWidth = 1.5;
             ctx.beginPath();
             ctx.moveTo(-10, 0); ctx.lineTo(-10, -14);
             ctx.moveTo(-4, 0); ctx.lineTo(-4, -14);
             ctx.moveTo(4, 0); ctx.lineTo(4, -14);
             ctx.moveTo(10, 0); ctx.lineTo(10, -14);
             ctx.stroke();
             
             // Inside fence / barrier (栏杆)
             ctx.strokeStyle = "rgba(130, 100, 80, 0.9)";
             ctx.lineWidth = 1.0;
             ctx.beginPath();
             ctx.moveTo(-11, -4); ctx.lineTo(11, -4);
             ctx.moveTo(-11, -2); ctx.lineTo(11, -2);
             ctx.stroke();
             
             // Sweeping traditional Chinese pagoda double-tiered upturned roof (飞檐两层瓦顶)
             ctx.fillStyle = "#2a1e14";
             ctx.strokeStyle = "rgba(226, 196, 144, 0.8)";
             ctx.lineWidth = 0.8;
             
             // Lower Roof
             ctx.beginPath();
             ctx.moveTo(-16, -14);
             ctx.quadraticCurveTo(-14, -16, 0, -16);
             ctx.quadraticCurveTo(14, -16, 16, -14);
             ctx.quadraticCurveTo(10, -18, 0, -18);
             ctx.quadraticCurveTo(-10, -18, -16, -14);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Upper Roof piece with beautiful upturned point (宝顶/飞檐)
             ctx.beginPath();
             ctx.moveTo(-12, -18);
             ctx.quadraticCurveTo(-10, -22, -14, -25); // Left sweeping upturned eave
             ctx.lineTo(0, -28);                        // Center peak
             ctx.lineTo(14, -25);                       // Right sweeping upturned eave
             ctx.quadraticCurveTo(10, -22, 12, -18);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Roof point (葫芦顶)
             ctx.beginPath();
             ctx.arc(0, -29, 1.8, 0, Math.PI*2);
             ctx.fill();
             
             ctx.restore();

             // 3. Draw a family of elegant Yellow Mountain welcoming pines (迎客松群) around the pavilion and hills
             const drawElegantPine = (px: number, py: number, scale: number, angle: number) => {
                ctx.save();
                ctx.translate(px, py);
                ctx.scale(scale, scale);
                ctx.rotate(angle);

                // Curved gnarly trunk
                ctx.strokeStyle = "rgba(78, 50, 27, 0.9)";
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.bezierCurveTo(-8, -10, -18, -25, -2, -35);
                ctx.stroke();

                // Supporting side branches reaching out to the right
                ctx.strokeStyle = "rgba(78, 50, 27, 0.85)";
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(-10, -18);
                ctx.quadraticCurveTo(-2, -22, 14, -18);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(-6, -28);
                ctx.quadraticCurveTo(8, -32, 22, -26);
                ctx.stroke();

                // Programmatic pine foliage clouds (绿松针团 - 黄金色系矢量设计)
                const drawCloud = (cx: number, cy: number, cr: number) => {
                   ctx.save();
                   ctx.fillStyle = "rgba(158, 120, 72, 0.88)";
                   ctx.beginPath();
                   ctx.arc(cx, cy, cr, 0, Math.PI * 2);
                   ctx.arc(cx - cr * 0.4, cy + cr * 0.1, cr * 0.8, 0, Math.PI * 2);
                   ctx.arc(cx + cr * 0.4, cy + cr * 0.1, cr * 0.8, 0, Math.PI * 2);
                   ctx.arc(cx, cy - cr * 0.3, cr * 0.9, 0, Math.PI * 2);
                   ctx.closePath();
                   ctx.fill();
                   ctx.restore();
                };

                drawCloud(-2, -35, 10);
                drawCloud(14, -18, 7.5);
                drawCloud(22, -26, 8.5);

                ctx.restore();
             };

             // Draw 3 beautiful pines at different heights and sides on the left
             drawElegantPine(cw * 0.10, centerY + 160, 1.35, 0.1);
             drawElegantPine(cw * 0.24, centerY + 220, 1.15, -0.05);
             drawElegantPine(cw * 0.15, centerY + 270, 1.5, -0.12);

             ctx.restore();
          };

          // Draw the beautiful left scenery backdrop
          drawLeftInkScenery();

          const pointsLeft: { x: number; y: number }[] = [];
          const pointsRight: { x: number; y: number }[] = [];
          const steps = 50;

          for (let i = 0; i <= steps; i++) {
             const t = i / steps;
             const p = getRoadPath(t);
             const dt = 0.005;
             const pNext = getRoadPath(Math.min(1.0, t + dt));
             const dx = pNext.x - p.x;
             const dy = pNext.y - p.y;
             const len = Math.sqrt(dx * dx + dy * dy);
             const nx = -dy / (len || 1.0);
             const ny = dx / (len || 1.0);

             pointsLeft.push({ x: p.x + nx * (p.width * 0.5), y: p.y + ny * (p.width * 0.5) });
             pointsRight.push({ x: p.x - nx * (p.width * 0.5), y: p.y - ny * (p.width * 0.5) });
          }

          // Fill road body with soft loess-wash gradient matching Chinese painting paper (Organic fade-out at both ends)
          ctx.beginPath();
          ctx.moveTo(pointsLeft[0].x, pointsLeft[0].y);
          for (let i = 1; i < pointsLeft.length; i++) {
             ctx.lineTo(pointsLeft[i].x, pointsLeft[i].y);
          }
          for (let i = pointsRight.length - 1; i >= 0; i--) {
             ctx.lineTo(pointsRight[i].x, pointsRight[i].y);
          }
          ctx.closePath();

          const roadGrad = ctx.createLinearGradient(cw * 0.5, centerY, cw * 0.5, ch);
          roadGrad.addColorStop(0, "rgba(227, 213, 190, 0.0)");    // Fades perfectly into the top steps
          roadGrad.addColorStop(0.18, "rgba(227, 213, 190, 0.5)"); // Warm loess clay
          roadGrad.addColorStop(0.5, "rgba(195, 172, 142, 0.65)");  // Earthy ochre midsection
          roadGrad.addColorStop(0.85, "rgba(165, 142, 115, 0.6)");  // Soft wash below
          roadGrad.addColorStop(1.0, "rgba(165, 142, 115, 0.0)");   // Fades out into the bottom edge of the artwork
          ctx.fillStyle = roadGrad;
          ctx.fill();

          // Draw double path outline with soft textured dual-layer ink-brush style
          const strokeLeftAndRight = (width: number, opacityMult: number) => {
             const borderGrad = ctx.createLinearGradient(cw * 0.5, centerY, cw * 0.5, ch);
             borderGrad.addColorStop(0, "rgba(108, 82, 51, 0.0)");      // Evaporates on the top end
             borderGrad.addColorStop(0.18, `rgba(108, 82, 51, ${0.45 * opacityMult})`);
             borderGrad.addColorStop(0.82, `rgba(92, 70, 43, ${0.45 * opacityMult})`);
             borderGrad.addColorStop(1.0, "rgba(92, 70, 43, 0.0)");     // Evaporates on the bottom end
             
             ctx.strokeStyle = borderGrad;
             ctx.lineWidth = width;
             
             ctx.beginPath();
             ctx.moveTo(pointsLeft[0].x, pointsLeft[0].y);
             for (let i = 1; i < pointsLeft.length; i++) {
                ctx.lineTo(pointsLeft[i].x, pointsLeft[i].y);
             }
             ctx.stroke();

             ctx.beginPath();
             ctx.moveTo(pointsRight[0].x, pointsRight[0].y);
             for (let i = 1; i < pointsRight.length; i++) {
                ctx.lineTo(pointsRight[i].x, pointsRight[i].y);
             }
             ctx.stroke();
          };

          // 1. Soft ink bleed / dry brush halo effect
          strokeLeftAndRight(4.8, 0.22);
          // 2. High-contrast crisp vector brush-hair core line
          strokeLeftAndRight(1.1, 0.85);

          // Draw traditional dark moss spots/grasses (苔点) along the road shoulders (frames the wide smooth path nicely)
          for (let i = 2; i < steps; i += 3) {
             const side = (i % 2 === 0);
             const pt = side ? pointsLeft[i] : pointsRight[i];
             const rSize = 1.0 + (i / steps) * 4.4; 

             ctx.save();
             ctx.translate(pt.x, pt.y);
             ctx.fillStyle = "rgba(42, 30, 20, 0.55)"; // Charcoal dry-ink rock dot
             ctx.beginPath();
             ctx.arc(0, 0, rSize, 0, Math.PI * 2);
             ctx.fill();

             // Add a touch of jade/green moss highlights for older stones
             if (i > 15 && i % 6 === 0) {
                ctx.fillStyle = "rgba(182, 142, 85, 0.65)"; // Golden-amber ochre wash
                ctx.beginPath();
                ctx.arc(-rSize * 0.3, -rSize * 0.3, rSize * 0.6, 0, Math.PI * 2);
                ctx.arc(rSize * 0.2, -rSize * 0.4, rSize * 0.5, 0, Math.PI * 2);
                ctx.fill();
             }
             ctx.restore();
          }

          // Draw 3 miniature programmatic Yellow Mountain Pines (写意黄山松) flanking the path
          const pineIndices = [12, 28, 44];
          pineIndices.forEach((index, pIdx) => {
             const p = getRoadPath(index / steps);
             const sideSign = (pIdx % 2 === 0) ? -1 : 1; 
             const treeX = p.x + sideSign * (p.width * 0.75 + 6 + pIdx * 5);
             const treeY = p.y;
             const scale = 0.35 + (index / steps) * 0.75;

             ctx.save();
             ctx.translate(treeX, treeY);
             ctx.scale(scale, scale);

             // Curved trunk bending toward the path (welcoming gestural design)
             ctx.strokeStyle = "#4E321B";
             ctx.lineWidth = 1.8;
             ctx.beginPath();
             ctx.moveTo(0, 0);
             ctx.bezierCurveTo(-sideSign * 6, -6, -sideSign * 10, -16, -sideSign * 4, -22);
             ctx.stroke();

             // Pine foliage/clumps
             const drawFoliageCloud = (bx: number, by: number) => {
                ctx.save();
                ctx.translate(bx, by);
                ctx.fillStyle = "rgba(152, 118, 75, 0.88)"; // Warm golden-ochre pine hue
                ctx.beginPath();
                ctx.arc(-4, -2, 6, 0, Math.PI * 2);
                ctx.arc(3, -3, 5, 0, Math.PI * 2);
                ctx.arc(0, -6, 5.5, 0, Math.PI * 2);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
             };

             drawFoliageCloud(-sideSign * 4, -22);
             drawFoliageCloud(-sideSign * 8, -14);
             ctx.restore();
          });

          ctx.restore();

          // Primal Palace (元宫殿) - Centered precisely and styled beautifully in elegant ochre golden tones
          ctx.save();
          const pScale = 1.4; // Make the central palace larger
          ctx.translate(cw * 0.5, centerY);
          ctx.scale(pScale, pScale);

          const px = 0;
          const py = -56; // Position precisely on the line

          // 1. Triple base stone platform steps (Classical imperial loess golden sandstone base)
          ctx.fillStyle = "#E3D5BE"; // Warm loess clay gold sandstone
          ctx.strokeStyle = "#AA9370"; // Fine clay-brown border lines
          ctx.lineWidth = 0.8;
          
          // Bottom foundation slab
          ctx.fillRect(px - 78, py + 48, 156, 8);
          ctx.strokeRect(px - 78, py + 48, 156, 8);
          // Mid foundation slab
          ctx.fillRect(px - 72, py + 41, 144, 7);
          ctx.strokeRect(px - 72, py + 41, 144, 7);
          
          // Step details in center (representing the royal path / stone steps)
          ctx.fillStyle = "#C8B192";
          ctx.fillRect(px - 14, py + 41, 28, 15);
          ctx.strokeRect(px - 14, py + 41, 28, 15);
          
          // Fine hand-rail post shadows (sculpted warm bronze post styling)
          ctx.fillStyle = "#785E42";
          ctx.fillRect(px - 48, py + 39, 2, 9);
          ctx.fillRect(px + 46, py + 39, 2, 9);

          // 2. Tier 1 (Lower Hall) Backing walls
          // The wall is deep warm mahogany with soft warm amber paper-white window lattices
          const t1Y = py + 17;
          const t1H = 24;
          const t1W = 126;
          
          // Background wood fill
          ctx.fillStyle = "#442E1B"; // Deep dark mahogany wood tone
          ctx.fillRect(px - t1W / 2, t1Y, t1W, t1H);
          
          // Left and Right cream window screens (窗格格子背景 - warm parchment gold)
          ctx.fillStyle = "#F5EAD4"; 
          ctx.fillRect(px - 58, t1Y + 3, 34, 16);
          ctx.fillRect(px + 24, t1Y + 3, 34, 16);
          
          // Inner grid lines for windows (fine dark chestnut timber lines)
          ctx.strokeStyle = "#4E351F";
          ctx.lineWidth = 0.6;
          for (let o = 0; o < 3; o++) {
             // vertical lines for windows
              const wxL = px - 58 + o * 11 + 6;
              ctx.beginPath(); ctx.moveTo(wxL, t1Y + 3); ctx.lineTo(wxL, t1Y + 19); ctx.stroke();
              const wxR = px + 24 + o * 11 + 6;
              ctx.beginPath(); ctx.moveTo(wxR, t1Y + 3); ctx.lineTo(wxR, t1Y + 19); ctx.stroke();
          }
          // Horizontal line
          ctx.beginPath(); ctx.moveTo(px - 58, t1Y + 11); ctx.lineTo(px - 24, t1Y + 11); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 24, t1Y + 11); ctx.lineTo(px + 58, t1Y + 11); ctx.stroke();

          // Central ceremonial doors
          ctx.fillStyle = "#1A0D04"; // Deep rich dark-brown timber shadow door recess
          ctx.fillRect(px - 18, t1Y + 2, 36, 22);
          
          // Door frames
          ctx.strokeStyle = "#5C3E25";
          ctx.lineWidth = 1.0;
          ctx.strokeRect(px - 18, t1Y + 2, 36, 22);
          // Split doors
          ctx.beginPath();
          ctx.moveTo(px, t1Y + 2); ctx.lineTo(px, t1Y + 24);
          ctx.moveTo(px - 9, t1Y + 2); ctx.lineTo(px - 9, t1Y + 24);
          ctx.moveTo(px + 9, t1Y + 2); ctx.lineTo(px + 9, t1Y + 24);
          ctx.stroke();

          // Columns (Stately hand-polished warm red-brown pillars standing in front of the wall)
          ctx.fillStyle = "#70482B";
          const colXCoords = [-62, -44, -26, -18, 18, 26, 44, 62];
          colXCoords.forEach(cx => {
              ctx.fillRect(px + cx - 2, t1Y, 4, t1H + 1);
          });

          // 3. Decorative Bracket/Paint Band (Imperial gold and clay decorative horizontal band)
          ctx.fillStyle = "#9C764E"; // Warm gold ochre band
          ctx.fillRect(px - 62, t1Y - 2, 124, 4);
          
          // Decorative brackets details (alternating pure pale white gold highlight dots)
          ctx.fillStyle = "#F9ECDF";
          for (let d = -60; d <= 60; d += 6) {
             ctx.fillRect(px + d - 1, t1Y - 1.5, 2, 1.5);
          }

          // 4. Tier 1 Lower Eaves (Sweeping tiled roof in elegant traditional imperial ochre glaze)
          // Draw underside deep shadow
          ctx.fillStyle = "#2D1D10";
          ctx.beginPath();
          ctx.moveTo(px - 76, t1Y - 2);
          ctx.quadraticCurveTo(px - 40, t1Y - 5, px, t1Y - 6);
          ctx.quadraticCurveTo(px + 40, t1Y - 5, px + 76, t1Y - 2);
          ctx.lineTo(px + 73, t1Y);
          ctx.quadraticCurveTo(px, t1Y - 3, px - 73, t1Y);
          ctx.closePath();
          ctx.fill();

          // Draw yellow-ochre glazed tile mass
          ctx.fillStyle = "#8F6E45"; // Imperial ochre glazed roof tiles
          ctx.beginPath();
          ctx.moveTo(px - 78, t1Y - 5); // swept up tip left
          ctx.quadraticCurveTo(px - 40, t1Y - 3, px - 35, t1Y - 7);
          ctx.lineTo(px + 35, t1Y - 7);
          ctx.quadraticCurveTo(px + 40, t1Y - 3, px + 78, t1Y - 5); // swept up tip right
          ctx.lineTo(px + 62, t1Y - 2); 
          ctx.quadraticCurveTo(px, t1Y - 3, px - 62, t1Y - 2);
          ctx.closePath();
          ctx.fill();

          // Draw vertical tile ridge details
          ctx.strokeStyle = "#4F3A22";
          ctx.lineWidth = 0.5;
          for (let rx = -58; rx <= 58; rx += 4) {
             // Map curve of the roof
             const roofOffsetFactor = Math.abs(rx) / 58;
             const ryStart = t1Y - 2 - (roofOffsetFactor * 1.5);
             const ryEnd = t1Y - 6 - (roofOffsetFactor * 1.0);
             ctx.beginPath();
             ctx.moveTo(px + rx, ryStart);
             ctx.lineTo(px + rx * 0.9, ryEnd);
             ctx.stroke();
          }

          // 5. Tier 2 Upper Sanctuary (Background walls and grid)
          const t2Y = py - 4;
          const t2H = 15;
          const t2W = 84;
          
          ctx.fillStyle = "#EAD7AF"; // Golden yellow-cream warm paper background
          ctx.fillRect(px - t2W / 2, t2Y, t2W, t2H);
          
          // Red-brown grids representing timber framing of Chinese palace
          ctx.strokeStyle = "#70482B";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(px - t2W / 2, t2Y, t2W, t2H);
          
          // Vertical columns for upper sanctuary
          const upperCols = [-32, -18, -4, 4, 18, 32];
          ctx.fillStyle = "#70482B";
          upperCols.forEach(cx => {
              ctx.fillRect(px + cx - 1.5, t2Y, 3, t2H);
          });
          
          // Horizontal framing beam
          ctx.beginPath();
          ctx.moveTo(px - t2W / 2, t2Y + t2H * 0.45);
          ctx.lineTo(px + t2W / 2, t2Y + t2H * 0.45);
          ctx.stroke();

          // Row of bracket teeth (Dougong) under the upper eaves
          ctx.fillStyle = "#4F3A22";
          for (let b = -40; b <= 40; b += 5) {
             ctx.fillRect(px + b - 1.5, t2Y - 3, 3, 3);
          }

          // 6. Upper Main Roof (Large yellow-gold double curved roof)
          // Eaves sweep
          const rY = py - 6; // Sitting right on top of upper tier
          
          // Underside shadow shape (deep warm bronze-black)
          ctx.fillStyle = "#1C0F05";
          ctx.beginPath();
          ctx.moveTo(px - 58, rY);
          ctx.quadraticCurveTo(px - 30, rY - 6, px, rY - 8);
          ctx.quadraticCurveTo(px + 30, rY - 6, px + 58, rY);
          ctx.lineTo(px + 40, rY + 1);
          ctx.quadraticCurveTo(px, rY - 2, px - 40, rY + 1);
          ctx.closePath();
          ctx.fill();

          // Base of roof (beautiful imperial glazed sand-gold)
          ctx.fillStyle = "#BFA276"; 
          ctx.beginPath();
          ctx.moveTo(px - 63, rY - 5); // High sweeping tip left
          ctx.quadraticCurveTo(px - 25, rY - 1, px - 24, rY - 12); // main left hip curve
          ctx.lineTo(px + 24, rY - 12); // top flat ridge
          ctx.quadraticCurveTo(px + 25, rY - 1, px + 63, rY - 5); // High sweeping tip right
          ctx.quadraticCurveTo(px, rY + 2, px - 63, rY - 5);
          ctx.closePath();
          ctx.fill();

          // Draw the beautiful sunshine-gold highlight reflection on top section of roof
          ctx.fillStyle = "#DFC79B"; 
          ctx.beginPath();
          ctx.moveTo(px - 24, rY - 12);
          ctx.lineTo(px + 24, rY - 12);
          ctx.quadraticCurveTo(px + 24, rY - 4, px + 44, rY - 2);
          ctx.quadraticCurveTo(px, rY + 1, px - 44, rY - 2);
          ctx.quadraticCurveTo(px - 24, rY - 4, px - 24, rY - 12);
          ctx.closePath();
          ctx.fill();

          // Flat ridge on top (roof ridge bar in matching gold)
          ctx.fillStyle = "#AC8D5D";
          ctx.fillRect(px - 24, rY - 14, 48, 2.5);
          ctx.strokeStyle = "#4D3A22";
          ctx.strokeRect(px - 24, rY - 14, 48, 2.5);

          // Horn ornaments at ridge ends (sculpted bronze horns)
          ctx.fillStyle = "#6B5135";
          ctx.beginPath();
          ctx.moveTo(px - 25, rY - 14); ctx.quadraticCurveTo(px - 27, rY - 17, px - 25, rY - 19); ctx.lineTo(px - 23, rY - 13); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(px + 25, rY - 14); ctx.quadraticCurveTo(px + 27, rY - 17, px + 25, rY - 19); ctx.lineTo(px + 23, rY - 13); ctx.fill();

          // Ridge lines on the main sweeping roof (vertical tile ridges in soft brown)
          ctx.strokeStyle = "rgba(77, 58, 34, 0.45)";
          ctx.lineWidth = 0.5;
          for (let rx = -44; rx <= 44; rx += 4) {
             const factor = Math.abs(rx) / 44;
             // starting from top ridge or hip line
             const isCenter = Math.abs(rx) <= 22;
             const startX = isCenter ? rx : (rx > 0 ? 24 + (rx - 24) * 0.1 : -24 + (rx + 24) * 0.1);
             const startY = isCenter ? rY - 12 : rY - 12 + (factor * 3);
             const rOffset = Math.sin(factor * Math.PI * 0.5) * 4;
             const endY = rY - 2 + rOffset;
             
             ctx.beginPath();
             ctx.moveTo(px + startX, startY);
             ctx.lineTo(px + rx, endY);
             ctx.stroke();
          }

          // Flag/Banner (红缨旗子) - Mounted on the right side of the palace, waving elegantly 
          const flagX = px + 155; // Move further to the right
          const flagY = -80; // flagY + 80 = 0 (on the axis line)
          const windSway = Math.sin(state.phase * 1.8) * 8;

          // Spear point banner post (sculpted bronze post)
          ctx.strokeStyle = "#5C442D";
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(flagX, flagY + 80);
          ctx.lineTo(flagX, flagY - 35);
          ctx.stroke();

          // Spearhead on flag staff (silver-blue metallic arrow shape with fine golden ring)
          ctx.fillStyle = "#8FA4B5"; // metallic silver-blue tip
          ctx.strokeStyle = "#3A4B56";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(flagX - 4, flagY - 35);
          ctx.lineTo(flagX, flagY - 48);
          ctx.lineTo(flagX + 4, flagY - 35);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Golden collar below spearhead
          ctx.fillStyle = "#D4AF37";
          ctx.fillRect(flagX - 2.5, flagY - 35, 5, 3);

          // Waving flagpole strap/golden ribbon draping over the top edge
          ctx.strokeStyle = "#D2B030";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(flagX, flagY - 32);
          ctx.bezierCurveTo(flagX + 15, flagY - 33, flagX + 35, flagY - 20 + windSway * 0.4, flagX + 50, flagY - 12 + windSway * 0.5);
          ctx.stroke();

          // We'll draw the jagged red border background first, slightly shifted outwards, to create a serrated border edge
          ctx.fillStyle = "rgba(151, 34, 28, 0.95)"; // Traditional lacquer dark crimson of Image 1
          ctx.beginPath();
          ctx.moveTo(flagX, flagY - 30);
          
          // Top edge with jagged serrations
          for (let step = 0; step <= 45; step += 3) {
            const ratio = step / 45;
            const xOffset = step;
            const ySway = Math.sin(state.phase * 1.8 + ratio * Math.PI) * 4;
            const yOffset = -29 + ratio * 4 + ySway;
            const serration = (step % 6 === 0) ? -2.5 : 0.5;
            ctx.lineTo(flagX + xOffset, flagY + yOffset + serration);
          }
          
          // Right edge (serrated)
          const rxPeak = flagX + 45;
          const ryTopRed = flagY - 25 + Math.sin(state.phase * 1.8 + Math.PI) * 4;
          const ryBottomRed = flagY + 11 + Math.sin(state.phase * 1.8) * 4;
          for (let step = 0; step <= 36; step += 3) {
            const ratio = step / 36;
            const currY = ryTopRed + ratio * (ryBottomRed - ryTopRed);
            const xSway = Math.sin(state.phase * 1.5 + ratio * Math.PI) * 3;
            const serration = (step % 6 === 0) ? 2.5 : -0.5;
            ctx.lineTo(rxPeak + xSway + serration, currY);
          }

          // Bottom edge (serrated) back to pole
          for (let step = 45; step >= 0; step -= 3) {
            const ratio = step / 45;
            const xOffset = step;
            const ySway = Math.sin(state.phase * 1.8 + ratio * Math.PI) * 4;
            const yOffset = 11 - (1 - ratio) * 2 + ySway;
            const serration = (step % 6 === 0) ? 2.5 : -0.5;
            ctx.lineTo(flagX + xOffset, flagY + yOffset + serration);
          }
          
          ctx.lineTo(flagX, flagY + 12);
          ctx.closePath();
          ctx.fill();

          // Now draw the GOLDEN-YELLOW main fabric inside (slightly smaller than red border)
          ctx.fillStyle = "rgba(215, 178, 72, 0.96)"; // beautiful ochre gold fabric
          ctx.strokeStyle = "rgba(141, 108, 42, 0.45)"; // fabric fold shadows
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(flagX + 1.5, flagY - 27);
          
          // Top inner curving
          for (let step = 1; step <= 43; step += 2) {
            const ratio = step / 43;
            const ySway = Math.sin(state.phase * 1.8 + ratio * Math.PI) * 4;
            const yOffset = -26.5 + ratio * 4 + ySway;
            ctx.lineTo(flagX + step, flagY + yOffset);
          }
          // Right inner curving
          const rxPeakInner = flagX + 43;
          const ryTopGold = flagY - 22.5 + Math.sin(state.phase * 1.8 + Math.PI) * 4;
          const ryBottomGold = flagY + 8.5 + Math.sin(state.phase * 1.8) * 4;
          for (let step = 0; step <= 31; step += 2) {
            const ratio = step / 31;
            const currY = ryTopGold + ratio * (ryBottomGold - ryTopGold);
            const xSway = Math.sin(state.phase * 1.5 + ratio * Math.PI) * 3;
            ctx.lineTo(rxPeakInner + xSway, currY);
          }
          // Bottom inner curving
          for (let step = 43; step >= 1.5; step -= 2) {
            const ratio = step / 43;
            const ySway = Math.sin(state.phase * 1.8 + ratio * Math.PI) * 4;
            const yOffset = 8.5 - (1 - ratio) * 2 + ySway;
            ctx.lineTo(flagX + step, flagY + yOffset);
          }
          ctx.lineTo(flagX + 1.5, flagY + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Add wash texturing to gold fabric
          const fGrad = ctx.createLinearGradient(flagX, flagY, flagX + 45, flagY);
          fGrad.addColorStop(0, "rgba(255, 255, 255, 0.15)");
          fGrad.addColorStop(0.5, "rgba(0, 0, 0, 0.05)");
          fGrad.addColorStop(1.0, "rgba(0, 0, 0, 0.15)");
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.moveTo(flagX + 1.5, flagY - 27);
          for (let step = 1; step <= 43; step += 2) {
            const ratio = step / 43;
            const ySway = Math.sin(state.phase * 1.8 + ratio * Math.PI) * 4;
            ctx.lineTo(flagX + step, flagY - 26.5 + ratio * 4 + ySway);
          }
          ctx.lineTo(flagX + 43, flagY + 8.5);
          ctx.lineTo(flagX + 1.5, flagY + 9);
          ctx.closePath();
          ctx.fill();

          // Spearhead dynamic tassels (crimson tassels)
          ctx.fillStyle = "rgba(181, 44, 36, 0.95)";
          ctx.beginPath();
          ctx.arc(flagX, flagY - 33, 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore(); // Context for scale/translate of palace
          ctx.restore(); // Original context for movement 1
        }

        // ------------------------------------------
        // CHAPTER 2 (金/商): Bronze Vessels (Ding), Chime Bells Rack, Spears - Aligned cleanly on a single line
        // ------------------------------------------
        if (currentMovement === 2) {
          ctx.save();
          
          if (!state.bellsPhysics || state.bellsPhysics.length === 0) {
            state.bellsPhysics = Array.from({ length: 13 }, () => ({
              angle: 0,
              angularVel: 0,
              verticalDisp: 0,
              verticalVel: 0,
            }));
          }

          // Update physics simulation with spring-mass-damper and music excitation
          state.bellsPhysics.forEach((bellPhys, i) => {
            const isLowerTier = i >= 7;
            // Stiffness coefficient: smaller bells (higher pitch) have stiffer spring response (faster oscillation)
            const springK = isLowerTier ? 0.045 : 0.095;
            // Physical damping rate: higher damping for lighter small bells
            const dampingC = isLowerTier ? 0.015 : 0.022;
            const mass = isLowerTier ? 2.5 : 1.0;
            
            const bellPhaseShift = isLowerTier ? (i - 7) * 0.8 + 4.0 : i * 0.65;
            const excitationFreq = isLowerTier ? 4.5 : 6.0;
            
            // Torque injected when mid frequency energy is active (midPulse)
            const pushTorque = Math.cos(state.phase * excitationFreq + bellPhaseShift) * (state.midPulse * 0.035); 
            
            // Standard equation of motion with torsional spring and damping: T_net = -k*theta - c*omega + T_ext
            const angularAcc = (-springK * bellPhys.angle - dampingC * bellPhys.angularVel + pushTorque) / mass;
            bellPhys.angularVel += angularAcc;
            bellPhys.angle += bellPhys.angularVel;
            
            // Vertical vibrational bounce
            const verticalK = isLowerTier ? 0.12 : 0.22;
            const verticalC = isLowerTier ? 0.03 : 0.055;
            const pushVertForce = Math.sin(state.phase * (excitationFreq * 1.8) + bellPhaseShift) * (state.midPulse * 0.85);
            
            const verticalAcc = (-verticalK * bellPhys.verticalDisp - verticalC * bellPhys.verticalVel + pushVertForce) / mass;
            bellPhys.verticalVel += verticalAcc;
            bellPhys.verticalDisp += bellPhys.verticalVel;
            
            // Safeguard limits to prevent physics simulation destabilization
            bellPhys.angle = Math.max(-0.45, Math.min(0.45, bellPhys.angle));
            bellPhys.verticalDisp = Math.max(-15, Math.min(15, bellPhys.verticalDisp));
          });

          // Establish a clean, shared horizontal alignment axis to coordinate spacing
          const groundY = centerY + 90;
          
          // Draw a soft ink brush floor line to guide the eye
          ctx.strokeStyle = "rgba(18, 18, 18, 0.15)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cw * 0.1, groundY + 12);
          ctx.lineTo(cw * 0.9, groundY + 12);
          ctx.stroke();

          // ------------------------------------------
          // 2A. ENRICHED BRONZE CHIME BELLS (编钟再丰富一点) - Left side, aligned on ground
          // ------------------------------------------
          const rackX = cw * 0.12;
          const rackWidth = 330;
          const rackHeight = 145; // Grand posture matching reference image height
          const rackY = groundY - rackHeight;
          
          ctx.save();
          
          // Setup elegant dark bronze and steel-teal gradients
          const frameGrad = ctx.createLinearGradient(rackX, 0, rackX + rackWidth, 0);
          frameGrad.addColorStop(0, "#1c120c");    // Dark mahogany bronze base
          frameGrad.addColorStop(0.5, "#2d1e15");  // Warm metallic core
          frameGrad.addColorStop(1.0, "#140d09");  // Dark shade edge

          const goldStroke = "rgba(219, 180, 32, 0.95)";
          
          // 2A-a. THE ROYAL TWIN-DRAGON TOP CREST (双龙戏珠顶冠饰) - Symmetrical curving dragon/beast decorations on top beam
          ctx.save();
          ctx.strokeStyle = goldStroke;
          ctx.fillStyle = "rgba(219, 180, 32, 0.15)";
          ctx.lineWidth = 1.2;
          const rackCenterX = rackX + rackWidth / 2;
          
          // Central flaming pearl
          ctx.beginPath();
          ctx.arc(rackCenterX, rackY - 14, 5, 0, Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          ctx.fillStyle = "rgba(185, 45, 40, 0.85)";
          ctx.beginPath();
          ctx.arc(rackCenterX, rackY - 14, 2, 0, Math.PI * 2);
          ctx.fill();
          
          // Left Dragon / Phoenix scroll
          ctx.beginPath();
          ctx.moveTo(rackCenterX - 8, rackY - 3);
          ctx.bezierCurveTo(rackCenterX - 25, rackY - 22, rackCenterX - 45, rackY - 10, rackCenterX - 65, rackY - 18);
          ctx.quadraticCurveTo(rackCenterX - 85, rackY - 26, rackCenterX - 110, rackY - 8);
          ctx.quadraticCurveTo(rackCenterX - 75, rackY - 4, rackCenterX - 45, rackY - 12);
          ctx.quadraticCurveTo(rackCenterX - 25, rackY - 10, rackCenterX - 8, rackY - 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          // Right Dragon / Phoenix scroll (symmetrical)
          ctx.beginPath();
          ctx.moveTo(rackCenterX + 8, rackY - 3);
          ctx.bezierCurveTo(rackCenterX + 25, rackY - 22, rackCenterX + 45, rackY - 10, rackCenterX + 65, rackY - 18);
          ctx.quadraticCurveTo(rackCenterX + 85, rackY - 26, rackCenterX + 110, rackY - 8);
          ctx.quadraticCurveTo(rackCenterX + 75, rackY - 4, rackCenterX + 45, rackY - 12);
          ctx.quadraticCurveTo(rackCenterX + 25, rackY - 10, rackCenterX + 8, rackY - 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 2A-b. BEAST-HEAD OUTLETS ON BEAMS (双侧龙头/兽首出廓饰)
          ctx.save();
          ctx.fillStyle = frameGrad;
          ctx.strokeStyle = goldStroke;
          ctx.lineWidth = 1.0;
          
          // Top Beam Left Beast Head
          ctx.beginPath();
          ctx.moveTo(rackX - 10, rackY - 4);
          ctx.quadraticCurveTo(rackX - 25, rackY - 12, rackX - 32, rackY);
          ctx.quadraticCurveTo(rackX - 24, rackY + 12, rackX - 10, rackY + 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Top Beam Right Beast Head
          ctx.beginPath();
          ctx.moveTo(rackX + rackWidth + 10, rackY - 4);
          ctx.quadraticCurveTo(rackX + rackWidth + 25, rackY - 12, rackX + rackWidth + 32, rackY);
          ctx.quadraticCurveTo(rackX + rackWidth + 24, rackY + 12, rackX + rackWidth + 10, rackY + 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Middle Beam Left Beast Head
          ctx.beginPath();
          ctx.moveTo(rackX - 5, rackY + 54);
          ctx.quadraticCurveTo(rackX - 18, rackY + 48, rackX - 24, rackY + 58);
          ctx.quadraticCurveTo(rackX - 16, rackY + 66, rackX - 5, rackY + 62);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Middle Beam Right Beast Head
          ctx.beginPath();
          ctx.moveTo(rackX + rackWidth + 5, rackY + 54);
          ctx.quadraticCurveTo(rackX + rackWidth + 18, rackY + 48, rackX + rackWidth + 24, rackY + 58);
          ctx.quadraticCurveTo(rackX + rackWidth + 16, rackY + 66, rackX + rackWidth + 5, rackY + 62);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 2A-c. HORIZONTAL SUPPORT BEAMS (横梁)
          ctx.strokeStyle = "rgba(18, 18, 18, 0.95)";
          
          // Top beam
          ctx.lineWidth = 6.0;
          ctx.beginPath();
          ctx.moveTo(rackX - 10, rackY + 2);
          ctx.lineTo(rackX + rackWidth + 10, rackY + 2);
          ctx.stroke();
          
          // Top beam gold inner border
          ctx.strokeStyle = "rgba(219, 180, 32, 0.8)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(rackX - 10, rackY + 2);
          ctx.lineTo(rackX + rackWidth + 10, rackY + 2);
          ctx.stroke();

          // Middle beam
          ctx.strokeStyle = "rgba(18, 18, 18, 0.95)";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(rackX - 5, rackY + 58);
          ctx.lineTo(rackX + rackWidth + 5, rackY + 58);
          ctx.stroke();

          // Middle beam gold inner border
          ctx.strokeStyle = "rgba(219, 180, 32, 0.7)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(rackX - 5, rackY + 58);
          ctx.lineTo(rackX + rackWidth + 5, rackY + 58);
          ctx.stroke();

          // 2A-d. SEVERE AND STATELY PILLARS WITH SCULPTED HUMAN FIGURES (人像铜柱立轴)
          // In reference image: Sculpted figures stand under beams to support the heavy frame
          const colLX = rackX + 35;
          const colRX = rackX + rackWidth - 35;
          
          const drawStatelyPillar = (px: number) => {
             ctx.save();
             
             // 1. Heavy circular foundation stand on ground (重型铜盘立座)
             ctx.fillStyle = "#161d1f";
             ctx.strokeStyle = goldStroke;
             ctx.lineWidth = 1.25;
             ctx.beginPath();
             ctx.ellipse(px, groundY + 12, 26, 7, 0, 0, Math.PI * 2);
             ctx.fill();
             ctx.stroke();
             
             ctx.fillStyle = "#293638";
             ctx.beginPath();
             ctx.ellipse(px, groundY + 10, 20, 5, 0, 0, Math.PI * 2);
             ctx.fill();
             
             // 2. Main vertical metal support column (铜立柱)
             ctx.strokeStyle = "rgba(18, 18, 18, 0.95)";
             ctx.lineWidth = 4.0;
             ctx.beginPath();
             ctx.moveTo(px, rackY + 2);
             ctx.lineTo(px, groundY + 10);
             ctx.stroke();
             
             ctx.strokeStyle = "rgba(219, 180, 32, 0.4)";
             ctx.lineWidth = 1.0;
             ctx.beginPath();
             ctx.moveTo(px - 1, rackY + 2);
             ctx.lineTo(px - 1, groundY + 10);
             ctx.stroke();
             
             // 3. Iconic Sculpted Bronze Standing Supporting Figure (立人托梁雕塑)
             const figHeight = 32;
             const figY = rackY + 100; // Positioned symmetrically in the lower section
             
             ctx.fillStyle = "#233133";
             ctx.strokeStyle = goldStroke;
             ctx.lineWidth = 0.8;
             
             // Head
             ctx.beginPath();
             ctx.arc(px, figY, 3.5, 0, Math.PI * 2);
             ctx.fill();
             ctx.stroke();
             
             // Stately Torso (gown/armor block)
             ctx.beginPath();
             ctx.moveTo(px - 4, figY + 3.5);
             ctx.lineTo(px + 4, figY + 3.5);
             ctx.lineTo(px + 6, figY + 20);
             ctx.lineTo(px - 6, figY + 20);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();
             
             // Symmetrical arms raised up straight holding/wedged to the middle beam
             ctx.strokeStyle = goldStroke;
             ctx.lineWidth = 1.2;
             ctx.beginPath();
             // Left arm
             ctx.moveTo(px - 4, figY + 7);
             ctx.quadraticCurveTo(px - 10, figY - 2, px - 6, rackY + 58);
             // Right arm
             ctx.moveTo(px + 4, figY + 7);
             ctx.quadraticCurveTo(px + 10, figY - 2, px + 6, rackY + 58);
             ctx.stroke();
             
             // Supportive lower legs or dress continuation down to the base
             ctx.fillStyle = "#101618";
             ctx.beginPath();
             ctx.moveTo(px - 5, figY + 20);
             ctx.lineTo(px + 5, figY + 20);
             ctx.lineTo(px + 3, figY + figHeight);
             ctx.lineTo(px - 3, figY + figHeight);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();
             
             ctx.restore();
          };

          drawStatelyPillar(colLX);
          drawStatelyPillar(colRX);

          // 2A-e. GENERATING DUAL-TIER TRADITIONAL BIANZHONG BELLS (双层十五音正统编钟)
          const bellConfigs: Array<{ x: number; y: number; len: number; size: number; label: string; phaseShift: number }> = [];
          const innerWidth = colRX - colLX;

          // Upper tier: 7 small bells suspended on Top beam
          for (let i = 0; i < 7; i++) {
             const bx = colLX + 18 + (i * (innerWidth - 36)) / 6;
             const size = 15.5 - i * 1.05; // Graduating small sizes
             bellConfigs.push({
                x: bx,
                y: rackY + 2,
                len: 22 + i * 1.5,
                size: size,
                label: ["宫", "商", "角", "清角", "徵", "羽", "变宫"][i],
                phaseShift: i * 0.65
             });
          }

          // Lower tier: 6 large bells suspended on Middle beam
          for (let i = 0; i < 6; i++) {
             const bx = colLX + 22 + (i * (innerWidth - 44)) / 5;
             const size = 23.5 - i * 1.5; // Graduating large sizes
             bellConfigs.push({
                x: bx,
                y: rackY + 58,
                len: 19 + i * 1.2,
                size: size,
                label: ["低宫", "低商", "低角", "低徵", "低羽", "倍低宫"][i],
                phaseShift: i * 0.8 + 4.0
             });
          }

          // Render each bell according to authentic archeological Bianzhong specifications
          bellConfigs.forEach((bell, idx) => {
             const bellPhys = state.bellsPhysics[idx] || { angle: 0, verticalDisp: 0 };
             const bellSway = bellPhys.angle;
             const verticalBounce = bellPhys.verticalDisp;
             const dynamicScale = 1.0 + state.midPulse * 0.12;
             
             ctx.save();
             ctx.translate(bell.x, bell.y + verticalBounce);
             ctx.rotate(bellSway);
             ctx.scale(dynamicScale, dynamicScale);

             // 1. Vivid vermilion red hanging suspension cord (朱漆朱角系绳)
             ctx.strokeStyle = "rgba(181, 44, 36, 0.95)"; // Rich crimson outline
             ctx.lineWidth = 1.8;
             ctx.beginPath();
             ctx.moveTo(0, 0);
             ctx.lineTo(0, bell.len);
             ctx.stroke();
             
             // Splicing tie ring / knot details
             ctx.fillStyle = "rgba(219, 180, 32, 0.95)";
             ctx.beginPath();
             ctx.arc(0, 2, 2.2, 0, Math.PI * 2);
             ctx.arc(0, bell.len - 1, 2.0, 0, Math.PI * 2);
             ctx.fill();

             // Setup bronze-metal dynamic reflection gradient
             const bY = bell.len;
             const bW = bell.size;
             const bH = bell.size * 1.35;
             const hH = bH * 0.32; // Yong handle height
             
             const bellGrad = ctx.createLinearGradient(-bW, 0, bW, 0);
             bellGrad.addColorStop(0, "#1c2527");    // Deep shadow indigo steel
             bellGrad.addColorStop(0.35, "#2f3f42"); // Warm bronze-teal highlight
             bellGrad.addColorStop(0.7, "#3e5256");  // Bright steel silver specular
             bellGrad.addColorStop(1.0, "#151b1c");  // Edge occlusion

             // 2. Standard suspension Column Handle (甬/yong)
             ctx.fillStyle = bellGrad;
             ctx.strokeStyle = goldStroke;
             ctx.lineWidth = 1.0;
             ctx.beginPath();
             ctx.rect(-bW * 0.15, bY, bW * 0.3, hH);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Handle collar band
             ctx.beginPath();
             ctx.moveTo(-bW * 0.15, bY + hH * 0.5);
             ctx.lineTo(bW * 0.15, bY + hH * 0.5);
             ctx.stroke();

             // 3. Authentic Bell Body with Crescent Arch bottom (钟体/铣于)
             ctx.fillStyle = bellGrad;
             ctx.strokeStyle = goldStroke;
             ctx.lineWidth = 1.15;
             ctx.beginPath();
             // Start top left shoulder at (bY + hH)
             ctx.moveTo(-bW * 0.72, bY + hH);
             ctx.lineTo(bW * 0.72, bY + hH); // Flat shoulder
             ctx.quadraticCurveTo(bW * 0.85, bY + hH + bH * 0.3, bW, bY + hH + bH); // Right outward sloped wall
             ctx.quadraticCurveTo(0, bY + hH + bH * 0.86, -bW, bY + hH + bH); // Dual-pointed concave crescent arch (正统铣于)
             ctx.quadraticCurveTo(-bW * 0.85, bY + hH + bH * 0.3, -bW * 0.72, bY + hH); // Left wall back up
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // 4. Stately center divider line engravings (钲/zheng)
             ctx.strokeStyle = "rgba(219, 180, 32, 0.75)";
             ctx.lineWidth = 0.8;
             ctx.strokeRect(-bW * 0.12, bY + hH + bH * 0.12, bW * 0.24, bH * 0.48);
             
             // 5. Symmetric Columns of Golden Protruding Studs (编钟钟乳/枚)
             // 3 rows x 3 columns on both Left and Right body faces
             ctx.fillStyle = goldStroke;
             for (let row = 0; row < 3; row++) {
                const sy = bY + hH + bH * (0.16 + row * 0.15);
                for (let col = 0; col < 3; col++) {
                   const gap = bW * (0.22 + col * 0.14);
                   // Left studs
                   ctx.beginPath();
                   ctx.arc(-gap, sy, 1.25, 0, Math.PI * 2);
                   ctx.fill();
                   
                   // Right studs
                   ctx.beginPath();
                   ctx.arc(gap, sy, 1.25, 0, Math.PI * 2);
                   ctx.fill();
                }
             }

             // 6. Beautiful Ancient Dragon-cloud Scroll Patterns (鼓部 潘螭云纹)
             ctx.strokeStyle = "rgba(219, 180, 32, 0.6)";
             ctx.lineWidth = 0.75;
             ctx.beginPath();
             // Left sweeping wind curl
             ctx.moveTo(-bW * 0.58, bY + hH + bH * 0.76);
             ctx.quadraticCurveTo(-bW * 0.3, bY + hH + bH * 0.69, -bW * 0.08, bY + hH + bH * 0.77);
             
             // Right sweeping wind curl
             ctx.moveTo(bW * 0.58, bY + hH + bH * 0.76);
             ctx.quadraticCurveTo(bW * 0.3, bY + hH + bH * 0.69, bW * 0.08, bY + hH + bH * 0.77);
             ctx.stroke();
             
             ctx.restore();
          });
          
          ctx.restore();

          // ------------------------------------------
          // 2B. MAJESTIC BRONZE DING VESSEL (青铜鼎) - Centered/Middle-Right, aligned on ground
          // ------------------------------------------
          const dx = cw * 0.54;
          const dy = groundY - 75; // Positioned elevated so that legs stand precisely on ground alignment level (groundY + 12)
          
          ctx.save();
          
          // Setup rich metallic cool-indigo-steel and dark charcoal gradients matching Chapter 2 color schemes
          const dingGrad = ctx.createLinearGradient(dx - 45, 0, dx + 45, 0);
          dingGrad.addColorStop(0, "#192224");    // Deep metallic slate transition
          dingGrad.addColorStop(0.35, "#253436"); // Dark cool iron-teal blue
          dingGrad.addColorStop(0.65, "#34494c"); // Elegant steel teal highlight
          dingGrad.addColorStop(1.0, "#141b1c");    // Edge occlusion shadow

          // 2B-a. Central Supportive Leg (Back perspective, drawn first to be positioned behind the cauldron belly)
          ctx.save();
          const shadowLegGrad = ctx.createLinearGradient(dx - 8, 0, dx + 8, 0);
          shadowLegGrad.addColorStop(0, "#0e1315");
          shadowLegGrad.addColorStop(1, "#182022");
          ctx.fillStyle = shadowLegGrad;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.4)"; // Softened gold outline for depth perception
          ctx.lineWidth = 1.0;
          
          ctx.beginPath();
          ctx.moveTo(dx - 6, dy + 52);
          ctx.quadraticCurveTo(dx - 5, dy + 70, dx - 8, groundY + 12);
          ctx.lineTo(dx + 8, groundY + 12);
          ctx.quadraticCurveTo(dx + 5, dy + 70, dx + 6, dy + 52);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 2B-b. Beautiful Symmetrical Upright Handles/Ears (鼎耳) - rising proudly from the rim
          // Left handle
          ctx.fillStyle = dingGrad;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.95)";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dx - 36, dy);
          ctx.quadraticCurveTo(dx - 38, dy - 18, dx - 37, dy - 28); // Straight vertical flare
          ctx.lineTo(dx - 24, dy - 28);
          ctx.quadraticCurveTo(dx - 25, dy - 18, dx - 26, dy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          // Left handle hollow negative space
          ctx.fillStyle = "#0c0d0e"; // Dark aesthetic background overlay
          ctx.beginPath();
          ctx.moveTo(dx - 31, dy - 4);
          ctx.lineTo(dx - 32, dy - 20);
          ctx.lineTo(dx - 28, dy - 20);
          ctx.lineTo(dx - 28, dy - 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Right handle
          ctx.fillStyle = dingGrad;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.95)";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dx + 36, dy);
          ctx.quadraticCurveTo(dx + 38, dy - 18, dx + 37, dy - 28);
          ctx.lineTo(dx + 24, dy - 28);
          ctx.quadraticCurveTo(dx + 25, dy - 18, dx + 26, dy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          
          // Right handle hollow negative space
          ctx.fillStyle = "#0c0d0e";
          ctx.beginPath();
          ctx.moveTo(dx + 31, dy - 4);
          ctx.lineTo(dx + 32, dy - 20);
          ctx.lineTo(dx + 28, dy - 20);
          ctx.lineTo(dx + 28, dy - 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 2B-c. Main Cauldron Bulbous Belly (Rounded heavy body)
          ctx.fillStyle = dingGrad;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.9)";
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(dx - 36, dy + 12); // Neck point left
          ctx.quadraticCurveTo(dx - 46, dy + 28, dx - 46, dy + 35); // Outward belly curves
          ctx.quadraticCurveTo(dx - 45, dy + 50, dx - 18, dy + 52); // Base joint left
          ctx.lineTo(dx + 18, dy + 52); // Base bottom flat
          ctx.quadraticCurveTo(dx + 45, dy + 50, dx + 46, dy + 35); // Right belly curve up
          ctx.quadraticCurveTo(dx + 46, dy + 28, dx + 36, dy + 12); // Back to neck right
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner rim hollow depth illusion
          ctx.fillStyle = "#0a0b0c";
          ctx.strokeStyle = "rgba(219, 180, 32, 0.75)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(dx, dy, 35, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Front neck-band collar
          ctx.fillStyle = dingGrad;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.9)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(dx - 37, dy);
          ctx.quadraticCurveTo(dx - 38, dy + 6, dx - 36, dy + 12);
          ctx.lineTo(dx + 36, dy + 12);
          ctx.quadraticCurveTo(dx + 38, dy + 6, dx + 37, dy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 2B-d. Heavy Symmetrical Front Legs (柱状蹄足) - standing sturdy and rooted
          // Left Front Leg
          ctx.save();
          const legGradL = ctx.createLinearGradient(dx - 38, 0, dx - 16, 0);
          legGradL.addColorStop(0, "#192224");
          legGradL.addColorStop(0.5, "#34494c");
          legGradL.addColorStop(1, "#141b1c");
          ctx.fillStyle = legGradL;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.9)";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dx - 32, dy + 45); // Emerge from the lower belly bulge
          ctx.quadraticCurveTo(dx - 35, dy + 62, dx - 35, dy + 70);
          ctx.quadraticCurveTo(dx - 36, groundY + 8, dx - 38, groundY + 12); // Foot flare
          ctx.lineTo(dx - 22, groundY + 12); // Flat hoof base
          ctx.quadraticCurveTo(dx - 24, groundY + 7, dx - 23, dy + 70);
          ctx.quadraticCurveTo(dx - 21, dy + 60, dx - 16, dy + 48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Left leg beast-mask thigh overlay decoration
          ctx.strokeStyle = "rgba(240, 240, 240, 0.35)";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(dx - 33, dy + 52);
          ctx.bezierCurveTo(dx - 31, dy + 52, dx - 28, dy + 56, dx - 28, dy + 62);
          ctx.stroke();
          
          // Hoof demarcation ring
          ctx.strokeStyle = "rgba(219, 180, 32, 0.8)";
          ctx.beginPath();
          ctx.moveTo(dx - 34, dy + 74);
          ctx.lineTo(dx - 24, dy + 74);
          ctx.stroke();
          ctx.restore();

          // Right Front Leg
          ctx.save();
          const legGradR = ctx.createLinearGradient(dx + 16, 0, dx + 38, 0);
          legGradR.addColorStop(0, "#141b1c");
          legGradR.addColorStop(0.5, "#34494c");
          legGradR.addColorStop(1, "#192224");
          ctx.fillStyle = legGradR;
          ctx.strokeStyle = "rgba(219, 180, 32, 0.9)";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(dx + 32, dy + 45);
          ctx.quadraticCurveTo(dx + 35, dy + 62, dx + 35, dy + 70);
          ctx.quadraticCurveTo(dx + 36, groundY + 8, dx + 38, groundY + 12);
          ctx.lineTo(dx + 22, groundY + 12);
          ctx.quadraticCurveTo(dx + 24, groundY + 7, dx + 23, dy + 70);
          ctx.quadraticCurveTo(dx + 21, dy + 60, dx + 16, dy + 48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Right leg beast-mask thigh overlay decoration
          ctx.strokeStyle = "rgba(240, 240, 240, 0.35)";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(dx + 33, dy + 52);
          ctx.bezierCurveTo(dx + 31, dy + 52, dx + 28, dy + 56, dx + 28, dy + 62);
          ctx.stroke();

          // Hoof demarcation ring
          ctx.strokeStyle = "rgba(219, 180, 32, 0.8)";
          ctx.beginPath();
          ctx.moveTo(dx + 34, dy + 74);
          ctx.lineTo(dx + 24, dy + 74);
          ctx.stroke();
          ctx.restore();

          // 2B-e. Beautiful Relief Flanges (扉棱) - Vertical dividing ridges
          ctx.fillStyle = "#304446";
          ctx.strokeStyle = "rgba(219, 180, 32, 1.0)";
          ctx.lineWidth = 0.95;
          
          // Midline raised split flange
          ctx.fillRect(dx - 1.5, dy + 12, 3, 40);
          ctx.strokeRect(dx - 1.5, dy + 12, 3, 40);
          
          // Notched teeth detailing along central flange
          ctx.strokeStyle = "rgba(219, 180, 32, 0.9)";
          for (let ny = dy + 16; ny <= dy + 48; ny += 8) {
             ctx.beginPath();
             ctx.moveTo(dx - 3.5, ny);
             ctx.lineTo(dx + 3.5, ny);
             ctx.stroke();
          }

          // Side ridge flanges
          ctx.strokeStyle = "rgba(219, 180, 32, 0.6)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(dx - 45, dy + 22);
          ctx.quadraticCurveTo(dx - 48, dy + 32, dx - 45, dy + 42);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(dx + 45, dy + 22);
          ctx.quadraticCurveTo(dx + 48, dy + 32, dx + 45, dy + 42);
          ctx.stroke();

          // 2B-f. Exquisite Traditional Taotie Beast Mask Line Engravings (饕餮纹)
          // Horizontal collar band decorative lines (回纹)
          ctx.fillStyle = "rgba(219, 180, 32, 0.08)";
          ctx.fillRect(dx - 34, dy + 14, 68, 8);
          ctx.strokeStyle = "rgba(219, 180, 32, 0.75)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          for (let ox = -30; ox <= 30; ox += 10) {
             if (ox === 0) continue;
             ctx.moveTo(dx + ox - 4, dy + 16);
             ctx.lineTo(dx + ox + 4, dy + 16);
             ctx.lineTo(dx + ox + 4, dy + 20);
             ctx.lineTo(dx + ox, dy + 20);
             ctx.lineTo(dx + ox, dy + 18);
          }
          ctx.stroke();

          // Detailed beast mask eyes on central belly
          ctx.fillStyle = "rgba(219, 180, 32, 0.95)";
          ctx.beginPath();
          ctx.arc(dx - 18, dy + 34, 3, 0, Math.PI * 2);
          ctx.arc(dx + 18, dy + 34, 3, 0, Math.PI * 2);
          ctx.fill();
          
          // Symmetric concentric eye ridges
          ctx.strokeStyle = "rgba(219, 180, 32, 0.85)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(dx - 18, dy + 34, 5, 0, Math.PI * 2);
          ctx.arc(dx + 18, dy + 34, 5, 0, Math.PI * 2);
          ctx.stroke();

          // Horn and Fang curls (兽角/饕餮云纹)
          ctx.beginPath();
          // Left sweeping horn
          ctx.moveTo(dx - 18, dy + 29);
          ctx.quadraticCurveTo(dx - 26, dy + 24, dx - 32, dy + 30);
          ctx.quadraticCurveTo(dx - 28, dy + 34, dx - 20, dy + 31);
          // Right sweeping horn
          ctx.moveTo(dx + 18, dy + 29);
          ctx.quadraticCurveTo(dx + 26, dy + 24, dx + 32, dy + 30);
          ctx.quadraticCurveTo(dx + 28, dy + 34, dx + 20, dy + 31);
          
          // Lower jaw framing fangs
          ctx.moveTo(dx - 18, dy + 39);
          ctx.quadraticCurveTo(dx - 28, dy + 41, dx - 22, dy + 46);
          ctx.moveTo(dx + 18, dy + 39);
          ctx.quadraticCurveTo(dx + 28, dy + 41, dx + 22, dy + 46);
          ctx.stroke();

          ctx.restore();

          // ------------------------------------------
          // 2C. CROSSED ANCIENT WEAPONS (交错兵器) - Right side, on a heavy stand aligned on ground
          // ------------------------------------------
          const wx = cw * 0.82;
          const wy = groundY - 45;
          
          ctx.save();
          // Draw weapon storage wooden base stand
          ctx.fillStyle = "rgba(18, 18, 18, 0.95)";
          ctx.fillRect(wx - 25, groundY - 4, 50, 16);
          ctx.fillRect(wx - 2, groundY - 44, 4, 40);
          ctx.strokeStyle = "rgba(18, 18, 18, 0.85)";
          ctx.strokeRect(wx - 15, groundY - 26, 30, 6);

          ctx.translate(wx, wy);
          ctx.strokeStyle = "rgba(18, 18, 18, 0.85)";
          ctx.lineWidth = 1.6;
          
          // Left crossed glaive spear (戈/矛)
          ctx.save();
          ctx.rotate(-Math.PI / 6 + Math.sin(state.phase * 0.4) * 0.04);
          ctx.beginPath();
          ctx.moveTo(0, 45);
          ctx.lineTo(0, -45);
          ctx.stroke();
          // Spearhead tip
          ctx.fillStyle = "rgba(18, 18, 18, 0.95)";
          ctx.beginPath();
          ctx.moveTo(-5, -45); ctx.lineTo(0, -62); ctx.lineTo(5, -45); ctx.closePath();
          ctx.fill();
          // Swirling crimson tassel (红缨)
          ctx.fillStyle = "rgba(185, 45, 40, 0.95)";
          ctx.beginPath();
          ctx.arc(0, -41, 4.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Right crossed battle halberd (戟)
          ctx.save();
          ctx.rotate(Math.PI / 6 - Math.sin(state.phase * 0.4) * 0.04);
          ctx.beginPath();
          ctx.moveTo(0, 45);
          ctx.lineTo(0, -45);
          ctx.stroke();
          // Halberd head
          ctx.fillStyle = "rgba(18, 18, 18, 0.95)";
          ctx.beginPath();
          ctx.moveTo(-5, -45); ctx.lineTo(0, -62); ctx.lineTo(5, -45); ctx.closePath();
          ctx.fill();
          // Crescent side blade profile (戟之侧刃)
          ctx.strokeStyle = "rgba(18, 18, 18, 0.9)";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(-8, -50, 10, -Math.PI/2, Math.PI/2);
          ctx.stroke();
          // Swirling crimson tassel
          ctx.fillStyle = "rgba(185, 45, 40, 0.95)";
          ctx.beginPath();
          ctx.arc(0, -41, 4.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.restore();
          
          ctx.restore();
        }

        // ------------------------------------------
        // CHAPTER 3 (木/角): Mountains, Bridges, Water, Trees, Leaf elements
        // ------------------------------------------
        if (currentMovement === 3) {
          ctx.save();
          // 1. Water waves flowing under the bridge (水) - more fluid
          ctx.strokeStyle = "rgba(32, 60, 40, 0.16)";
          ctx.lineWidth = 1.5;
          for (let w = 0; w < 4; w++) {
             ctx.beginPath();
             ctx.moveTo(cw * 0.05, centerY + 30 + w * 14);
             ctx.bezierCurveTo(cw * 0.3, centerY + 10 + w * 11, cw * 0.6, centerY + 42 + w * 11, cw * 0.95, centerY + 20 + w * 14);
             ctx.stroke();
          }

          // 2. Beautiful small background hills (山)
          ctx.fillStyle = "rgba(32, 60, 40, 0.1)";
          ctx.beginPath();
          ctx.moveTo(cw * 0.02, centerY + 25);
          ctx.quadraticCurveTo(cw * 0.2, centerY - 55, cw * 0.38, centerY + 15);
          ctx.quadraticCurveTo(cw * 0.58, centerY - 40, cw * 0.78, centerY + 25);
          ctx.lineTo(cw * 0.98, centerY + 80);
          ctx.lineTo(cw * 0.02, centerY + 80);
          ctx.fill();

          // 3. Classical Jade-Green Stone Arch Bridge (古典石拱桥) - Aligned strictly with the reference image
          const bx = cw * 0.5;
          const bridgeWidth = 240;
          const bridgeLeft = bx - bridgeWidth / 2;
          const bridgeRight = bx + bridgeWidth / 2;
          const archRadius = 48; // Large semicircle moon arch

          // Walkway curve formula (top deck) to match the reference image's gorgeous crescent curvature
          const deckY = (x: number) => {
             const rx = (x - bx) / (bridgeWidth / 2); // Normalized X from -1 to 1
             // Parabolic arc: peak is at centerY - 32, slopes down to centerY + 12 at the ends
             return centerY - 32 + (rx * rx) * 44;
          };

          const drawStoneBridge = (isMirror: boolean) => {
             ctx.save();
             
             if (isMirror) {
                // Symmetrical flip vertically across the water line (centerY + 18)
                ctx.translate(0, (centerY + 18) * 2);
                ctx.scale(1, -1);
                ctx.globalAlpha = 0.35; // Faded reflection in the water
             }

             // Linear gradients for gorgeous organic jade/teal colors from the reference image
             // Gradient goes from dark forest teal on left, to rich emerald, to brilliant mint on right
             const bodyGrad = ctx.createLinearGradient(bridgeLeft, 0, bridgeRight, 0);
             bodyGrad.addColorStop(0, "#014c4c");    // Deepest jade teal
             bodyGrad.addColorStop(0.32, "#016e6e"); // Rich emerald-teal
             bodyGrad.addColorStop(0.65, "#29a3a9"); // Bright sea-green
             bodyGrad.addColorStop(1.0, "#4bcbb0");  // Light mint/teal on right

             const parapetGrad = ctx.createLinearGradient(bridgeLeft, 0, bridgeRight, 0);
             parapetGrad.addColorStop(0, "#025a5a");   // Slightly lighter inner tones
             parapetGrad.addColorStop(0.35, "#018b8b");
             parapetGrad.addColorStop(0.7, "#35b6bd");
             parapetGrad.addColorStop(1.0, "#5fe2c6");

             // 3a. Draw solid bridge masonry body
             ctx.beginPath();
             ctx.moveTo(bridgeLeft, centerY + 18);
             // Trace the top walkway curve from left to right
             for (let x = bridgeLeft; x <= bridgeRight; x += 3) {
                ctx.lineTo(x, deckY(x));
             }
             // Right shore meet
             ctx.lineTo(bridgeRight, centerY + 18);
             // Semicircle inner moon archway carving from right to left (Arch Hole)
             ctx.arc(bx, centerY + 18, archRadius, 0, Math.PI, true);
             ctx.closePath();
             
             ctx.fillStyle = bodyGrad;
             ctx.fill();
             
             // Gold trim border outline for the main bridge body
             ctx.strokeStyle = "#e2ca9c"; 
             ctx.lineWidth = 1.35;
             ctx.stroke();

             // Double gold border highlighting the crescent moon arch hole
             ctx.strokeStyle = "#e2ca9c";
             ctx.lineWidth = 1.0;
             ctx.beginPath();
             ctx.arc(bx, centerY + 18, archRadius - 1.5, 0, Math.PI, true);
             ctx.stroke();
             ctx.beginPath();
             ctx.arc(bx, centerY + 18, archRadius + 4, 0, Math.PI, true);
             ctx.stroke();

             // 3b. Solid parapet wall band (low curved wall handrail base running along top walkway)
             ctx.fillStyle = parapetGrad;
             ctx.beginPath();
             ctx.moveTo(bridgeLeft, deckY(bridgeLeft));
             for (let x = bridgeLeft; x <= bridgeRight; x += 3) {
                ctx.lineTo(x, deckY(x));
             }
             for (let x = bridgeRight; x >= bridgeLeft; x -= 3) {
                ctx.lineTo(x, deckY(x) - 7);
             }
             ctx.closePath();
             ctx.fill();
             
             ctx.strokeStyle = "#e2ca9c";
             ctx.lineWidth = 1.0;
             ctx.stroke();

             // 3c. Vertical Stone Balusters/Pillars (望柱) standing along the walkway
             const numPosts = 10;
             for (let p = 0; p <= numPosts; p++) {
                // Keep spacing even but not hitting the water contact points at ends
                const t = 0.05 + (p / numPosts) * 0.9;
                const postX = bridgeLeft + t * bridgeWidth;
                const baseY = deckY(postX) - 1.5;
                const postHeight = 15;
                const topY = baseY - postHeight;

                // Set post color based on its X position
                const postColorT = p / numPosts;
                ctx.fillStyle = postColorT < 0.35 ? "#016e6e" : (postColorT < 0.7 ? "#29a3a9" : "#4bcbb0");
                ctx.strokeStyle = "#e2ca9c"; // Gold borders
                ctx.lineWidth = 0.85;

                // Column body of the post
                ctx.fillRect(postX - 2.5, topY, 5, postHeight);
                ctx.strokeRect(postX - 2.5, topY, 5, postHeight);

                // Rounded lotus-bud cap ornament (望柱头) as featured on traditional Chinese bridge posts
                ctx.beginPath();
                ctx.ellipse(postX, topY, 3, 4, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
             }

             ctx.restore();
          };

          // Draw the mirrored reflection first
          drawStoneBridge(true);

          // Draw the actual solid stone bridge
          drawStoneBridge(false);

          // Fine ripples crossing the circle reflection in water to integrate it organically
          ctx.save();
          ctx.strokeStyle = "rgba(43, 197, 162, 0.08)";
          ctx.lineWidth = 1.0;
          for (let r = 0; r < 4; r++) {
             const ryOffset = centerY + 18 + archRadius + r * 6 + Math.sin(state.phase * 0.9 + r) * 2;
             ctx.beginPath();
             ctx.moveTo(bx - 70 + r * 6, ryOffset);
             ctx.lineTo(bx + 70 - r * 6, ryOffset);
             ctx.stroke();
          }
          ctx.restore();

          // Draw 3 swimming vector fishes (游动的矢量小鱼) matching chapter tint with ripples
          ctx.save();

          // Define path functions to track precise positions at any phase "t" for coordinates & ripples
          const getFish1Pos = (t: number) => {
             const px = cw * (0.34 + Math.sin(t * 0.45) * 0.22);
             const py = centerY + 85 + Math.cos(t * 0.9) * 55 + state.bassPulse * 18;
             return { x: px, y: py };
          };

          const getFish2Pos = (t: number) => {
             const px = cw * (0.50 + Math.cos(t * 0.55) * 0.28);
             const py = centerY + 95 + Math.sin(t * 1.1) * 45 + state.treblePulse * 15;
             return { x: px, y: py };
          };

          const getFish3Pos = (t: number) => {
             const px = cw * (0.65 + Math.sin(t * 0.5) * 0.24);
             const py = centerY + 80 + Math.cos(t * 1.0) * 50 + state.midPulse * 16;
             return { x: px, y: py };
          };

          const drawFish = (fx: number, fy: number, angle: number, scale: number, seed: number) => {
             ctx.save();
             ctx.translate(fx, fy);
             ctx.rotate(angle);
             ctx.scale(scale, scale);
             
             // Elegant gradient matching Chinese ink scroll tint
             const fishGrad = ctx.createLinearGradient(12, 0, -8, 0);
             fishGrad.addColorStop(0, "#5fe2c6");     // Mint head
             fishGrad.addColorStop(0.5, "#29a3a9");    // Emerald
             fishGrad.addColorStop(1.0, "#014c4c");    // Deep teal/cyan
             
             ctx.fillStyle = fishGrad;
             
             // 1. Simple normal fish body (优雅简练的流线鱼身)
             ctx.beginPath();
             ctx.moveTo(12, 0); // nose
             ctx.quadraticCurveTo(2, -5, -8, -1); // top curve
             ctx.lineTo(-8, 1);                  // tail base
             ctx.quadraticCurveTo(2, 5, 12, 0);   // bottom curve
             ctx.closePath();
             ctx.fill();
             
             // 2. Translucent simple swaying tail (流畅写意的大大尾巴)
             const tailSway = Math.sin(state.phase * 6.5 + seed) * 0.45;
             ctx.fillStyle = "rgba(41, 163, 169, 0.85)";
             ctx.beginPath();
             ctx.moveTo(-8, 0);
             // Upper tail lobe
             ctx.quadraticCurveTo(-15, -4 + tailSway * 4, -20 + tailSway * 2, -6 + tailSway * 3);
             // Tail notch
             ctx.quadraticCurveTo(-15, tailSway * 3, -13, tailSway * 2);
             // Lower tail lobe
             ctx.quadraticCurveTo(-18, 5 - tailSway * 3, -11, 2);
             ctx.quadraticCurveTo(-14, 1, -8, 0);
             ctx.closePath();
             ctx.fill();
             
             ctx.restore();
          };

          const drawTrailingRipples = (getPosFn: (t: number) => { x: number; y: number }, baseT: number) => {
             ctx.save();
             for (let r = 1; r <= 3; r++) {
                const dt = r * 0.85;
                const prevT = baseT - dt;
                const pos = getPosFn(prevT);
                const radius = dt * 28 * (1.1 + state.bassPulse * 0.35);
                const opacity = Math.max(0, (1.0 - dt / 2.9) * 0.32 * (0.8 + state.bassPulse * 0.6));
                if (opacity > 0) {
                   ctx.strokeStyle = `rgba(95, 226, 198, ${opacity})`;
                   ctx.beginPath();
                   ctx.lineWidth = 0.8;
                   ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
                   ctx.stroke();
                   ctx.strokeStyle = `rgba(95, 226, 198, ${opacity * 0.5})`;
                   ctx.lineWidth = 0.45;
                   ctx.beginPath();
                   ctx.arc(pos.x, pos.y, radius * 0.65, 0, Math.PI * 2);
                   ctx.stroke();
                }
             }
             ctx.restore();
          };

          // 1. Draw ripples for all 3 fishes first (so they sit beautifully under the fish models)
          const t1 = state.phase * 0.35;
          const t2 = state.phase * 0.42 + 2.0;
          const t3 = state.phase * 0.38 + 4.5;

          drawTrailingRipples(getFish1Pos, t1);
          drawTrailingRipples(getFish2Pos, t2);
          drawTrailingRipples(getFish3Pos, t3);

          // 2. Draw Fish 1 (Left) - Bigger Scale
          const f1p = getFish1Pos(t1);
          const f1p_next = getFish1Pos(t1 + 0.04);
          const f1vx = f1p_next.x - f1p.x;
          const f1vy = f1p_next.y - f1p.y;
          drawFish(f1p.x, f1p.y, Math.atan2(f1vy, f1vx), 1.8, 0);

          // 3. Draw Fish 2 (Middle) - Bigger Scale
          const f2p = getFish2Pos(t2);
          const f2p_next = getFish2Pos(t2 + 0.04);
          const f2vx = f2p_next.x - f2p.x;
          const f2vy = f2p_next.y - f2p.y;
          drawFish(f2p.x, f2p.y, Math.atan2(f2vy, f2vx), 1.4, 1);

          // 4. Draw Fish 3 (Right) - Bigger Scale
          const f3p = getFish3Pos(t3);
          const f3p_next = getFish3Pos(t3 + 0.04);
          const f3vx = f3p_next.x - f3p.x;
          const f3vy = f3p_next.y - f3p.y;
          drawFish(f3p.x, f3p.y, Math.atan2(f3vy, f3vx), 1.6, 2);

          ctx.restore();

           // 4. Authentic Chinese Ink-washed Jointed Bamboo (写意墨竹) on Left river shore
           const drawBamboo = (bx: number, by: number, height: number, stalkWidth: number, baseAngle: number) => {
              ctx.save();
              ctx.translate(bx, by);
              
              // Dynamic wind/music swing with Perlin Noise airflow field
              const windWind = getNoise(bx, by, state.phase * 0.8) * 0.16;
              const sway = Math.sin(state.phase * 1.5 + bx) * (0.02 + state.treblePulse * 0.1) + windWind;
              ctx.rotate(baseAngle + sway);

              const numSegments = 5;
              const segmentH = height / numSegments;
              
              // Draw segments of bamboo stalk (竹节)
              for (let s = 0; s < numSegments; s++) {
                 const segStartY = -s * segmentH;
                 const segEndY = -(s + 1) * segmentH;
                 
                 // Segment shadow gradient to make it look 3D and authentic
                 const stemGrad = ctx.createLinearGradient(-stalkWidth / 2, 0, stalkWidth / 2, 0);
                 stemGrad.addColorStop(0, "rgba(22, 69, 45, 0.95)"); // Deep green ink shadow
                 stemGrad.addColorStop(0.4, "rgba(46, 139, 87, 0.85)"); // Vibrant bamboo green
                 stemGrad.addColorStop(0.85, "rgba(75, 175, 115, 0.9)"); // Glossy highlight
                 stemGrad.addColorStop(1.0, "rgba(15, 50, 32, 0.96)"); // Far edge shadow
                 
                 // Stalk body segment (slightly curved bulge in the middle, classic bamboo style)
                 ctx.fillStyle = stemGrad;
                 ctx.beginPath();
                 ctx.moveTo(-stalkWidth * 0.45, segStartY - 1);
                 ctx.quadraticCurveTo(-stalkWidth * 0.6, (segStartY + segEndY) / 2, -stalkWidth * 0.45, segEndY + 1);
                 ctx.lineTo(stalkWidth * 0.45, segEndY + 1);
                 ctx.quadraticCurveTo(stalkWidth * 0.6, (segStartY + segEndY) / 2, stalkWidth * 0.45, segStartY - 1);
                 ctx.closePath();
                 ctx.fill();

                 // Joint Rings (竹节/抱节) - Dark ink band with double fine loops
                 ctx.strokeStyle = "rgba(12, 40, 25, 0.95)";
                 ctx.lineWidth = 1.0;
                 ctx.fillStyle = "rgba(18, 55, 35, 0.9)";
                 ctx.beginPath();
                 ctx.ellipse(0, segStartY, stalkWidth * 0.68, stalkWidth * 0.22, 0, 0, Math.PI * 2);
                 ctx.fill();
                 ctx.stroke();

                 // Slender branches (竹枝) emerging from joints from second segment upwards
                 if (s >= 1 && s < numSegments - 1) {
                    const side = (s % 2 === 0) ? -1 : 1;
                    ctx.strokeStyle = "rgba(18, 55, 35, 0.88)";
                    ctx.lineWidth = stalkWidth * 0.32;
                    
                    ctx.beginPath();
                    ctx.moveTo(side * stalkWidth * 0.45, segStartY);
                    const brEndX = side * 30;
                    const brEndY = segStartY - 22;
                    ctx.quadraticCurveTo(side * 15, segStartY - 5, brEndX, brEndY);
                    ctx.stroke();

                    // Draw small leaves on branch ends
                    ctx.save();
                    ctx.translate(brEndX, brEndY);
                    ctx.rotate(side * Math.PI / 4 + Math.sin(state.phase * 2.0) * 0.14);
                    
                    // Draw classic "个" shape leaf cluster (3 lanceolate pointed leaves)
                    ctx.fillStyle = "rgba(34, 112, 70, 0.95)";
                    const drawLeaf = (rot: number, sizeScale: number) => {
                       ctx.save();
                       ctx.rotate(rot);
                       ctx.beginPath();
                       ctx.ellipse(0, 0, 14 * sizeScale, 3.8 * sizeScale, Math.PI / 8, 0, Math.PI * 2);
                       ctx.fill();
                       
                       // Highlight fine spine
                       ctx.strokeStyle = "rgba(220, 240, 225, 0.25)";
                       ctx.lineWidth = 0.5;
                       ctx.beginPath();
                       ctx.moveTo(-14 * sizeScale, 0);
                       ctx.lineTo(14 * sizeScale, 0);
                       ctx.stroke();

                       ctx.restore();
                    };
                    drawLeaf(-Math.PI / 6, 0.95);
                    drawLeaf(0, 1.15);
                    drawLeaf(Math.PI / 6, 0.82);
                    ctx.restore();
                 }
              }

              // Top Leaf crown/clusters (竹梢叶)
              ctx.save();
              ctx.translate(0, -numSegments * segmentH);
              ctx.fillStyle = "rgba(34, 112, 70, 0.98)";
              // Classic "介" pattern
              const drawCrownLeaf = (lx: number, ly: number, rot: number, size: number) => {
                 ctx.save();
                 ctx.translate(lx, ly);
                 ctx.rotate(rot + Math.sin(state.phase * 1.8) * 0.1);
                 ctx.beginPath();
                 ctx.ellipse(0, 0, size, size * 0.28, Math.PI / 6, 0, Math.PI * 2);
                 ctx.fill();
                 ctx.restore();
              };

              // Beautiful dense groups
              drawCrownLeaf(-12, -4, -Math.PI / 5, 18);
              drawCrownLeaf(0, -10, -Math.PI / 10, 22);
              drawCrownLeaf(12, -4, Math.PI / 5, 16);
              drawCrownLeaf(-5, -20, -Math.PI / 12, 20);
              drawCrownLeaf(5, -20, Math.PI / 12, 19);
              ctx.restore();

              ctx.restore();
           };

           // Draw a thick main bamboo and a smaller secondary bamboo to form a beautiful scenic bamboo thicket!
           drawBamboo(cw * 0.22, centerY + 36, 112, 5.2, -0.04); 
           drawBamboo(cw * 0.16, centerY + 36, 88, 3.6, 0.05);

          // 5. Delicate falling dynamic leaf elements (叶子大一点) wind-drifting down
          ctx.fillStyle = "rgba(46, 139, 87, 0.9)";
          for (let i = 0; i < 4; i++) {
             const lfPhase = state.phase * 0.82 + i * 45;
             const windOffset = getNoise(cw * 0.12 + i * 190, centerY + i * 25, state.phase * 0.7) * 45;
             const lfX = cw * 0.12 + i * 190 + Math.sin(lfPhase * 0.6) * 25 + windOffset;
             const lfY = centerY - 50 + Math.cos(lfPhase * 0.4) * 20 + i * 25 + windOffset * 0.35;
             
             ctx.save();
             ctx.translate(lfX, lfY);
             ctx.rotate(lfPhase * 0.08);
             ctx.beginPath();
             // Scaled up leaves (叶子大一些)
             ctx.ellipse(0, 0, 9, 3.8, Math.PI / 4, 0, Math.PI * 2);
             ctx.fill();
             ctx.restore();
          }

          // ------------------------------------------------------------------
          // 3d. Traditional Two-Tier Chinese Pavilion (亭子) on the right shore
          // Shape and color strictly matching the user-uploaded reference image
          // ------------------------------------------------------------------
          const drawTraditionalPavilion = (x: number, y: number, pavilionScale: number, isMirror: boolean) => {
             ctx.save();
             if (isMirror) {
                // Symmetrical flip vertically across the waterline (centerY + 18)
                ctx.translate(0, (centerY + 18) * 2);
                ctx.scale(1, -1);
                ctx.globalAlpha = 0.22; // Faded smooth reflection in the water
                const rippleShift = Math.sin(state.phase * 2.0) * 1.5;
                ctx.translate(rippleShift, 0);
             } else {
                ctx.globalAlpha = 1.0;
             }

             ctx.translate(x, y);

             // Traditional color palette adjusted to match chapter 3 jade-green/wood tones
             const cBase = "#f0f5e8";        // Soft jade cream foundation
             const cRedDark = "#123c24";     // Deep evergreen for railing/crest
             const cRedEaves = "#1b4d29";    // Lush forest green for eaves beams
             const cCoralPillar = "#2d6a4f";  // Vibrant teal-green columns
             const cOrangeRoof = "#2e8b57";   // Rich jade/emerald-green roof tile color
             const cYellowRoof = "#b7e4c7";   // Shimmering mint-green peak highlights

             // 1. Foundation Platform (Cream)
             ctx.fillStyle = cBase;
             ctx.fillRect(-50 * pavilionScale, -4 * pavilionScale, 100 * pavilionScale, 4 * pavilionScale);

             // 2. Translucent fence railing (Deep crimson)
             ctx.strokeStyle = cRedDark;
             ctx.lineWidth = 1.6 * pavilionScale;
             ctx.beginPath();
             ctx.moveTo(-45 * pavilionScale, -13 * pavilionScale);
             ctx.lineTo(45 * pavilionScale, -13 * pavilionScale);
             ctx.moveTo(-45 * pavilionScale, -6 * pavilionScale);
             ctx.lineTo(45 * pavilionScale, -6 * pavilionScale);
             ctx.stroke();

             // Vertical bars
             ctx.lineWidth = 1.1 * pavilionScale;
             for (let i = 0; i <= 10; i++) {
                const fx = (-40 + i * 8) * pavilionScale;
                ctx.beginPath();
                ctx.moveTo(fx, -18 * pavilionScale);
                ctx.lineTo(fx, -4 * pavilionScale);
                ctx.stroke();
             }

             // 3. Lower Tier Columns (Coral)
             const colH = 34 * pavilionScale;
             const colY = -4 * pavilionScale - colH; 
             ctx.fillStyle = cCoralPillar;
             const colXs = [-36 * pavilionScale, -18 * pavilionScale, 14 * pavilionScale, 32 * pavilionScale];
             colXs.forEach(cx => {
                ctx.fillRect(cx, -4 * pavilionScale - colH, 3.5 * pavilionScale, colH);
             });

             // Eave Beam Support band (Red)
             ctx.fillStyle = cRedEaves;
             ctx.fillRect(-38 * pavilionScale, colY, 76 * pavilionScale, 3.5 * pavilionScale);

             // 4. Tier 1 Roof & Eaves (Swept Double eaves design)
             ctx.fillStyle = cRedEaves;
             ctx.beginPath();
             ctx.moveTo(-38 * pavilionScale, colY);
             ctx.lineTo(38 * pavilionScale, colY);
             ctx.quadraticCurveTo(52 * pavilionScale, colY + 1 * pavilionScale, 58 * pavilionScale, colY - 8 * pavilionScale);
             ctx.quadraticCurveTo(42 * pavilionScale, colY - 1 * pavilionScale, 32 * pavilionScale, colY - 4 * pavilionScale);
             ctx.lineTo(-32 * pavilionScale, colY - 4 * pavilionScale);
             ctx.quadraticCurveTo(-42 * pavilionScale, colY - 1 * pavilionScale, -58 * pavilionScale, colY - 8 * pavilionScale);
             ctx.quadraticCurveTo(-52 * pavilionScale, colY + 1 * pavilionScale, -38 * pavilionScale, colY);
             ctx.closePath();
             ctx.fill();

             // Roof Orange base trapezoid
             const r1StartY = colY - 3 * pavilionScale;
             ctx.fillStyle = cOrangeRoof;
             ctx.beginPath();
             ctx.moveTo(-32 * pavilionScale, r1StartY);
             ctx.lineTo(32 * pavilionScale, r1StartY);
             ctx.quadraticCurveTo(20 * pavilionScale, r1StartY - 8 * pavilionScale, 15 * pavilionScale, r1StartY - 12 * pavilionScale);
             ctx.lineTo(-15 * pavilionScale, r1StartY - 12 * pavilionScale);
             ctx.quadraticCurveTo(-20 * pavilionScale, r1StartY - 8 * pavilionScale, -32 * pavilionScale, r1StartY);
             ctx.closePath();
             ctx.fill();

             // Yellow highlight glow center
             ctx.fillStyle = cYellowRoof;
             ctx.beginPath();
             ctx.moveTo(-20 * pavilionScale, r1StartY);
             ctx.lineTo(20 * pavilionScale, r1StartY);
             ctx.quadraticCurveTo(12 * pavilionScale, r1StartY - 6 * pavilionScale, 8 * pavilionScale, r1StartY - 11 * pavilionScale);
             ctx.lineTo(-8 * pavilionScale, r1StartY - 11 * pavilionScale);
             ctx.quadraticCurveTo(-12 * pavilionScale, r1StartY - 6 * pavilionScale, -20 * pavilionScale, r1StartY);
             ctx.closePath();
             ctx.fill();

             // 5. Tier 2 upper Pavilion Core
             const t2BaseY = r1StartY - 12 * pavilionScale;
             ctx.fillStyle = cRedEaves;
             ctx.fillRect(-18 * pavilionScale, t2BaseY, 36 * pavilionScale, 2.5 * pavilionScale);

             const t2H = 12 * pavilionScale;
             const t2TopY = t2BaseY - t2H;
             
             // 4 pillars
             ctx.fillStyle = cCoralPillar;
             const t2Pillars = [-14 * pavilionScale, -5 * pavilionScale, 1 * pavilionScale, 10 * pavilionScale];
             t2Pillars.forEach(cx => {
                ctx.fillRect(cx, t2TopY, 3 * pavilionScale, t2H);
             });
             // Semi-transparent screens (jade shade)
             ctx.fillStyle = "rgba(45, 106, 79, 0.35)";
             ctx.fillRect(-11 * pavilionScale, t2TopY, 6 * pavilionScale, t2H);
             ctx.fillRect(4 * pavilionScale, t2TopY, 6 * pavilionScale, t2H);

             ctx.fillStyle = cRedEaves;
             ctx.fillRect(-18 * pavilionScale, t2TopY, 36 * pavilionScale, 2.5 * pavilionScale);

             // 6. Tier 2 Roof (Steep sweeping pyramid roof)
             const r2StartY = t2TopY - 0.5 * pavilionScale;
             ctx.fillStyle = cOrangeRoof;
             ctx.beginPath();
             ctx.moveTo(-18 * pavilionScale, r2StartY);
             ctx.lineTo(18 * pavilionScale, r2StartY);
             ctx.quadraticCurveTo(28 * pavilionScale, r2StartY + 1 * pavilionScale, 34 * pavilionScale, r2StartY - 5 * pavilionScale);
             ctx.quadraticCurveTo(22 * pavilionScale, r2StartY - 2 * pavilionScale, 12 * pavilionScale, r2StartY - 12 * pavilionScale);
             
             // Apex
             ctx.lineTo(0, r2StartY - 30 * pavilionScale);
             
             ctx.lineTo(-12 * pavilionScale, r2StartY - 12 * pavilionScale);
             ctx.quadraticCurveTo(-22 * pavilionScale, r2StartY - 2 * pavilionScale, -34 * pavilionScale, r2StartY - 5 * pavilionScale);
             ctx.quadraticCurveTo(-28 * pavilionScale, r2StartY + 1 * pavilionScale, -18 * pavilionScale, r2StartY);
             ctx.closePath();
             ctx.fill();

             // Golden light highlight inside roof peak
             ctx.fillStyle = cYellowRoof;
             ctx.beginPath();
             ctx.moveTo(-12 * pavilionScale, r2StartY);
             ctx.lineTo(12 * pavilionScale, r2StartY);
             ctx.lineTo(0, r2StartY - 24 * pavilionScale);
             ctx.closePath();
             ctx.fill();

             // 5. Crown Finial / Spire
             const finY = r2StartY - 30 * pavilionScale;
             ctx.fillStyle = cRedDark;
             ctx.fillRect(-1.5 * pavilionScale, finY, 3 * pavilionScale, 3 * pavilionScale);

             ctx.fillStyle = cYellowRoof;
             ctx.beginPath();
             ctx.ellipse(0, finY - 4 * pavilionScale, 3 * pavilionScale, 5 * pavilionScale, 0, 0, Math.PI * 2);
             ctx.fill();

             ctx.restore();
          };

          // Draw the pavilion at the right of the stone bridge
          // Its bottom (base) is aligned perfectly with the stone bridge water baseline (centerY + 18)
          // Made slightly larger (1.05 scale instead of 0.85) to meet user requirements
          drawTraditionalPavilion(cw * 0.77, centerY + 18, 1.05, true);  // Mirror Reflection
          drawTraditionalPavilion(cw * 0.77, centerY + 18, 1.05, false); // Solid Pavilion

          ctx.restore();
       }

       // ------------------------------------------
       // CHAPTER 4 (火/徵): Dynamic Fires, Incandescent Palace
       // ------------------------------------------
       if (currentMovement === 4) {
         ctx.save();
         
         // ---------------------------------------------------------
         // 4. THE INCANDESCENT PAGODA (Chapter 4 Palace)
         // ---------------------------------------------------------
         const px = cw * 0.73;
         const s = 0.65; // Base scale
         const py = centerY - 22 * s; // Base bottom sits exactly on the central line (压在线上)
         const shimmer = Math.sin(state.phase * 4.5) * (1.5 + state.bassPulse * 3.5);

          ctx.save();
          ctx.translate(px + shimmer, py);
          
          // Helper colors matching the uploaded vector image
          const cBaseTop = "#d6c9c0";
          const cBaseBot = "#c1b3ab";
          const cRedDark = "#b92d28";
          const cRedEaves = "#d93829";
          const cOrangeRoof = "#f48c36";
          const cYellowRoof = "#fbc02d";
          const cOrangeWall = "#ee7c2a";
          const cWinBg = "#ffe0a3";
          
          const glowAlpha = 0.4 + state.bassPulse * 0.3;
          ctx.shadowColor = `rgba(217, 56, 41, ${glowAlpha})`;
          
          // Draw Base Platform
          ctx.shadowBlur = 0;
          ctx.fillStyle = cBaseTop;
          ctx.fillRect(-120*s, 0, 240*s, 6*s);
          ctx.fillStyle = cBaseBot;
          ctx.fillRect(-120*s, 6*s, 240*s, 16*s);
          
          // Draw Tier 1
          let currentY = 0; // Starts at platform top
          
          // Tier 1 Wall
          const t1WallW = 140*s;
          const t1WallH = 45*s;
          currentY -= t1WallH;
          ctx.shadowBlur = 10;
          ctx.fillStyle = cRedDark; 
          ctx.fillRect(-t1WallW/2, currentY, t1WallW, t1WallH);
          ctx.shadowBlur = 0;
          
          // Tier 1 Windows (3 bays)
          const bayW = 34*s;
          const bayGap = 8*s;
          const winH = 35*s;
          const winY = currentY + 5*s;
          ctx.fillStyle = cWinBg;
          // Left bay (-bayW - bayGap/2) right bay (+bayGap/2)
          for(let i=0; i<3; i++) {
              const bX = (i - 1) * (bayW + bayGap);
              ctx.fillRect(bX - bayW/2, winY, bayW, winH);
              // Bottom 1/3 is red block
              ctx.fillStyle = cRedDark;
              ctx.fillRect(bX - bayW/2, winY + winH*0.65, bayW, winH*0.35);
              
              // Frame/grid
              ctx.fillStyle = cRedDark;
              // Border
              ctx.strokeRect(bX - bayW/2, winY, bayW, winH);
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = cRedDark;
              if (i === 1) { // Center bay has vertical & horizontal grid
                  ctx.beginPath();
                  ctx.moveTo(bX - bayW/2, winY + winH*0.3); ctx.lineTo(bX + bayW/2, winY + winH*0.3);
                  ctx.moveTo(bX, winY); ctx.lineTo(bX, winY + winH*0.65);
                  ctx.stroke();
              } else { // Outer bays have just vertical stripes
                  ctx.beginPath();
                  ctx.moveTo(bX - bayW/6, winY); ctx.lineTo(bX - bayW/6, winY + winH*0.65);
                  ctx.moveTo(bX + bayW/6, winY); ctx.lineTo(bX + bayW/6, winY + winH*0.65);
                  ctx.stroke();
              }
              ctx.fillStyle = cWinBg; // Reset for next iteration
          }

          // Tier 1 Upper Red Eave Block
          const t1EavesW = 166*s;
          const t1EavesH = 10*s;
          currentY -= t1EavesH;
          ctx.fillStyle = cRedEaves;
          // Eaves sweep (Red lower part)
          ctx.beginPath();
          ctx.moveTo(-t1WallW/2 - 10*s, currentY + t1EavesH);
          ctx.lineTo(t1WallW/2 + 10*s, currentY + t1EavesH);
          // Sweeping horns
          ctx.quadraticCurveTo(t1WallW/2 + 35*s, currentY + t1EavesH, t1WallW/2 + 40*s, currentY - 8*s);
          ctx.quadraticCurveTo(t1WallW/2 + 15*s, currentY + 2*s, t1WallW/2, currentY);
          ctx.lineTo(-t1WallW/2, currentY);
          ctx.quadraticCurveTo(-t1WallW/2 - 15*s, currentY + 2*s, -t1WallW/2 - 40*s, currentY - 8*s);
          ctx.quadraticCurveTo(-t1WallW/2 - 35*s, currentY + t1EavesH, -t1WallW/2 - 10*s, currentY + t1EavesH);
          ctx.fill();

          // Tier 1 Main Yellow Roof
          const t1RoofWBot = 136*s;
          const t1RoofWTop = 90*s;
          const t1RoofH = 26*s;
          currentY -= t1RoofH;
          ctx.fillStyle = cYellowRoof;
          ctx.beginPath();
          ctx.moveTo(-t1RoofWBot/2, currentY + t1RoofH);
          ctx.lineTo(t1RoofWBot/2, currentY + t1RoofH);
          ctx.lineTo(t1RoofWTop/2, currentY);
          ctx.lineTo(-t1RoofWTop/2, currentY);
          ctx.closePath();
          ctx.fill();

          // Draw vertical roof tile lines
          ctx.strokeStyle = "rgba(226, 119, 34, 0.4)"; // faint orange
          ctx.lineWidth = 1.6;
          for(let i=1; i<=10; i++) {
              const xB = -t1RoofWBot/2 + (t1RoofWBot/11)*i;
              const xT = -t1RoofWTop/2 + (t1RoofWTop/11)*i;
              ctx.beginPath(); ctx.moveTo(xB, currentY + t1RoofH); ctx.lineTo(xT, currentY); ctx.stroke();
          }
          // Top red plate for tier 1 roof
          ctx.fillStyle = cRedEaves;
          ctx.fillRect(-t1RoofWTop/2 - 2*s, currentY, t1RoofWTop + 4*s, 4*s);

          // We will draw the upper tiers in a loop since they share identical geometry
          const upperTiers = [
            { w: 90*s, h: 22*s, rBot: 120*s, rTop: 85*s, rH: 22*s }, // Tier 2
            { w: 82*s, h: 20*s, rBot: 105*s, rTop: 75*s, rH: 20*s }, // Tier 3
            { w: 74*s, h: 18*s, rBot: 92*s,  rTop: 65*s, rH: 18*s }, // Tier 4
            { w: 64*s, h: 16*s, rBot: 78*s,  rTop: 55*s, rH: 14*s }  // Tier 5
          ];

          upperTiers.forEach((t) => {
              // 1) Roof flat base (red) protruding horizontally
              currentY -= 4*s;
              ctx.fillStyle = cRedDark;
              ctx.fillRect(-t.w/2 - 8*s, currentY, t.w + 16*s, 4*s);

              // 2) Wall
              currentY -= t.h;
              ctx.fillStyle = cOrangeWall;
              ctx.fillRect(-t.w/2, currentY, t.w, t.h);
              // 4 dark red windows
              ctx.fillStyle = cRedDark;
              const xwId = t.w * 0.12;
              const xH = t.h * 0.4;
              const xGap = (t.w - 4*xwId) / 5;
              for(let i=0; i<4; i++) {
                 const xPx = -t.w/2 + xGap + i*(xwId + xGap);
                 ctx.fillRect(xPx, currentY + t.h*0.3, xwId, xH);
              }

              // 3) Red Sweeping Eaves over the wall
              const eH = 8*s;
              currentY -= eH;
              ctx.fillStyle = cRedEaves;
              ctx.beginPath();
              // inner to outer sweeps
              const eB = t.w/2 + 5*s; // base of sweep
              ctx.moveTo(-eB, currentY + eH);
              ctx.lineTo(eB, currentY + eH);
              ctx.quadraticCurveTo(eB + 20*s, currentY + eH, eB + 28*s, currentY - 5*s);
              ctx.quadraticCurveTo(eB + 8*s, currentY + 2*s, t.rBot/2 - 5*s, currentY);
              ctx.lineTo(-t.rBot/2 + 5*s, currentY);
              ctx.quadraticCurveTo(-eB - 8*s, currentY + 2*s, -eB - 28*s, currentY - 5*s);
              ctx.quadraticCurveTo(-eB - 20*s, currentY + eH, -eB, currentY + eH);
              ctx.fill();

              // 4) Orange Roof Trapezoid
              currentY -= t.rH;
              ctx.fillStyle = cOrangeRoof;
              ctx.beginPath();
              ctx.moveTo(-t.rBot/2, currentY + t.rH);
              ctx.lineTo(t.rBot/2, currentY + t.rH);
              ctx.lineTo(t.rTop/2, currentY);
              ctx.lineTo(-t.rTop/2, currentY);
              ctx.closePath();
              ctx.fill();

              // vertical tiles
              ctx.strokeStyle = "rgba(185, 45, 40, 0.25)";
              ctx.lineWidth = 1.2;
              for(let i=1; i<=6; i++) {
                  const xB = -t.rBot/2 + (t.rBot/7)*i;
                  const xT = -t.rTop/2 + (t.rTop/7)*i;
                  ctx.beginPath(); ctx.moveTo(xB, currentY + t.rH); ctx.lineTo(xT, currentY); ctx.stroke();
              }
              // top plate
              ctx.fillStyle = cRedEaves;
              ctx.fillRect(-t.rTop/2 - 2*s, currentY, t.rTop + 4*s, 3*s);
          });

          // Draw Finial / Top Crest
          currentY -= 6*s;
          ctx.fillStyle = cYellowRoof;
          ctx.fillRect(-18*s, currentY, 36*s, 6*s);
          
          currentY -= 4*s;
          ctx.fillStyle = cOrangeWall;
          ctx.fillRect(-22*s, currentY, 44*s, 4*s);

          currentY -= 12*s;
          ctx.fillStyle = cYellowRoof;
          ctx.beginPath();
          ctx.moveTo(-18*s, currentY + 12*s);
          ctx.lineTo(18*s, currentY + 12*s);
          ctx.lineTo(6*s, currentY);
          ctx.lineTo(-6*s, currentY);
          ctx.closePath();
          ctx.fill();
          
          ctx.fillStyle = cRedDark;
          ctx.fillRect(-2*s, currentY - 8*s, 4*s, 8*s); // Spike

          ctx.restore();

          // Traditional Chinese flames resembling the second row shape, strictly aligned on the center line
          const fireSettings = [
            { x: cw * 0.15, size: 70, speed: 2.2 },
            { x: cw * 0.28, size: 105, speed: 1.8 },
            { x: cw * 0.42, size: 85, speed: 2.6 },
            { x: cw * 0.58, size: 125, speed: 1.5 },
            { x: cw * 0.88, size: 65, speed: 2.0 }
          ];

          fireSettings.forEach((fire, idx) => {
             const fx = fire.x + Math.sin(state.phase * 0.65 + idx) * 15;
             const fy = centerY; // Strictly aligned on the chapter axis line
             // Calculate dynamic heights driven heavily by the active bass beat
             const fHeight = (fire.size * 0.55) + state.bassPulse * fire.size * 0.95 + Math.cos(state.phase * fire.speed) * 14;
             
             // Draw 3-layered progressive watercolor flames for rich organic edge profiles
             const colors = [
               { fill: "rgba(185, 45, 40, 0.4)", wMult: 1.4, hMult: 1.1 },  // outer smoky scarlet
               { fill: "rgba(219, 110, 32, 0.78)", wMult: 1.0, hMult: 0.85 }, // mid hot orange
               { fill: "rgba(242, 219, 32, 0.95)", wMult: 0.6, hMult: 0.55 }  // inner white-hot core
             ];
             
             colors.forEach((col) => {
               ctx.fillStyle = col.fill;
               ctx.beginPath();
               
               const baseW = 14 * col.wMult;
               const curH = fHeight * col.hMult;
               
               ctx.moveTo(fx - baseW, fy);
               
               // S-curves to form the second row stylized flame with outer flaring wings and central tongue
               ctx.bezierCurveTo(
                 fx - baseW * 1.5, fy - curH * 0.3,
                 fx - baseW * 1.2, fy - curH * 0.55,
                 fx - baseW * 0.6, fy - curH * 0.6
               );
               ctx.lineTo(fx - baseW * 0.8, fy - curH * 0.45);
               ctx.bezierCurveTo(
                 fx - baseW * 1.2, fy - curH * 0.72,
                 fx - baseW * 0.4, fy - curH * 0.85,
                 fx, fy - curH
               );
               ctx.bezierCurveTo(
                 fx + baseW * 0.4, fy - curH * 0.85,
                 fx + baseW * 1.2, fy - curH * 0.72,
                 fx + baseW * 0.8, fy - curH * 0.45
               );
               ctx.lineTo(fx + baseW * 0.6, fy - curH * 0.6);
               ctx.bezierCurveTo(
                 fx + baseW * 1.2, fy - curH * 0.55,
                 fx + baseW * 1.5, fy - curH * 0.3,
                 fx + baseW, fy
                  // 1B. Draw Traditional Chinese Flowing Auspicious Ink Clouds (古典祥云) in top sky, flowing with music (With Perlin noise & music-triggered dynamic swelling shapes)
                );
                ctx.closePath();
                ctx.fill();
              });
           });

           ctx.restore();
        }

        // ------------------------------------------
        // CHAPTER 5 (水/羽): Width-enlarged Guzheng, Moon, Vibrating Strings, Multi-layered precis lotuses
        // ------------------------------------------
        if (currentMovement === 5) {
           ctx.save();
          
           // 1. Serene glowing Chinese ink Moon (月亮) in top right
           const mx = cw * 0.82;
           const my = centerY - 110;
           ctx.fillStyle = "rgba(246, 243, 235, 0.95)";
           ctx.shadowColor = "rgba(246, 243, 235, 0.4)";
           ctx.shadowBlur = 20;
           ctx.beginPath();
           ctx.arc(mx, my, 22, 0, Math.PI * 2);
           ctx.fill();
           ctx.shadowBlur = 0;

           // Thin cloud crossing the moon
           ctx.fillStyle = "rgba(18, 18, 18, 0.08)";
           ctx.beginPath();
           ctx.ellipse(mx - 15 + Math.sin(state.phase * 0.05) * 15, my + 8, 30, 4, 0, 0, Math.PI * 2);
           ctx.fill();

           // 1B. Draw Traditional Chinese Flowing Auspicious Ink Clouds (古典祥云) in top sky, flowing with music (With Perlin noise & music-triggered dynamic swelling shapes)
           const drawXiangyun = (cx: number, cy: number, scale: number, opacity: number, speedFactor: number) => {
             ctx.save();
             // Infinite right-to-left organic drifting flowing with music and Perlin noise wind field forces
             const windOffset = getNoise(cx, cy, state.phase * 0.5) * 45;
             const driftX = (state.phase * 24 * speedFactor + windOffset) % (cw + 160);
             let finalX = cx - driftX;
             if (finalX < -160) {
               finalX = cw + (finalX % (cw + 160));
             }
              
             // Gentle physical bounce driven by mid-to-high pitch audio energy
             const bounceY = Math.sin(state.phase * 0.9 + cx) * (4 + state.midPulse * 14);
             ctx.translate(finalX, cy + bounceY);
             ctx.scale(scale, scale);
              
             // Soft grey ink wash colors
             ctx.fillStyle = `rgba(18, 18, 18, ${opacity + state.midPulse * 0.075})`;
             ctx.strokeStyle = `rgba(18, 18, 18, ${opacity * 1.6})`;
             ctx.lineWidth = 0.5;

             // Traditional overlapping rounded puff contours (祥云冠) - swelling dynamically with music
             const pulseScale = 1.0 + state.treblePulse * 0.45;
             ctx.beginPath();
             ctx.arc(0, 0, 15 * pulseScale, Math.PI * 0.2, Math.PI * 1.8);
             ctx.arc(13 * pulseScale, -3 * pulseScale, 11 * pulseScale, Math.PI * 0.6, Math.PI * 1.95);
             ctx.arc(-11 * pulseScale, -3 * pulseScale, 10 * pulseScale, Math.PI * 1.1, Math.PI * 2.4);
             ctx.arc(-22 * pulseScale, 2 * pulseScale, 7 * pulseScale, Math.PI * 0.8, Math.PI * 2.6);
             ctx.arc(23 * pulseScale, 2 * pulseScale, 8 * pulseScale, Math.PI * 0.4, Math.PI * 2.2);
             ctx.fill();

             // Wavy trailing tail line scrolls representing traditional classical ribbons (祥云尾) - morphing dynamically with treble/mid pulse
             ctx.beginPath();
             ctx.moveTo(-38 * pulseScale, 4);
             ctx.quadraticCurveTo(-18 * pulseScale, 9 + state.midPulse * 5, 0, 5);
             ctx.quadraticCurveTo(22 * pulseScale, 1 - state.midPulse * 5, 48 * pulseScale, 7);
             ctx.quadraticCurveTo(58 * pulseScale, 10, 68 * pulseScale, 5);
             ctx.lineTo(68 * pulseScale, 7);
             ctx.quadraticCurveTo(58 * pulseScale, 12, 48 * pulseScale, 9);
             ctx.quadraticCurveTo(22 * pulseScale, 3, 0, 7);
             ctx.quadraticCurveTo(-18 * pulseScale, 11, -38 * pulseScale, 7);
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Fine inverse line spiral carve details inside central curl
             ctx.strokeStyle = "rgba(246, 243, 235, 0.4)";
             ctx.lineWidth = 0.95;
             ctx.beginPath();
             ctx.arc(0, -1, 6, 0, Math.PI * 1.45);
             ctx.stroke();

             ctx.restore();
          };

          // Draw 3 beautiful atmospheric layers of scrolling auspicious clouds across Chapter 5 sky
          drawXiangyun(cw * 0.28, centerY - 140, 0.80, 0.055, 0.68);
          drawXiangyun(cw * 0.60, centerY - 155, 0.62, 0.040, 0.42);
          drawXiangyun(cw * 0.90, centerY - 125, 0.92, 0.075, 0.95);

          // 2. Lake ripples across screen (湖面, 水)
          ctx.strokeStyle = "rgba(18, 18, 18, 0.08)";
          ctx.lineWidth = 0.8;
          for (let r = 0; r < 5; r++) {
             const ry = centerY + 45 + r * 15;
             const waveAmp = Math.sin(state.phase * 0.4 + r) * (2 + state.bassPulse * 4);
             ctx.beginPath();
             ctx.moveTo(cw * 0.1, ry);
             ctx.bezierCurveTo(cw * 0.3, ry - waveAmp, cw * 0.6, ry + waveAmp, cw * 0.9, ry);
             ctx.stroke();
          }

          // 3. Guzheng zither (古琴/古筝再宽一点) - widened significantly and levitating
          const gWidth = cw * 0.48; // Widened as requested
          const gx = cw * 0.5 - gWidth / 2;
          const gy = centerY + 28;
          
          ctx.save();
          // Subtle levitating movement
          ctx.translate(0, Math.sin(state.phase * 0.75) * 2.0 + state.bassPulse * 4);
          
          // Outer elegant dark wooden zither soundboard body
          ctx.fillStyle = "rgba(18, 18, 18, 0.88)";
          ctx.beginPath();
          // Draw S-curves at both ends to perfectly simulate real Guzheng heads
          ctx.moveTo(gx, gy + 3);
          ctx.bezierCurveTo(gx + 6, gy - 2, gx + 20, gy, gx + 30, gy);
          ctx.lineTo(gx + gWidth - 30, gy);
          ctx.bezierCurveTo(gx + gWidth - 20, gy, gx + gWidth - 6, gy - 2, gx + gWidth, gy + 3);
          ctx.lineTo(gx + gWidth, gy + 11);
          ctx.lineTo(gx, gy + 11);
          ctx.closePath();
          ctx.fill();
          
          // Subtle ancient gold decorative lacquer line
          ctx.strokeStyle = "rgba(219, 180, 32, 0.65)";
          ctx.lineWidth = 0.65;
          ctx.strokeRect(gx + 2, gy + 1, gWidth - 4, 10);

          // White bone triangular bridges (雁柱)
          ctx.fillStyle = "#ece8d6";
          const strCount = 13;
          const step = gWidth / (strCount + 1);
          
          // Store actual bridge pillar X coordinates for strings to map to
          const bridgeXCoords: number[] = [];
          for (let s = 1; s <= strCount; s++) {
             const sx = gx + s * step;
             bridgeXCoords.push(sx);
             const pyOffset = gy + 1 + Math.abs(Math.sin((s / strCount) * Math.PI) * 4.5);
             
             ctx.beginPath();
             ctx.moveTo(sx - 2, gy + 11);
             ctx.lineTo(sx, pyOffset);
             ctx.lineTo(sx + 2, gy + 11);
             ctx.closePath();
             ctx.fill();
          }

          // Exquisite silver Guzheng Strings (线随着音乐律动 - Dynamic Ondulation strings)
          for (let s = 1; s <= strCount; s++) {
             const sy = gy + 1.2 + (s / strCount) * 8;
             const activeBridgeX = bridgeXCoords[s - 1] || (gx + gWidth * 0.5);
             
             // Dynamic wave tension calculation based on audio pulses to vibrate strings on sound trigger
             const pitchOffset = Math.sin(state.phase * (24.0 + s) + s) * (state.midPulse * 4.2 + state.bassPulse * 2.8);
             
             ctx.strokeStyle = "rgba(236, 232, 214, 0.5)"; 
             ctx.lineWidth = 0.55;
             ctx.beginPath();
             ctx.moveTo(gx + 4, sy);
             // Bend in a bezier curve mapping tension to simulate strings vibrating
             ctx.quadraticCurveTo(activeBridgeX, sy + pitchOffset, gx + gWidth - 4, sy);
             ctx.stroke();
          }
          ctx.restore();

          // 4. Mossy islets/rocks with grass under the left and right lotuses (色调与乐章色调一致)
          const drawMossyIslet = (x: number, y: number, isletScale: number, isMirror: boolean) => {
             ctx.save();
             if (isMirror) {
                ctx.translate(x, y);
                ctx.scale(1, -0.45); // squished reflection
                ctx.globalAlpha = 0.20;
                ctx.translate(0, 4);
             } else {
                ctx.translate(x, y);
                ctx.globalAlpha = 1.0;
              }

             const cInkDark = "rgba(10, 15, 12, 0.85)";      // ink borders
             const cStoneBody1 = "rgba(35, 42, 38, 0.95)";    // charcoal jade rock
             const cStoneBody2 = "rgba(48, 62, 53, 0.92)";    // lighter moss-slate
             const cMossGreen = "rgba(18, 65, 40, 0.96)";     // rich moss
             const cMossGrass = "rgba(14, 46, 28, 0.90)";     // grass blades

             const boulders = [
                { rx: -36 * isletScale, ry: 8 * isletScale, rw: 36 * isletScale, rh: 15 * isletScale, rot: -0.15 },
                { rx: 32 * isletScale, ry: 6 * isletScale, rw: 32 * isletScale, rh: 11 * isletScale, rot: 0.12 },
                { rx: 0, ry: 10 * isletScale, rw: 46 * isletScale, rh: 18 * isletScale, rot: 0.04 },
                { rx: -10 * isletScale, ry: 2 * isletScale, rw: 24 * isletScale, rh: 10 * isletScale, rot: -0.25 }
             ];

             boulders.forEach((b) => {
                ctx.save();
                ctx.translate(b.rx, b.ry);
                ctx.rotate(b.rot);
                ctx.fillStyle = cStoneBody1;
                ctx.strokeStyle = cInkDark;
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.ellipse(0, 0, b.rw, b.rh, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                if (!isMirror) {
                   ctx.fillStyle = cMossGreen;
                   ctx.beginPath();
                   ctx.ellipse(0, -b.rh * 0.35, b.rw * 0.85, b.rh * 0.5, 0, Math.PI, Math.PI * 2);
                   ctx.fill();
                }
                ctx.restore();
             });

             if (!isMirror) {
                // S-curved grass blades swaying
                ctx.strokeStyle = cMossGrass;
                ctx.lineWidth = 0.85 * isletScale;
                ctx.lineCap = "round";

                const grassClusters = [
                   { cx: -26 * isletScale, cy: -2 * isletScale, count: 5, len: 14 * isletScale, dir: -1 },
                   { cx: 8 * isletScale, cy: 0, count: 4, len: 16 * isletScale, dir: 1 },
                   { cx: 28 * isletScale, cy: -1 * isletScale, count: 3, len: 11 * isletScale, dir: 1.2 },
                   { cx: -8 * isletScale, cy: -5 * isletScale, count: 6, len: 18 * isletScale, dir: -0.3 }
                ];

                grassClusters.forEach((cluster) => {
                   const windInfluence = Math.sin(state.phase * 0.95 + cluster.cx) * 0.07;
                   for (let i = 0; i < cluster.count; i++) {
                      const gAngle = (-Math.PI / 2) + (i - cluster.count / 2) * 0.15 + cluster.dir * 0.18 + windInfluence;
                      const len = cluster.len * (0.8 + Math.random() * 0.4);
                      ctx.beginPath();
                      ctx.moveTo(cluster.cx, cluster.cy);
                      ctx.quadraticCurveTo(
                         cluster.cx + Math.cos(gAngle) * len * 0.45 + (cluster.dir > 0 ? 3 : -3),
                         cluster.cy + Math.sin(gAngle) * len * 0.45,
                         cluster.cx + Math.cos(gAngle) * len,
                         cluster.cy + Math.sin(gAngle) * len
                      );
                      ctx.stroke();
                   }
                });
             }
             ctx.restore();
          };

          // Draw mossy stones under the left and right lotuses
          drawMossyIslet(cw * 0.21, centerY + 65, 1.15, true);  // Left Islet Reflection
          drawMossyIslet(cw * 0.21, centerY + 65, 1.15, false); // Left Islet Solid
          drawMossyIslet(cw * 0.80, centerY + 80, 1.35, true);  // Right Islet Reflection
          drawMossyIslet(cw * 0.80, centerY + 80, 1.35, false); // Right Islet Solid
          // 6. Precisely detailed, blooming lotuses and pads (荷花形态保留3个，大小错落有致)
          const lotusPositions = [
             { x: cw * 0.21, y: centerY + 52, size: 14, mode: "fully_opened" as const, phaseShift: 0 },
             { x: cw * 0.52, y: centerY + 108, size: 11, mode: "half_opened" as const, phaseShift: 1 },
             { x: cw * 0.80, y: centerY + 68, size: 19, mode: "fully_opened" as const, phaseShift: 2 }
          ];

           lotusPositions.forEach((lotus, idx) => {
              // Dynamic horizontal and vertical swaying amplified by bass pulse and Perlin dynamic field
              const windX = getNoise(lotus.x, lotus.y, state.phase * 0.4) * 12;
              const lx = lotus.x + Math.cos(state.phase * 0.18 + idx) * (8 + state.bassPulse * 18) + windX;
              const ly = lotus.y + Math.sin(state.phase * 0.45 + idx) * (2 + state.bassPulse * 8);
              
              ctx.save();
              ctx.translate(lx, ly);
              
              // Organic wind and music tilt (rotation) with Perlin wind forces
              const windTilt = getNoise(lx, ly, state.phase * 0.8) * 0.06;
              const musicTilt = Math.sin(state.phase * 1.6 + idx) * (0.02 + state.treblePulse * 0.08) + windTilt;
              ctx.rotate(musicTilt);
              
              // Dynamic music breathing scale: Flower sways and expands with amplitude
              const musicScale = 1.0 + state.bassPulse * 0.18;
              const scale = lotus.size * 0.082 * musicScale; // Harmonized scale factor

              // Traditional Chinese paint pigments matched with current movement color code (色调与乐章色调一致)
              let leafColor = "rgba(18, 102, 85, 0.88)"; // Chinese mineral teal green
              let leafStroke = "rgba(238, 245, 240, 0.82)"; // Pale soft mint-white edge
              let flowerColor = "rgba(212, 55, 62, 0.95)"; // Classical vermilion pigment
              let flowerStroke = "rgba(255, 255, 255, 0.85)"; // White halo outline
              let stemColor = "rgba(18, 102, 85, 0.92)";

              const mov = currentMovement as number;
              if (mov === 1) { // Gong (Earth - Tawny D2B48C)
                 leafColor = "rgba(150, 110, 60, 0.85)";
                 stemColor = "rgba(120, 85, 40, 0.9)";
                 leafStroke = "rgba(245, 235, 215, 0.8)";
                 flowerColor = "rgba(205, 133, 63, 0.95)"; // Peru/Bronze
                 flowerStroke = "rgba(255, 248, 220, 0.9)";
              } else if (mov === 2) { // Shang (Metal - White/Silver E0E0E0)
                 leafColor = "rgba(100, 110, 115, 0.82)"; // Cool slate grey
                 stemColor = "rgba(80, 90, 95, 0.9)";
                 leafStroke = "rgba(240, 245, 245, 0.9)";
                 flowerColor = "rgba(180, 190, 195, 0.95)"; // Shimmering platinum
                 flowerStroke = "rgba(255, 255, 255, 0.95)";
              } else if (mov === 3) { // Jiao (Wood - Green 2E8B57)
                 leafColor = "rgba(22, 90, 55, 0.88)"; // Chinese mineral dark green
                 stemColor = "rgba(18, 75, 45, 0.92)";
                 leafStroke = "rgba(210, 240, 220, 0.88)";
                 flowerColor = "rgba(46, 139, 87, 0.96)"; // Vibrant jade-green flower
                 flowerStroke = "rgba(255, 255, 255, 0.9)";
              } else if (mov === 4) { // Zhi (Fire - Firebrick Crimson B22222)
                 leafColor = "rgba(125, 25, 20, 0.88)"; // Burnt dark red-brown leaf
                 stemColor = "rgba(95, 15, 10, 0.92)";
                 leafStroke = "rgba(255, 205, 180, 0.82)";
                 flowerColor = "rgba(215, 40, 30, 0.98)"; // Radiant glowing phoenix flame scarlet
                 flowerStroke = "rgba(255, 255, 255, 0.9)";
              } else if (mov === 5) { // Yu (Water - Deep Ink black 0a0a0a)
                 leafColor = "rgba(28, 28, 28, 0.88)"; // Pure dark ink wash leaf
                 stemColor = "rgba(18, 18, 18, 0.92)"; // Darker ink
                 leafStroke = "rgba(220, 220, 220, 0.85)";
                 flowerColor = "rgba(40, 40, 40, 0.95)"; // Dark charcoal blossom
                 flowerStroke = "rgba(255, 255, 255, 0.95)";
              }

             // 4a. Slender Curved Stems (荷梗/花茎) rising and curving gracefully from the base
             ctx.strokeStyle = stemColor;
             ctx.lineWidth = 1.0;
             ctx.lineCap = "round";

             // Stem 1 to Open Blossom (Left swing)
             const stem1X = -20 * scale;
             const stem1Y = -34 * scale;
             ctx.beginPath();
             ctx.moveTo(-1, 2 * scale);
             ctx.quadraticCurveTo(-12 * scale, -13 * scale, stem1X, stem1Y);
             ctx.stroke();

             // Stem 2 to Pod (Mid-left rise)
             const stem2X = -8 * scale;
             const stem2Y = -22 * scale;
             ctx.beginPath();
             ctx.moveTo(0, 0);
             ctx.quadraticCurveTo(-4 * scale, -10 * scale, stem2X, stem2Y);
             ctx.stroke();

             // Stem 3 to Closed Bud (Right rise)
             const stem3X = 14 * scale;
             const stem3Y = -42 * scale;
             ctx.beginPath();
             ctx.moveTo(2 * scale, 1 * scale);
             ctx.quadraticCurveTo(8 * scale, -18 * scale, stem3X, stem3Y);
             ctx.stroke();

             // Stem 4 to smaller secondary floating leaf (Far right sweep)
             const stem4X = 26 * scale;
             const stem4Y = -10 * scale;
             ctx.beginPath();
             ctx.moveTo(4 * scale, 2 * scale);
             ctx.quadraticCurveTo(15 * scale, -4 * scale, stem4X, stem4Y);
             ctx.stroke();

             // 4b. Base Large Scalloped Leaf (大荷叶) at bottom foreground
             // Features 9 beautiful wave lobes and radiating white veins
             ctx.save();
             ctx.fillStyle = leafColor;
             ctx.strokeStyle = leafStroke;
             ctx.lineWidth = 0.8;
             ctx.beginPath();
             const baseR = lotus.size * 1.4;
             const numLobes = 9;
             for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.04) {
                // Radial modulation to form wavy scalloped margins exactly like the image, and rippling with bass pulse
                const leafWaviness = getNoise(Math.cos(a) * 8 + idx, Math.sin(a) * 8, state.phase * 1.4) * (0.02 + state.bassPulse * 0.05);
                const lobeFactor = 1.0 + Math.sin(a * numLobes) * (0.07 + state.bassPulse * 0.04) + leafWaviness;
                const rx = Math.cos(a) * baseR * 1.35 * lobeFactor;
                const ry = Math.sin(a) * baseR * 0.58 * lobeFactor;
                if (a === 0) ctx.moveTo(rx, ry);
                else ctx.lineTo(rx, ry);
             }
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Leaf center bright white node
             ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
             ctx.beginPath();
             ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
             ctx.fill();

             // Fine radiating veins extending outward
             ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
             ctx.lineWidth = 0.55;
             for (let j = 0; j < numLobes; j++) {
                const angle = (j / numLobes) * Math.PI * 2;
                const rx = Math.cos(angle) * baseR * 1.35;
                const ry = Math.sin(angle) * baseR * 0.58;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.quadraticCurveTo(rx * 0.5, ry * 0.5 + Math.sin(angle * 2.5) * 1.5, rx * 0.9, ry * 0.9);
                ctx.stroke();
             }
             ctx.restore();

             // 4c. Secondary Smaller Floating Leaf (小叶子)
             ctx.save();
             ctx.translate(stem4X, stem4Y);
             ctx.fillStyle = leafColor;
             ctx.strokeStyle = leafStroke;
             ctx.lineWidth = 0.65;
             ctx.beginPath();
             const sLeafR = lotus.size * 0.62;
             const sNumLobes = 7;
             for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.06) {
                const leafWaviness = getNoise(Math.cos(a) * 6 + idx, Math.sin(a) * 6, state.phase * 1.6) * (0.015 + state.bassPulse * 0.035);
                const lobeFactor = 1.0 + Math.sin(a * sNumLobes) * (0.062 + state.bassPulse * 0.03) + leafWaviness;
                const rx = Math.cos(a) * sLeafR * 1.25 * lobeFactor;
                const ry = Math.sin(a) * sLeafR * 0.55 * lobeFactor;
                if (a === 0) ctx.moveTo(rx, ry);
                else ctx.lineTo(rx, ry);
             }
             ctx.closePath();
             ctx.fill();
             ctx.stroke();

             // Small leaf center
             ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
             ctx.beginPath();
             ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
             ctx.fill();

             // Radiating veins
             ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
             ctx.lineWidth = 0.45;
             for (let j = 0; j < sNumLobes; j++) {
                const angle = (j / sNumLobes) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(angle) * sLeafR * 1.1, Math.sin(angle) * sLeafR * 0.45);
                ctx.stroke();
             }
             ctx.restore();

             // 4d. Lotus Cup Seed Pod (莲蓬) on Stem 2
             ctx.save();
             ctx.translate(stem2X, stem2Y);
             const podW = 5.5 * scale;
             const podH = 7.5 * scale;

             // Draw flared cup profile holding seed capsule
             ctx.beginPath();
             ctx.moveTo(-podW, -podH);
             ctx.lineTo(podW, -podH);
             ctx.quadraticCurveTo(podW * 0.75, 0, 0, 0);
             ctx.quadraticCurveTo(-podW * 0.75, 0, -podW, -podH);
             ctx.closePath();
             ctx.fillStyle = "rgba(18, 92, 75, 0.95)";
             ctx.strokeStyle = flowerStroke;
             ctx.lineWidth = 0.65;
             ctx.fill();
             ctx.stroke();

             // Oval seed deck surface flat-top
             ctx.beginPath();
             ctx.ellipse(0, -podH, podW, podH * 0.32, 0, 0, Math.PI * 2);
             ctx.fillStyle = "rgba(12, 78, 62, 0.98)";
             ctx.fill();
             ctx.stroke();

             // Small yellow seeds nested inside
             ctx.fillStyle = "rgba(224, 180, 40, 0.95)";
             const seedPoints = [
                { x: -podW * 0.5, y: -podH * 0.98 },
                { x: 0, y: -podH * 1.12 },
                { x: podW * 0.5, y: -podH * 0.98 },
                { x: -podW * 0.16, y: -podH * 0.86 },
                { x: podW * 0.16, y: -podH * 0.86 }
             ];
             seedPoints.forEach((pt) => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 0.7, 0, Math.PI * 2);
                ctx.fill();
             });
             ctx.restore();

             // 4e. Pointy Closed Flower Bud (花苞) on Stem 3
             // Teardrop segmented form
             ctx.save();
             ctx.translate(stem3X, stem3Y);
             const budW = 5.5 * scale;
             const budH = 12.8 * scale;
             
             // Base shape
             ctx.beginPath();
             ctx.moveTo(0, -budH);
             ctx.bezierCurveTo(-budW * 1.5, -budH * 0.34, -budW * 0.8, 0, 0, 0);
             ctx.bezierCurveTo(budW * 0.8, 0, budW * 1.5, -budH * 0.34, 0, -budH);
             ctx.closePath();
             ctx.fillStyle = flowerColor;
             ctx.strokeStyle = flowerStroke;
             ctx.lineWidth = 0.75;
             ctx.fill();
             ctx.stroke();

             // Vertical segments overlapping on flower scale
             ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
             ctx.beginPath();
             ctx.moveTo(0, -budH);
             ctx.quadraticCurveTo(-budW * 0.45, -budH * 0.5, 0, 0);
             ctx.moveTo(0, -budH);
             ctx.quadraticCurveTo(budW * 0.45, -budH * 0.5, 0, 0);
             ctx.stroke();
             ctx.restore();

             // 4f. Fully Opened Graceful Pink Lotus Blossom (大盛放荷花) on Stem 1
             // Multi-layered pointy teardrop petal arrangement mirroring the reference layout
             ctx.save();
             ctx.translate(stem1X, stem1Y);

             // Helper to draw clean pointed petals with outlines
             const drawIndividualPetal = (px: number, py: number, rx: number, ry: number, rot: number) => {
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(rot);
                ctx.beginPath();
                ctx.moveTo(0, -ry);
                // Sharp pointy curve
                ctx.quadraticCurveTo(rx * 1.05, -ry * 0.32, rx * 0.12, 0);
                ctx.lineTo(-rx * 0.12, 0);
                ctx.quadraticCurveTo(-rx * 1.05, -ry * 0.32, 0, -ry);
                ctx.closePath();
                ctx.fillStyle = flowerColor;
                ctx.strokeStyle = flowerStroke;
                ctx.lineWidth = 0.85;
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
                ctx.lineWidth = 0.55;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(0, -ry * 0.72);
                ctx.stroke();
                ctx.restore();
             };

             if (lotus.mode === "fully_opened") {
                // Layer 1: Back splayed ultra-wide low backdrop petals (Figure 3)
                drawIndividualPetal(0, 0, 7.5 * scale, 11.2 * scale, -Math.PI / 2.1); 
                drawIndividualPetal(0, 0, 7.5 * scale, 11.2 * scale, Math.PI / 2.1);  
                drawIndividualPetal(0, 0, 8.2 * scale, 12.0 * scale, -Math.PI / 3.2); 
                drawIndividualPetal(0, 0, 8.2 * scale, 12.0 * scale, Math.PI / 3.2);  
             } else {
                // Exquisite calyx teardrop half-opened (Figure 2) base support
                drawIndividualPetal(0, 0, 6.2 * scale, 11.2 * scale, -Math.PI / 3);
                drawIndividualPetal(0, 0, 6.2 * scale, 11.2 * scale, Math.PI / 3);
             }

             if (lotus.mode === "fully_opened") {
                // Layer 2: Intermediate splaying wings (Figure 3)
                drawIndividualPetal(0, 0, 9.2 * scale, 13.8 * scale, -Math.PI / 4.2); 
                drawIndividualPetal(0, 0, 9.2 * scale, 13.8 * scale, Math.PI / 4.2);  
                drawIndividualPetal(0, 0, 9.8 * scale, 14.5 * scale, -Math.PI / 6.2); 
                drawIndividualPetal(0, 0, 9.8 * scale, 14.5 * scale, Math.PI / 6.2);  
             } else {
                // Figure 2: Partially opened wings splayed upward
                drawIndividualPetal(0, 0, 7.2 * scale, 13.5 * scale, -Math.PI / 5);
                drawIndividualPetal(0, 0, 7.2 * scale, 13.5 * scale, Math.PI / 5);
             }

             if (lotus.mode === "fully_opened") {
                // Layer 3: Inner splaying cup and central erect main petals (Figure 3)
                drawIndividualPetal(0, 0, 10.2 * scale, 15.2 * scale, -Math.PI / 9);  
                drawIndividualPetal(0, 0, 10.2 * scale, 15.2 * scale, Math.PI / 9);   
                drawIndividualPetal(0, 0, 10.8 * scale, 15.8 * scale, -Math.PI / 18); 
                drawIndividualPetal(0, 0, 10.8 * scale, 15.8 * scale, Math.PI / 18);  
                drawIndividualPetal(0, 0, 11.2 * scale, 16.5 * scale, -0.05);
                drawIndividualPetal(0, 0, 11.2 * scale, 16.5 * scale, 0.05);
                drawIndividualPetal(0, 0, 9.5 * scale, 17.5 * scale, 0);
             } else {
                // Figure 2: Inner tall vertical calyx enclosure hugging tightly
                drawIndividualPetal(0, 0, 8.2 * scale, 15.2 * scale, -Math.PI / 10);
                drawIndividualPetal(0, 0, 8.2 * scale, 15.2 * scale, Math.PI / 10);
                drawIndividualPetal(0, 0, 8.8 * scale, 16.5 * scale, -Math.PI / 25);
                drawIndividualPetal(0, 0, 8.8 * scale, 16.5 * scale, Math.PI / 25);
             }

             // 4g. Internal Golden Pistil Filament (花蕊)
             // removed due to user request
             if (lotus.mode !== "fully_opened") {
                // Golden stamen heads removed
             }

             ctx.restore();
             
             ctx.restore();
          });

                
          ctx.restore();
        }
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
