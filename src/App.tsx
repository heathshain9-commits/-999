import { useState, useEffect, useRef } from "react";
import { InkCanvas } from "./components/InkCanvas";
import { PoemData, PresetSong } from "./types";
import { motion, AnimatePresence } from "motion/react";
import { CHAPTER_PRESETS } from "./constants";
import { WillowLanding } from "./components/WillowLanding";
import { CameraGestureTracker } from "./components/CameraGestureTracker";
import { PentatonicGuide } from "./components/PentatonicGuide";
import {
  Volume2,
  Play,
  Pause,
  Upload
} from "lucide-react";

const DEFAULT_POEM: PoemData = {
  title: "昆仑谣",
  author: "太和逸士",
  verses: [
    "昆仑万迭迎青汉",
    "一弦清商泛云川",
    "神明引风开太虚",
    "闲卧松下听玉山"
  ],
  translation: "高耸雄伟的昆仑山重重叠叠，琴弦上的鸣响如同流淌在云雾间的山川。神明在太空中开启古老秘境，闲人安然卧在松林下静心聆听玉泉的流淌。",
  visualTheme: {
    backgroundAlpha: 0.15,
    mountainDensity: 4,
    snowy: true,
    birdActivity: 2,
    windSway: 0.8,
    waveStyle: "ripple"
  }
};

interface MovementPoetry {
  title: string;
  sub: string;
  word: string; // BIG characters in brackets
  notes: string[];
  roleTags: string[];
  lines: Array<{ text: string; cue?: string }>;
}

const MOVEMENTS_DATA: Record<number, MovementPoetry> = {
  1: {
    title: "第一乐章",
    sub: "First movement:",
    word: "入 山",
    notes: ["叩问", "风雪寂寥"],
    roleTags: ["琴客 (文人)", "风雪 (环境音)", "孤鹰 (风羽)"],
    lines: [
      { text: "风雪弥漫之中，", cue: "风起" },
      { text: "昆仑万迭迎青汉。" },
      { text: "孤身踏雪寻太古，" },
      { text: "四野空寂唯叹息呵。", cue: "笛低回" }
    ]
  },
  2: {
    title: "第二乐章",
    sub: "Second movement:",
    word: "遇 神",
    notes: ["太虚", "神明威严"],
    roleTags: ["祭司 (主吟)", "太虚 (古音)", "琴魂 (拨奏)"],
    lines: [
      { text: "悬崖尽处现巨掌，", cue: "光华起" },
      { text: "神明开太虚之门。" },
      { text: "莫道凡尘皆蝼蚁，", cue: "弦合鸣" },
      { text: "静听万壑吐清音。" }
    ]
  },
  3: {
    title: "第三乐章",
    sub: "Third movement:",
    word: "天 启",
    notes: ["高潮", "万籁共鸣"],
    roleTags: ["祭司 (主吟)", "萨满鼓 (震音)", "万壑 (多色合鸣)"],
    lines: [
      { text: "星律飞转，极夜忽降，", cue: "神印鸣" },
      { text: "大地的指纹在山川展开！" },
      { text: "沧海山呼而万古震颤，", cue: "惊弦击" },
      { text: "生灵在天律前伏首！" }
    ]
  },
  4: {
    title: "第四乐章",
    sub: "Fourth movement:",
    word: "归 寂",
    notes: ["余音", "万物太和"],
    roleTags: ["鹤影 (流萤归息)", "枯笔 (微澜)", "余音 (杳杳)"],
    lines: [
      { text: "雷劫渐散，一浪余波，", cue: "琴归寂" },
      { text: "天地复归千载之太和。" },
      { text: "飞流落溪玉泉深，" },
      { text: "松风吹拂，大河不泄。", cue: "孤弦终" }
    ]
  },
  5: {
    title: "第五乐章",
    sub: "Fifth movement:",
    word: "万 象",
    notes: ["生机", "神思随形"],
    roleTags: ["化境 (水墨)", "气流 (追踪)", "万象 (和光)"],
    lines: [
      { text: "行到水穷处，", cue: "风烟起" },
      { text: "坐看云起时。" },
      { text: "指点虚空生万象，", cue: "手势引" },
      { text: "墨随心动演生机。" }
    ]
  }
};

import { TransitionCharacter } from './components/TransitionCharacter';

const PENTATONIC_SCALE = [
  { name: "宫 (Gong)", note: "C4", freq: 261.63, pinyin: "gōng", color: "hover:bg-amber-50 border-amber-300" },
  { name: "商 (Shang)", note: "D4", freq: 293.66, pinyin: "shāng", color: "hover:bg-teal-50 border-teal-300" },
  { name: "角 (Jue)", note: "E4", freq: 329.63, pinyin: "jué", color: "hover:bg-stone-50 border-stone-300" },
  { name: "徵 (Zhi)", note: "G4", freq: 392.00, pinyin: "zhǐ", color: "hover:bg-red-50 border-red-300" },
  { name: "羽 (Yu)", note: "A4", freq: 440.00, pinyin: "yǔ", color: "hover:bg-sky-50 border-sky-300" },
  { name: "少宫 (Gong+)", note: "C5", freq: 523.25, pinyin: "shào gōng", color: "hover:bg-amber-100 border-amber-400" },
];

const PRESETS: PresetSong[] = [
  {
    id: "kunlun-yao",
    title: "昆仑谣",
    description: "空灵典雅的行乐，如云中漫步",
    bpm: 72,
    scale: ["C4", "D4", "E4", "G4", "A4", "C5"],
    melody: [0, 1, 3, 4, 3, 5, 4, 3, 2, 1, 3, 0],
    gongType: "c",
  },
  {
    id: "shanhe-liaokuo",
    title: "山河辽阔",
    description: "厚重静谧的古谱，仿峦吐暮雪",
    bpm: 60,
    scale: ["G3", "B3", "C4", "D4", "F4", "G4"],
    melody: [3, 2, 0, 1, 3, 4, 3, 5, 2, 3, 1, 0],
    gongType: "g",
  },
  {
    id: "fengqi-jiuxiao",
    title: "风起九霄",
    description: "激昂壮阔的风云，破阵出苍穹",
    bpm: 88,
    scale: ["F4", "G4", "A4", "C5", "D5", "F5"],
    melody: [1, 2, 4, 2, 5, 4, 2, 1, 4, 2, 0, 1],
    gongType: "f",
  },
  {
    id: "kongshan-xinyu",
    title: "空山新雨",
    description: "清脆细腻的欢歌，溪水逐落英",
    bpm: 92,
    scale: ["D4", "E4", "G4", "A4", "C5", "D5"],
    melody: [0, 2, 1, 3, 2, 5, 4, 3, 5, 2, 1, 0],
    gongType: "d",
  },
  {
    id: "wanxiang-gengxin",
    title: "万象更新",
    description: "飘逸流转的化境，指尖生万物",
    bpm: 80,
    scale: ["A3", "C4", "D4", "E4", "G4", "A4"],
    melody: [0, 2, 3, 5, 4, 2, 5, 3, 2, 1, 0, 4],
    gongType: "d",
  },
];

export default function App() {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [theme] = useState<PoemData>(DEFAULT_POEM);
  const [visualIntensity, setVisualIntensity] = useState(1.2);
  const [activeNoteTrigger, setActiveNoteTrigger] = useState(0);
  const [currentMovement, setCurrentMovement] = useState<number>(1); // Start elegantly on Chapter 1 "入山"
  const [swipeDirection, setSwipeDirection] = useState<number>(0); // -1: Swipe Right, 1: Swipe Left
  const [showLanding, setShowLanding] = useState<boolean>(true); // Restored the landing page by setting default to true

  useEffect(() => {
    // Attempt auto-play without click (may be blocked by browser policy, but satisfies requirement)
    const timer = setTimeout(() => {
       if (!showLanding) {
           initAudio();
           if (audioContextRef.current && audioContextRef.current.state === "suspended") {
               // Browsers often require this to be inside a touch/click handler, but we try
               audioContextRef.current.resume().catch(e => console.log("Autoplay blocked:", e));
           }
           setShowTransition(false); // smoothly fade out character
           if (!customFile) {
               playSequencerCore(); // automatically play
           }
       }
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [boundaryBounce, setBoundaryBounce] = useState<"left" | "right" | null>(null); // Boundary rebound tracking
  const [swipeOffset, setSwipeOffset] = useState<number>(0); // Store horizontal drag displacement in real-time
  const [isSwiping, setIsSwiping] = useState<boolean>(false); // Track active gesture status
  const [gestureSensitivity, setGestureSensitivity] = useState(0.5); // Slider for Camera Gesture Sensitivity
  const [showTransition, setShowTransition] = useState(true); // Automatically show Transition Character to start
  const [handPos, setHandPos] = useState<{x: number, y: number} | null>(null);
  const [showInstrumentTooltip, setShowInstrumentTooltip] = useState(false);

  
  // Audio specific states consolidated into App.tsx to avoid multi-file render lag
  const [activeSong, setActiveSong] = useState<PresetSong>(PRESETS[0]);
  const [volume, setVolume] = useState(0.8);
  const [bpm, setBpm] = useState(PRESETS[0].bpm);
  const [customFile, setCustomFile] = useState<File | null>(null);

  // Web Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const seqTimerRef = useRef<NodeJS.Timeout | null>(null);
  const seqStepRef = useRef(0);

  // Active stems VU indicators
  const vocalVuRef = useRef<HTMLDivElement | null>(null);
  const windVuRef = useRef<HTMLDivElement | null>(null);
  const bassVuRef = useRef<HTMLDivElement | null>(null);
  const ambientVuRef = useRef<HTMLDivElement | null>(null);

  // Gesture Swipe Navigation logic
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const getEventCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    if ('touches' in e && e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if ('changedTouches' in e && e.changedTouches && e.changedTouches.length > 0) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    if ('clientX' in e) {
      return { x: e.clientX, y: e.clientY };
    }
    return null;
  };

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    if (showTransition || currentMovement === 5) return;
    // Prevent capturing gestures on operational elements to prioritize their click responsiveness
    const target = e.target as HTMLElement;
    if (
      target.tagName === "INPUT" || 
      target.tagName === "BUTTON" || 
      target.closest("button") || 
      target.closest("input") || 
      target.closest("label") ||
      target.closest(".no-swipe")
    ) {
      return;
    }
    
    // Automatically initialize/resume Web Audio context on gestural touch start
    initAudio();

    const coords = getEventCoordinates(e);
    if (coords) {
      touchStartX.current = coords.x;
      touchStartY.current = coords.y;
      setIsSwiping(true);
      setSwipeOffset(0);
    }
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (showTransition || currentMovement === 5) return;
    if (touchStartX.current === null || touchStartY.current === null) return;
    const coords = getEventCoordinates(e);
    if (!coords) return;

    const deltaX = coords.x - touchStartX.current;
    const deltaY = coords.y - touchStartY.current;

    // Prioritize horizontal movement
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      setSwipeOffset(deltaX);
    }
  };

  const handleTouchEnd = () => {
    if (showTransition || currentMovement === 5) return;
    if (touchStartX.current === null || touchStartY.current === null) {
      setIsSwiping(false);
      setSwipeOffset(0);
      return;
    }

    const deltaX = swipeOffset;
    
    // Check if the vertical swipe displacement was relatively minor relative to dominant swipe threshold
    if (isSwiping && Math.abs(deltaX) > 55) {
      if (deltaX < 0) {
        // Swipe Left -> Next movement 
        if (currentMovement < 5) {
          setSwipeDirection(1);
          setCurrentMovement(currentMovement + 1);
        } else {
          setBoundaryBounce("right");
          setTimeout(() => setBoundaryBounce(null), 450);
        }
      } else {
        // Swipe Right -> Prev movement
        if (currentMovement > 1) {
          setSwipeDirection(-1);
          setCurrentMovement(currentMovement - 1);
        } else {
          setBoundaryBounce("left");
          setTimeout(() => setBoundaryBounce(null), 450);
        }
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
    setIsSwiping(false);
    setSwipeOffset(0);
  };

  // Camera Spatial Hand Gesture Interface Handlers
  const handleCameraSwipeLeft = () => {
    if (showTransition || currentMovement === 5) return;
    if (currentMovement < 5) {
      setSwipeDirection(1);
      setCurrentMovement(prev => prev + 1);
    } else {
      setBoundaryBounce("right");
      setTimeout(() => setBoundaryBounce(null), 450);
    }
  };

  const handleCameraSwipeRight = () => {
    if (showTransition || currentMovement === 5) return;
    if (currentMovement > 1) {
      setSwipeDirection(-1);
      setCurrentMovement(prev => prev - 1);
    } else {
      setBoundaryBounce("left");
      setTimeout(() => setBoundaryBounce(null), 450);
    }
  };

  const handleCameraIndicator = (offset: number) => {
    if (showTransition) return;
    if (offset !== 0) {
      setIsSwiping(true);
      setSwipeOffset(-offset); // Invert offset so visually left movement of hand slides left visually
    } else {
      setIsSwiping(false);
      setSwipeOffset(0);
    }
  };

  // Bind currentMovement explicitly to the music presets for 1:1 mapping
  useEffect(() => {
    const idx = currentMovement - 1;
    if (idx >= 0 && idx < PRESETS.length) {
      const pSong = PRESETS[idx];
      if (activeSong.id !== pSong.id) {
        stopAllAudio();
        setActiveSong(pSong);
        setBpm(pSong.bpm);
        // Optionally restart sequencer context to sync
        if (isPlayingSeq) {
          setTimeout(() => playSequencerCore(), 50); // Small toggle to cleanly restart
        }
      }
    }
  }, [currentMovement]);

  // Initial atmosphere load
  useEffect(() => {
    // Automatically transition to first chapter from the intro transition character
    const timerId = setTimeout(() => {
       setShowTransition(false);
       if (!customFile) {
          playSequencerCore(); 
       }
    }, 2800);

    const unlockAudio = () => {
      initAudio();
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
      }
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };

    window.addEventListener('click', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    return () => {
      clearTimeout(timerId);
      stopAllAudio();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Web Audio Initializer
  const initAudio = () => {
    if (audioContextRef.current) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const analyserNode = ctx.createAnalyser();
    analyserNode.fftSize = 256;

    const gainNode = ctx.createGain();
    gainNode.gain.value = volume;

    // Route connections
    gainNode.connect(ctx.destination);
    analyserNode.connect(gainNode);

    audioContextRef.current = ctx;
    analyserRef.current = analyserNode;
    gainNodeRef.current = gainNode;
    setAnalyser(analyserNode);
  };

  // Adjust Master Volume dynamically
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  const stopAllAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {}
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (seqTimerRef.current) {
      clearInterval(seqTimerRef.current);
      seqTimerRef.current = null;
    }
    setIsPlayingSeq(false);
    setIsPlaying(false);
  };

  // Synthesize traditional Guzheng string pluck sound dynamically
  const synthesizeGuzhengPluck = (frequency: number) => {
    initAudio();
    const ctx = audioContextRef.current;
    const masterAnalyser = analyserRef.current;
    if (!ctx || !masterAnalyser) return;

    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const pluckGain = ctx.createGain();
    const pluckFilter = ctx.createBiquadFilter();

    osc.type = "sawtooth"; // Rich metallic string buzz
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);

    subOsc.type = "triangle"; // Round base support
    subOsc.frequency.setValueAtTime(frequency * 0.99, ctx.currentTime);

    pluckFilter.type = "lowpass";
    pluckFilter.Q.setValueAtTime(3.0, ctx.currentTime);
    pluckFilter.frequency.setValueAtTime(2200, ctx.currentTime);
    pluckFilter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 1.4);

    pluckGain.gain.setValueAtTime(0.001, ctx.currentTime);
    pluckGain.gain.linearRampToValueAtTime(0.20, ctx.currentTime + 0.008);
    pluckGain.gain.exponentialRampToValueAtTime(0.04, ctx.currentTime + 0.18);
    pluckGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.2);

    osc.connect(pluckFilter);
    subOsc.connect(pluckFilter);
    pluckFilter.connect(pluckGain);
    pluckGain.connect(masterAnalyser);

    osc.start(ctx.currentTime);
    subOsc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 2.3);
    subOsc.stop(ctx.currentTime + 2.3);

    // Notify visual state
    setActiveNoteTrigger((prev) => prev + 1);
  };

  // Play pentatonic note based on five vertical coordinate columns (C4, D4, E4, G4, A4) with reverb/echo simulation
  const playPentatonicNote = (colIndex: number) => {
    initAudio();
    const ctx = audioContextRef.current;
    const masterAnalyser = analyserRef.current;
    if (!ctx || !masterAnalyser) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(e => console.log(e));
    }

    // Frequencies of the five ancient pitches (C4 ~ Gong, D4 ~ Shang, E4 ~ Jue, G4 ~ Zhi, A4 ~ Yu)
    const freqs = [261.63, 293.66, 329.63, 392.00, 440.00];
    const freq = freqs[Math.max(0, Math.min(4, colIndex))];

    const osc = ctx.createOscillator();
    const overtoneOsc = ctx.createOscillator(); // simulating ancient string harmonic
    
    // Create LFO for Guqin vibrato (颤音)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    const noteGain = ctx.createGain();
    const noteFilter = ctx.createBiquadFilter();
    const compressor = ctx.createDynamicsCompressor(); // Prevent clipping

    // Compressor setup to prevent popping
    compressor.threshold.setValueAtTime(-15, ctx.currentTime);
    compressor.knee.setValueAtTime(10, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.01, ctx.currentTime);
    compressor.release.setValueAtTime(0.25, ctx.currentTime);

    // Fundamental sine wave for pure string resonance
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    // Guqin string overtone (slightly detuned triangle for plucked string texture)
    overtoneOsc.type = "triangle";
    overtoneOsc.frequency.setValueAtTime(freq * 2.01, ctx.currentTime); 

    // Vibrato LFO configuration (delayed onset ~0.3s, ~5.5Hz frequency)
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(5.5, ctx.currentTime); 
    
    lfoGain.gain.setValueAtTime(0, ctx.currentTime);
    lfoGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3); // delay vibrato
    lfoGain.gain.linearRampToValueAtTime(freq * 0.015, ctx.currentTime + 0.8); // depth of vibrato

    // Connect LFO to oscillator frequencies
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(overtoneOsc.frequency);

    // Filter setup (start open, then close down to muffle the decay)
    noteFilter.type = "lowpass";
    noteFilter.frequency.setValueAtTime(2500, ctx.currentTime);
    noteFilter.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 1.5);

    // Gain Envelopes - Plucked String (Fast attack, two-stage exponential decay)
    noteGain.gain.setValueAtTime(0, ctx.currentTime);
    noteGain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 0.015); // Slightly softer attack to avoid click
    noteGain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.4);
    noteGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3.0);

    // Routing
    osc.connect(noteFilter);
    overtoneOsc.connect(noteFilter);
    noteFilter.connect(noteGain);
    noteGain.connect(compressor);
    compressor.connect(masterAnalyser);

    // Start & Stop
    lfo.start(ctx.currentTime);
    osc.start(ctx.currentTime);
    overtoneOsc.start(ctx.currentTime);
    
    lfo.stop(ctx.currentTime + 3.5);
    osc.stop(ctx.currentTime + 3.5);
    overtoneOsc.stop(ctx.currentTime + 3.5);

    // Spark visual effects in render sequence
    setActiveNoteTrigger((prev) => prev + 1);
  };

  const [pendingNextChapter, setPendingNextChapter] = useState(false);

  const handleEntryTransition = () => {
    setShowLanding(false);
    setShowTransition(true);
    initAudio();
    if (audioContextRef.current && audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume();
    }
    // `onComplete` of TransitionCharacter will handle the fade out and play.
  };

  const handleAudioEnded = () => {
    stopAllAudio();
    setIsPlaying(false);
    setIsPlayingSeq(false);
    setPendingNextChapter(true);
    setShowTransition(true);
  };

  const handleTransitionComplete = () => {
    if (pendingNextChapter) {
       const idx = PRESETS.findIndex(p => p.id === activeSong.id);
       if (idx !== -1) {
          const nextIdx = (idx + 1) % PRESETS.length;
          const nextSong = PRESETS[nextIdx];
          const nextMovement = nextIdx + 1;
          
          setActiveSong(nextSong);
          setBpm(nextSong.bpm);
          setSwipeDirection(nextIdx === 0 ? -1 : 1);
          setCurrentMovement(nextMovement);
       }
       setPendingNextChapter(false);
    }
    
    // Automatically fade out and play
    setTimeout(() => {
        setShowTransition(false);
        if (!customFile) {
          playSequencerCore();
        }
    }, 800);
  };

  // Starts sequencer dynamically without toggling off if already playing
  const playSequencerCore = () => {
    initAudio();
    stopAllAudio();
    setIsPlayingSeq(true);
    setIsPlaying(true);

    const ctx = audioContextRef.current;
    if (ctx && ctx.state === "suspended") {
      ctx.resume();
    }

    const stepDurationMs = (60 / bpm) * 1000 * 0.5; // Half speed trigger
    seqStepRef.current = 0;
    let totalStepsPlayed = 0;

    const triggerStep = () => {
      if (totalStepsPlayed >= activeSong.melody.length * 4 && !customFile) {
         // Sequence ended
         handleAudioEnded();
         return;
      }

      const melodyIdx = activeSong.melody[seqStepRef.current];
      const stringNote = PENTATONIC_SCALE[melodyIdx % PENTATONIC_SCALE.length];
      synthesizeGuzhengPluck(stringNote.freq);
      seqStepRef.current = (seqStepRef.current + 1) % activeSong.melody.length;
      totalStepsPlayed++;
    };

    triggerStep();
    seqTimerRef.current = setInterval(triggerStep, stepDurationMs);
  };

  // Sync BPM changes during live playback
  useEffect(() => {
    if (isPlayingSeq) {
      stopAllAudio();
      playSequencerCore();
    }
  }, [bpm, activeSong]);

  // Decode and load user mp3/wav files into visualizer loops
  const loadCustomAudioFile = (file: File) => {
    stopAllAudio();
    setCustomFile(file);
    initAudio();

    const reader = new FileReader();
    reader.onload = async (event) => {
      const arrayBuffer = event.target?.result as ArrayBuffer;
      if (!arrayBuffer) return;

      const ctx = audioContextRef.current;
      const masterAnalyser = analyserRef.current;
      if (!ctx || !masterAnalyser) return;

      try {
        setIsPlaying(false);
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        const sourceNode = ctx.createBufferSource();
        sourceNode.buffer = audioBuffer;
        sourceNode.loop = false;
        
        sourceNode.onended = () => {
          if (!isPlayingSeq) { // avoid interfering if it was stopped manually or sequence is playing
             handleAudioEnded();
          }
        };

        sourceNode.connect(masterAnalyser);
        sourceNodeRef.current = sourceNode;

        sourceNode.start(0);
        setIsPlaying(true);
      } catch (err) {
        console.error("Audio Decoding Error:", err);
        alert("无法解码此音频文件，请尝试其他标准的 .mp3 / .wav 伴奏格式。");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const toggleCustomPlay = () => {
    if (!sourceNodeRef.current && customFile) {
      loadCustomAudioFile(customFile);
    } else if (isPlaying) {
      audioContextRef.current?.suspend();
      setIsPlaying(false);
    } else {
      audioContextRef.current?.resume();
      setIsPlaying(true);
    }
  };

  // Active VU Level updates mapping to frequencies dynamically
  useEffect(() => {
    let animId: number;
    const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const updateStemsMeters = () => {
      if (analyser && isPlaying && dataArray) {
        analyser.getByteFrequencyData(dataArray);

        let bass = 0;
        let ambient = 0;
        let vocal = 0;
        let wind = 0;

        for (let i = 0; i < 4; i++) bass += dataArray[i];
        bass /= 4;

        for (let i = 5; i < 12; i++) ambient += dataArray[i];
        ambient /= 7;

        for (let i = 13; i < 28; i++) vocal += dataArray[i];
        vocal /= 15;

        for (let i = 30; i < 60; i++) wind += dataArray[i];
        wind /= 30;

        const scaleMeter = (val: number, amp = 1.35) => {
          return Math.min(100, Math.max(4, (val / 255) * 100 * amp * visualIntensity));
        };

        if (bassVuRef.current) bassVuRef.current.style.width = `${scaleMeter(bass, 1.55)}%`;
        if (ambientVuRef.current) ambientVuRef.current.style.width = `${scaleMeter(ambient, 1.35)}%`;
        if (vocalVuRef.current) vocalVuRef.current.style.width = `${scaleMeter(vocal, 1.45)}%`;
        if (windVuRef.current) windVuRef.current.style.width = `${scaleMeter(wind, 1.65)}%`;

      } else {
        // Idle ambient wavering loops when paused
        const sec = Date.now() / 1000;
        let bVal = Math.sin(sec * 1.6) * 10 + 14;
        let aVal = Math.cos(sec * 0.9) * 8 + 12;
        let vVal = Math.sin(sec * 1.2) * 7 + 10;
        let wVal = Math.cos(sec * 2.3) * 5 + 8;

        if (activeNoteTrigger > 0) {
          const boost = Math.max(0, 30 - ((activeNoteTrigger % 12) * 2.5));
          bVal += boost;
          vVal += boost * 1.2;
        }

        if (bassVuRef.current) bassVuRef.current.style.width = `${Math.min(100, Math.max(4, bVal))}%`;
        if (ambientVuRef.current) ambientVuRef.current.style.width = `${Math.min(100, Math.max(4, aVal))}%`;
        if (vocalVuRef.current) vocalVuRef.current.style.width = `${Math.min(100, Math.max(4, vVal))}%`;
        if (windVuRef.current) windVuRef.current.style.width = `${Math.min(100, Math.max(4, wVal))}%`;
      }

      animId = requestAnimationFrame(updateStemsMeters);
    };

    animId = requestAnimationFrame(updateStemsMeters);
    return () => cancelAnimationFrame(animId);
  }, [analyser, isPlaying, visualIntensity, activeNoteTrigger]);

  const activeMovementData = MOVEMENTS_DATA[currentMovement];

  return (
    <>
      <AnimatePresence>
        {showLanding && (
          <motion.div
            key="willow-landing-portal"
            initial={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "-100vh", filter: "blur(15px)" }}
            transition={{ duration: 0.7, ease: [0.25, 1, 0.5, 1] }}
            className="fixed inset-0 z-50 h-screen w-screen overflow-hidden"
          >
            <WillowLanding onEnter={() => {
              handleEntryTransition();
            }} />
          </motion.div>
        )}
      </AnimatePresence>

      <div 
        onMouseDown={handleTouchStart}
        onMouseMove={handleTouchMove}
        onMouseUp={handleTouchEnd}
        onMouseLeave={handleTouchEnd}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onDragStart={(e) => e.preventDefault()}
        style={{
          transform: boundaryBounce === "left" 
            ? "translateX(16px)" 
            : boundaryBounce === "right" 
              ? "translateX(-16px)" 
              : "translateX(0px)",
          transition: boundaryBounce ? "transform 0.12s ease-out" : "transform 0.45s cubic-bezier(0.25, 1.0, 0.5, 1)",
          touchAction: "none"
        }}
        className="h-screen w-screen bg-gradient-to-br from-[#1c300f] via-[#3d5423] to-[#0a1105] text-stone-900 font-sans px-2 md:px-0 py-3 gap-2 flex flex-col justify-between overflow-hidden select-none relative box-border"
      >
        
        {/* Dynamic Background Bokeh Spot Lights mimicking the physical painting environment */}
      <div className="absolute top-[-80px] left-[-80px] w-[450px] h-[450px] rounded-full bg-[#8fb914]/15 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-50px] right-[-50px] w-[400px] h-[400px] rounded-full bg-[#1b508f]/20 blur-[120px] pointer-events-none" />
      <div className="absolute top-[35%] right-[15%] w-[300px] h-[300px] rounded-full bg-[#95e412]/10 blur-[100px] pointer-events-none" />

      {/* 1. UPPER UTILITY STATUS ROW */}
      <header className="flex justify-between items-center shrink-0 bg-white/10 backdrop-blur-md rounded-2xl px-4 border border-white/10 z-10 w-full max-w-[95%] mx-auto" style={{ height: '6vh' }}>
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-[#dbfa20] flex items-center justify-center text-stone-950 font-serif font-black text-[11px] select-none">
            箎
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-xs font-serif font-black tracking-widest text-[#f5f4ea] uppercase">崑崙琴歌 · 書山河長卷</h1>
            <span className="text-[7.5px] bg-[#dbfa20] text-stone-950 px-1.5 py-0.2 rounded font-bold uppercase tracking-wider select-none">
              Live Scroll Console
            </span>
          </div>
        </div>

        {/* Dynamic description info */}
        <div className="hidden sm:flex items-center gap-3 text-[#ece8d6]">
          <span className="text-[9.5px] font-serif tracking-widest italic opacity-90 max-w-sm truncate">
            {theme.title} · {theme.translation.substring(0, 24)}...
          </span>
          <div className="w-[1px] h-3 bg-white/10" />
          <div className="flex items-center gap-1 text-[8.5px] font-mono tracking-wider text-[#dbfa20]">
            <span className="w-1.5 h-1.5 bg-[#dbfa20] rounded-full animate-pulse"></span>
            COMPACT_CORE
          </div>
        </div>
      </header>

      {/* ==========================================
          2. GENERAL GRID WORKSPACE (Fits exactly into single screen)
          ========================================== */}
      <main className="flex-1 min-h-0 w-full max-w-[95%] mx-auto relative z-10 overflow-hidden flex flex-col justify-between pt-1 pb-1">
        
        {/* Transition Character Overlay (古风转场小人) */}
        <AnimatePresence>
           {showTransition && <TransitionCharacter onComplete={handleTransitionComplete} />}
        </AnimatePresence>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={currentMovement}
            initial={{ opacity: 0, scale: 0.98, y: swipeDirection * 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -swipeDirection * 20 }}
            transition={{ duration: 0.45, ease: [0.25, 0.8, 0.25, 1] }}
            className="w-full h-full flex flex-col gap-2 flex-1 min-h-0 justify-between items-center"
          >
            
            {/* 1. TOP WHITE WORKSPACE CANVAS CARD (Top Visual Core) */}
            <div className="w-full bg-[#eaeaeb] rounded-[36px] p-5 shadow-[0_12px_45px_rgba(0,0,0,0.3)] border border-stone-100 flex flex-col relative min-h-0 overflow-hidden shrink-0" style={{ height: "48vh" }}>
              
              {/* Visual Screen Container */}
              <div className="flex-1 min-h-0 w-full rounded-[24px] overflow-hidden bg-[#f6f3eb] border border-stone-300 shadow-inner relative">
                <InkCanvas
                  analyser={analyser}
                  isPlaying={isPlaying}
                  theme={theme}
                  visualIntensity={visualIntensity}
                  activeNoteTrigger={activeNoteTrigger}
                  currentMovement={currentMovement}
                  movementWord={activeMovementData.word.replace(" ", "")}
                  handPos={handPos}
                  onPlayPentatonicNote={playPentatonicNote}
                />
                <AnimatePresence>
                  {currentMovement === 5 && <PentatonicGuide />}
                </AnimatePresence>
              </div>
            </div>

            {/* 2. MIDDLE LIME-YELLOW BANNER (Horizontal Control Panel) - Refactored for absolute vertical alignment & equal height components */}
            <div 
              className="shrink-0 w-full bg-[#dbfa20] text-stone-900 rounded-[28px] p-4 shadow-xl border border-[#cbd918]/50 relative box-border overflow-visible"
              style={{ height: "24vh", backgroundImage: "radial-gradient(ellipse at center right, rgba(255,255,255,0.45) 0%, transparent 80%)" }}
            >
              <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none z-0">
                {/* Dec Seals stamp */}
                <div className="absolute left-[3%] bottom-[-40%] select-none opacity-5 tracking-tighter font-serif font-black text-stone-950 text-[100px] leading-none pointer-events-none">
                  崑崙
                </div>
              </div>

              {/* Grid Container for 5 Fixed Equal Cards */}
              <div 
                className="w-full h-full relative z-10 grid gap-[10px] box-border p-[10px]"
                style={{ gridTemplateColumns: "repeat(5, 1fr)" }}
              >
                
                {/* Card 1: Operation Guide Card */}
                <div className="bottom-card flex flex-col justify-center items-center bg-white/10 hover:bg-white/15 border border-stone-950/10 hover:border-stone-950/20 rounded-[16px] p-2 md:p-3 text-center select-none font-serif font-black transition-all overflow-hidden relative">
                  <span className="text-[12px] text-stone-950 leading-relaxed font-black whitespace-nowrap truncate w-full">
                    {currentMovement === 5 ? "✋ 挥动手势控制水墨" : "👈👉 左右滑动或拖拽"}
                  </span>
                  <span className="text-[10px] opacity-70 font-sans tracking-tight font-extrabold mt-1 whitespace-nowrap truncate w-full">
                    {currentMovement === 5 ? "触发空灵五声音阶" : "随时切换乐章演奏"}
                  </span>
                </div>

                {/* Card 2: Movement Control Card */}
                <div className="bottom-card flex flex-col justify-center items-center bg-white/10 hover:bg-white/15 border border-stone-950/10 hover:border-stone-950/20 rounded-[16px] p-2 md:p-3 text-center select-none transition-all overflow-hidden relative">
                  {/* Title stacked */}
                  <div className="h-[40px] flex items-center justify-center overflow-visible w-full">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentMovement}
                        initial={{ opacity: 0, filter: "blur(10px)", scale: 0.9 }}
                        animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
                        exit={{ opacity: 0, filter: "blur(10px)", scale: 1.1 }}
                        transition={{ duration: 0.7, ease: [0.19, 1, 0.22, 1] }}
                        className="flex flex-col items-center w-full"
                      >
                        <span className="text-[9.5px] font-sans font-black tracking-widest opacity-60 uppercase truncate w-full text-center">
                          {activeMovementData.sub}
                        </span>
                        <span className="text-md font-serif font-black tracking-widest text-[#181818] whitespace-nowrap truncate w-full text-center">
                          {activeMovementData.title}
                        </span>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                  {/* Horizontal index buttons list */}
                  <div className="flex gap-1 bg-stone-950/15 p-1 rounded-xl no-swipe w-full mt-1.5 justify-between">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        onClick={() => {
                          if (currentMovement !== num) {
                            setSwipeDirection(num > currentMovement ? 1 : -1);
                            setCurrentMovement(num);
                          }
                        }}
                        className={`flex-1 py-1 rounded-lg text-[10.5px] font-serif font-black transition-all cursor-pointer truncate ${
                          currentMovement === num
                            ? "bg-stone-950 text-[#dbfa20] shadow-md scale-105"
                            : "text-stone-800 hover:bg-stone-950/5"
                        }`}
                      >
                        {num === 1 ? "一" : num === 2 ? "二" : num === 3 ? "三" : num === 4 ? "四" : "五"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Card 3: Information Lore Summary */}
                <div className="bottom-card bg-[#fffbf0]/10 hover:bg-[#fffbf0]/20 border border-stone-950/10 hover:border-stone-950/30 rounded-[16px] p-3 md:p-4 text-left transition-all bottom-card-inner">
                  <div className="info-poem w-full truncate mb-2" style={{ whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {CHAPTER_PRESETS[currentMovement]?.poem}
                  </div>
                  <div className="info-desc w-full" style={{ whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    <strong>{CHAPTER_PRESETS[currentMovement]?.mode}：</strong>{CHAPTER_PRESETS[currentMovement]?.musicDesc}
                  </div>
                </div>

                {/* Card 4: 五行 / Calligraphy Verses */}
                <div className="bottom-card flex flex-col justify-center items-center bg-[#fffbf0]/10 hover:bg-[#fffbf0]/15 border border-stone-950/10 hover:border-stone-950/20 rounded-[16px] p-2 text-center select-none overflow-hidden relative">
                  <div className="flex-1 min-w-0 flex flex-col justify-center items-center text-center gap-y-1.5 h-full px-2 overflow-hidden w-full">
                     {activeMovementData.lines.map((ln, idx) => (
                       <div key={idx} className="flex items-center justify-center gap-1.5 text-[12px] md:text-[13px] text-center shrink-0 w-full truncate" style={{ fontFamily: "'KaiTi', 'Noto Serif SC', 'ZCOOL XiaoWei', serif", lineHeight: '1.6', letterSpacing: '1px' }}>
                          <span className="font-extrabold text-[#111111] truncate">{ln.text}</span>
                          {ln.cue && (
                            <span className="text-[9px] md:text-[10px] text-[#8e1d1d] font-black opacity-90 shrink-0 ml-1 pb-0.5 whitespace-nowrap" style={{ letterSpacing: '0.5px' }}>
                               ({ln.cue})
                            </span>
                          )}
                       </div>
                     ))}
                  </div>
                  {/* Legend below the verses */}
                  <div className="border-t border-stone-950/10 w-[80%] pt-1 mt-1 flex justify-center gap-3">
                    {currentMovement === 5 ? (
                      <>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] opacity-75">✋</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">扫五音</span></div>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] opacity-75">🌪</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">惊雷</span></div>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] opacity-75">✨</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">飞旋</span></div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] opacity-75">🕊️</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">抛鸟</span></div>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] opacity-75">⭕</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">脉络</span></div>
                        <div className="flex items-center gap-0.5"><span className="text-[9px] text-stone-950 font-serif">墨</span> <span className="text-[9px] text-stone-900/90 whitespace-nowrap font-bold">晕染</span></div>
                      </>
                    )}
                  </div>
                </div>

                {/* Card 5: Camera Container */}
                <div className="bottom-card camera-container relative rounded-[16px] overflow-hidden shadow-inner border border-stone-950/10 bg-stone-900/30 flex justify-center items-center h-full w-full">
                  <CameraGestureTracker 
                    onSwipeLeft={handleCameraSwipeLeft} 
                    onSwipeRight={handleCameraSwipeRight} 
                    onActivateIndicator={handleCameraIndicator}
                    onHandMove={(x, y) => setHandPos({x, y})}
                    isActive={currentMovement === 5}
                    sensitivity={gestureSensitivity}
                    inline={true}
                    className="w-full h-full absolute inset-0"
                  />
                </div>
              </div>
            </div>

            {/* 3. BOTTOM AUDIO SHELF (approx 12vh fixed) */}
            <div className="shrink-0 w-full flex flex-wrap md:flex-nowrap items-center justify-between gap-3 bg-white/5 backdrop-blur-md border border-white/10 p-2 md:p-3 rounded-[24px]" style={{ height: "12vh" }}>
              
              {/* Playback Controls & Settings */}
              <div className="flex items-center gap-3 shrink-0 overflow-x-auto w-full md:w-auto no-scrollbar pb-1 md:pb-0">
                {/* Compact presets Selector Tag Buttons */}
                <div className="flex gap-1.5 bg-black/40 p-1 rounded-xl shrink-0">
                  {PRESETS.map((pSong) => (
                    <button
                      key={pSong.id}
                      disabled={showTransition}
                      onClick={() => {
                        if (showTransition) return;
                        stopAllAudio();
                        setActiveSong(pSong);
                        setBpm(pSong.bpm);
                        const idx = PRESETS.findIndex(p => p.id === pSong.id);
                        if (idx !== -1) {
                          const nextMovement = idx + 1;
                          if (nextMovement !== currentMovement) {
                            setSwipeDirection(nextMovement > currentMovement ? 1 : -1);
                            setCurrentMovement(nextMovement);
                          }
                        }
                      }}
                      className={`px-3 py-1 rounded-lg text-[10px] font-serif font-bold tracking-widest transition-all whitespace-nowrap ${
                        showTransition ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                      } ${
                        activeSong.id === pSong.id
                          ? "bg-white text-stone-950 shadow-xs scale-105"
                          : "text-stone-300 hover:text-stone-100"
                      }`}
                    >
                      {pSong.title}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5 bg-black/40 px-2 py-1 rounded-xl shrink-0">
                  <input
                    type="file"
                    id="compact-audio-input"
                    accept="audio/*"
                    disabled={showTransition}
                    onChange={(e) => {
                      if (showTransition) return;
                      if (e.target.files && e.target.files[0]) {
                        loadCustomAudioFile(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  {customFile ? (
                    <div className={`flex items-center gap-2 ${showTransition ? "opacity-50" : ""}`}>
                      <span className="text-[9px] font-serif select-none max-w-[80px] truncate text-stone-200 font-bold whitespace-nowrap">
                        📎 {customFile.name}
                      </span>
                      <button
                        onClick={toggleCustomPlay}
                        disabled={showTransition}
                        className={`p-1 rounded shrink-0 ${showTransition ? "text-emerald-700 cursor-not-allowed" : "text-emerald-400 hover:bg-emerald-950"}`}
                      >
                        {isPlaying && !isPlayingSeq ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={() => {
                          if (showTransition) return;
                          stopAllAudio();
                          setCustomFile(null);
                        }}
                        disabled={showTransition}
                        className={`text-[10px] px-1 font-mono shrink-0 ${showTransition ? "text-stone-600 cursor-not-allowed" : "text-stone-400 hover:text-red-500"}`}
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor="compact-audio-input"
                      className={`flex items-center gap-1 px-1.5 py-0.5 text-stone-300 text-[10px] whitespace-nowrap font-serif font-bold ${showTransition ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:text-white"}`}
                    >
                      <Upload className="w-3 h-3" />
                      导入本地音源
                    </label>
                  )}
                </div>
              </div>

              {/* Sliders Modifiers */}
              <div className="flex items-center gap-4 text-xs font-serif font-medium text-stone-300 shrink-0 w-full md:w-auto overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="opacity-80 whitespace-nowrap">画面幅:</span>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    disabled={showTransition}
                    value={visualIntensity}
                    onChange={(e) => setVisualIntensity(parseFloat(e.target.value))}
                    className={`w-14 accent-stone-300 h-1 bg-stone-700/50 rounded-lg ${showTransition ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Volume2 className="w-3.5 h-3.5 opacity-80" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    disabled={showTransition}
                    value={volume}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    className={`w-14 accent-stone-300 h-1 bg-stone-700/50 rounded-lg ${showTransition ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="opacity-80 whitespace-nowrap">手掌移速:</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    disabled={showTransition}
                    value={gestureSensitivity}
                    onChange={(e) => setGestureSensitivity(parseFloat(e.target.value))}
                    className={`w-14 accent-[#dbfa20] h-1 bg-stone-700/50 rounded-lg ${showTransition ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  />
                </div>
              </div>

              {/* VU Meters */}
              <div className="grid grid-cols-4 gap-2 w-full md:w-[320px] shrink-0">
                <div className="space-y-1">
                  <div className="flex justify-between text-[7px] md:text-[8px] font-serif text-[#f4eed5] font-black tracking-widest uppercase">
                    <span>人声</span>
                  </div>
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div ref={vocalVuRef} className="h-full bg-[#dbfa20] transition-all duration-75" style={{ width: "8%" }}></div>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[7px] md:text-[8px] font-serif text-[#f4eed5] font-black tracking-widest uppercase">
                    <span>吹奏类</span>
                  </div>
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div ref={windVuRef} className="h-full bg-orange-400 transition-all duration-75" style={{ width: "10%" }}></div>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[7px] md:text-[8px] font-serif text-[#f4eed5] font-black tracking-widest uppercase">
                    <span>敲击类</span>
                  </div>
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div ref={bassVuRef} className="h-full bg-red-600 transition-all duration-75" style={{ width: "12%" }}></div>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[7px] md:text-[8px] font-serif text-[#f4eed5] font-black tracking-widest uppercase">
                    <span>弹奏/拉弦类</span>
                  </div>
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div ref={ambientVuRef} className="h-full bg-stone-300 transition-all duration-75" style={{ width: "15%" }}></div>
                  </div>
                </div>
              </div>

            </div>

          </motion.div>
        </AnimatePresence>
      </main>

      {/* 3. COMPACT SIGNATURE BASE FOOTER */}
      <footer className="h-4 mt-1 shrink-0 flex justify-between items-center text-[9px] text-[#dacfa2]/45 font-serif max-w-7xl w-full mx-auto select-none pointer-events-none border-t border-white/5 pt-1.5">
        <span>昆仑九谱考 · 听涛视觉学社 2026. Custom Web Audio synth engine.</span>
        <span>Single Viewport Frame. Zero vertical scrolling.</span>
      </footer>
      
      {/* 
        ============================================================
        REAL-TIME TACTILE SWIPE NAVIGATION INTERACTIVE OVERLAY
        ============================================================
      */}
      <AnimatePresence>
        {isSwiping && Math.abs(swipeOffset) > 12 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 15 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed inset-x-0 bottom-24 mx-auto w-max z-[100] pointer-events-none px-6 py-4 rounded-[28px] bg-stone-900/95 backdrop-blur-xl border border-white/10 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.6)] flex flex-col items-center select-none"
          >
            {/* Ink drop circular indicator */}
            <div className="flex items-center gap-6">
              {/* Prior Chapter / Action */}
              <div className={`transition-all duration-200 flex flex-col items-center ${swipeOffset > 0 ? 'opacity-100 scale-105' : 'opacity-35 scale-95'}`}>
                <span className="text-[9px] font-serif text-[#dacfa2]/60 tracking-widest leading-none">
                  {currentMovement > 1 ? "往昔乐章" : "弦律极境"}
                </span>
                <span className="text-sm font-serif font-black text-stone-100 mt-1">
                  {currentMovement > 1 ? `（${MOVEMENTS_DATA[currentMovement - 1].word.replace(" ", "")}）` : "首章入山"}
                </span>
              </div>

              {/* Central Progress Line */}
              <div className="relative w-40 h-8 flex flex-col items-center justify-center">
                {/* Full Line background */}
                <div className="w-full h-[3px] bg-white/10 rounded-full overflow-hidden relative">
                  {/* Progress filler line */}
                  <div 
                    style={{
                      width: `${Math.min(100, Math.floor((Math.abs(swipeOffset) / 55) * 100))}%`,
                      transform: swipeOffset > 0 ? "scaleX(-1)" : "scaleX(1)",
                      transformOrigin: swipeOffset > 0 ? "right" : "left",
                      backgroundColor: (swipeOffset < 0 && currentMovement === 4) || (swipeOffset > 0 && currentMovement === 1) 
                        ? "#b92d28" 
                        : "#dbfa20"
                    }}
                    className="h-full rounded-full transition-all duration-75"
                  />
                </div>

                {/* Micro center anchor/pointer */}
                <div 
                  style={{
                    transform: `translateX(${Math.min(80, Math.max(-80, swipeOffset * 0.85))}px)`
                  }}
                  className="absolute w-3 h-3 rounded-full bg-[#dbfa20] border-2 border-stone-900 shadow-lg flex items-center justify-center transition-transform duration-75"
                >
                  <div className="w-1 h-1 rounded-full bg-stone-900" />
                </div>
              </div>

              {/* Next Chapter / Action */}
              <div className={`transition-all duration-200 flex flex-col items-center ${swipeOffset < 0 ? 'opacity-100 scale-105' : 'opacity-35 scale-95'}`}>
                <span className="text-[9px] font-serif text-[#dacfa2]/60 tracking-widest leading-none">
                  {currentMovement < 4 ? "后续乐章" : "弦律极境"}
                </span>
                <span className="text-sm font-serif font-black text-stone-100 mt-1">
                  {currentMovement < 4 ? `（${MOVEMENTS_DATA[currentMovement + 1].word.replace(" ", "")}）` : "末章归寂"}
                </span>
              </div>
            </div>

            {/* Hint subtitle label */}
            <div className="mt-3 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#dbfa20] animate-pulse" />
              <span className="text-[10px] font-serif text-[#dacfa2]/80 tracking-widest">
                {((swipeOffset < 0 && currentMovement === 4) || (swipeOffset > 0 && currentMovement === 1)) ? (
                  <span className="text-[#e23f39] font-black">已至琴歌无界之极 · 阻尼回弹</span>
                ) : (
                  Math.abs(swipeOffset) >= 55 
                    ? <span className="text-[#dbfa20] font-black">【松手即可进卷】</span> 
                    : `继续拨动以开启新乐章 (进度: ${Math.min(100, Math.floor((Math.abs(swipeOffset) / 55) * 100))}%)`
                )}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  </>
  );
}
