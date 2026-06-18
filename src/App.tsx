import { useState, useEffect, useRef } from "react";
import ReactPlayer from "react-player";
const Player = ReactPlayer as any;
import { InkCanvas } from "./components/InkCanvas";
import { PoemData, PresetSong } from "./types";
import { motion, AnimatePresence } from "motion/react";
import { WillowLanding } from "./components/WillowLanding";
import { CameraGestureTracker } from "./components/CameraGestureTracker";
import {
  Music,
  Bell,
  Wind,
  Flame,
  Waves
} from "lucide-react";

interface ToneDetail {
  id: number;
  name: string;
  title: string;
  organ: string;
  element: string;
  instrument: string;
  icon: string;
  originalPoem: string;
  benefits: string;
  melodies: string;
  bg: string;
  textMuted: string;
  borderColor: string;
}

const TONE_DETAILS: ToneDetail[] = [
  {
    id: 1,
    name: "宫",
    title: "宫调式（脾·土）",
    organ: "脾",
    element: "土",
    instrument: "埙、埙箫、建鼓",
    icon: "Music",
    originalPoem: "宫音慷慨声博大，宛如后土载万物。",
    benefits: "健脾和胃、安神消虑",
    melodies: "《十面埋伏》、《秋湖月夜》、《春江花月夜》",
    bg: "rgba(246, 241, 227, 0.95)",
    textMuted: "text-amber-800/80",
    borderColor: "border-amber-700/20"
  },
  {
    id: 2,
    name: "商",
    title: "商调式（肺·金）",
    organ: "肺",
    element: "金",
    instrument: "编钟、磬、金属乐器",
    icon: "Bell",
    originalPoem: "金商一动秋风凉，清响激越寒玉声。",
    benefits: "宣肺理气、宽胸顺膈",
    melodies: "《阳春白雪》、《将军令》、《大沙里》",
    bg: "rgba(242, 244, 248, 0.95)",
    textMuted: "text-slate-800/80",
    borderColor: "border-slate-400/20"
  },
  {
    id: 3,
    name: "角",
    title: "角调式（肝·木）",
    organ: "肝",
    element: "木",
    instrument: "竹笛、箫、古琴",
    icon: "Wind",
    originalPoem: "春风一弄角声开，青林翠竹万物生。",
    benefits: "疏肝理气、条达气机",
    melodies: "《胡笳十八拍》、《姑苏行》、《江河水》",
    bg: "rgba(235, 247, 241, 0.95)",
    textMuted: "text-emerald-800/80",
    borderColor: "border-emerald-600/20"
  },
  {
    id: 4,
    name: "徵",
    title: "徵调式（心·火）",
    organ: "心",
    element: "火",
    instrument: "古琴、琴瑟、弦乐",
    icon: "Flame",
    originalPoem: "徵音热烈炽如火，急管繁弦动星河。",
    benefits: "强心提神、宣通血脉",
    melodies: "《步步高》、《百鸟朝凤》、《紫竹调》",
    bg: "rgba(253, 242, 242, 0.95)",
    textMuted: "text-rose-800/80",
    borderColor: "border-rose-400/20"
  },
  {
    id: 5,
    name: "羽",
    title: "羽调式（肾·水）",
    organ: "肾",
    element: "水",
    instrument: "琵琶、古筝、琴笙",
    icon: "Waves",
    originalPoem: "羽音幽深如流水，万物归一入虚无。",
    benefits: "滋阴补肾、宁神固本",
    melodies: "《二泉映月》、《梅花三弄》、《听泉》",
    bg: "rgba(240, 240, 245, 0.95)",
    textMuted: "text-indigo-950/85",
    borderColor: "border-indigo-800/15"
  }
];

const getToneIcon = (iconName: string, className = "w-4 h-4") => {
  switch (iconName) {
    case "Music": return <Music className={className} />;
    case "Bell": return <Bell className={className} />;
    case "Wind": return <Wind className={className} />;
    case "Flame": return <Flame className={className} />;
    case "Waves": return <Waves className={className} />;
    default: return <Music className={className} />;
  }
};

const DEFAULT_POEM: PoemData = {
  title: "昆仑谣之五音疗愈",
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
    word: "入 山 . 脾",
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
    word: "遇 神 . 肺",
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
    word: "天 启 . 肝",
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
    word: "归 寂 . 心",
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
    word: "万 象 . 肾",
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

const NOTE_FREQS: Record<string, number> = {
  "C3": 130.81, "D3": 146.83, "E3": 164.81, "F3": 174.61, "G3": 196.00, "A3": 220.00, "B3": 246.94,
  "C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.00, "A4": 440.00, "B4": 493.88,
  "C5": 523.25, "D5": 587.33, "E5": 659.25, "F5": 698.46, "G5": 783.99, "A5": 880.00, "B5": 987.77,
};

const getNoteFrequency = (note: string): number => {
  return NOTE_FREQS[note] || 261.63;
};

const PRESETS: PresetSong[] = [
  {
    id: "kunlun-yao",
    title: "昆仑谣",
    description: "【宫调式】土 · 脾 · 梅（沉稳、厚重、大地的律动）",
    bpm: 65,
    audioUrl: "/gong.mp3",
    youtubeUrl: "https://www.youtube.com/watch?v=uK8iV5w6W50",
    scale: ["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5"],
    melody: [4, 3, 4, 5, 4, 3, 2, 7, 6, 3, 2, 1, 0, 1, 2, 1, 0],
    gongType: "c",
  },
  {
    id: "shanhe-liaokuo",
    title: "山河辽阔",
    description: "【商调式】金 · 肺 · 竹（清冷、肃杀、金戈铁马的刚性）",
    bpm: 95,
    audioUrl: "/shang.mp3",
    youtubeUrl: "https://www.youtube.com/watch?v=Vl8qQ2eE7pU",
    scale: ["D3", "E3", "G3", "A3", "C4", "D4", "E4", "G4"],
    melody: [0, 2, 3, 3, 4, 3, 5, 5, 6, 7, 6, 5, 3, 2, 3, 5],
    gongType: "g",
  },
  {
    id: "fengqi-jiuxiao",
    title: "风起九霄",
    description: "【角调式】木 · 肝 · 兰（生发、蔓延、螺旋上升的朝气）",
    bpm: 80,
    audioUrl: "/jue.mp3",
    youtubeUrl: "https://www.youtube.com/watch?v=2nE1o_k1fEM",
    scale: ["E3", "G3", "A3", "C4", "D4", "E4", "G4", "A4"],
    melody: [0, 2, 3, 5, 6, 7, 4, 5, 4, 3, 2, 0, 1, 3, 2],
    gongType: "f",
  },
  {
    id: "kongshan-xinyu",
    title: "空山新雨",
    description: "【徵调式】火 · 心 · 菊（热烈、跳跃、澎湃的脉动）",
    bpm: 110,
    audioUrl: "/zhi.mp3",
    youtubeUrl: "https://www.youtube.com/watch?v=-EWIfaK6G2Q",
    scale: ["G3", "A3", "C4", "D4", "E4", "G4", "A4", "C5"],
    melody: [5, 4, 5, 6, 7, 5, 4, 3, 2, 3, 6, 5, 7, 6, 5],
    gongType: "d",
  },
  {
    id: "wanxiang-gengxin",
    title: "万象更新",
    description: "【羽调式】水 · 肾 · 万象（静谧、幽深、收敛、万象归一）",
    bpm: 55,
    audioUrl: "/yu.mp3",
    youtubeUrl: "https://www.youtube.com/watch?v=hO3i9pLhCkk",
    scale: ["A3", "C4", "D4", "E4", "G4", "A4", "C5", "D5"],
    melody: [0, 3, 5, 4, 3, 2, 4, 5, 6, 7, 6, 5, 3, 2, 1, 0],
    gongType: "d",
  },
];

export default function App() {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [theme] = useState<PoemData>(DEFAULT_POEM);
  const [visualIntensity] = useState(1.2);
  const [activeNoteTrigger, setActiveNoteTrigger] = useState(0);
  const [currentMovement, setCurrentMovement] = useState<number>(1); // Start elegantly on Chapter 1 "入山"
  const [swipeDirection, setSwipeDirection] = useState<number>(0); // -1: Swipe Right, 1: Swipe Left
  const [showLanding, setShowLanding] = useState<boolean>(true); // Restored the landing page by setting default to true
  const [showTransition, setShowTransition] = useState(true); // Automatically show Transition Character to start
  const [boundaryBounce, setBoundaryBounce] = useState<"left" | "right" | null>(null); // Boundary rebound tracking
  const [swipeOffset, setSwipeOffset] = useState<number>(0); // Store horizontal drag displacement in real-time
  const [isSwiping, setIsSwiping] = useState<boolean>(false); // Track active gesture status
  
  const [showHealingPopup, setShowHealingPopup] = useState(false);
  const [healedOrgan, setHealedOrgan] = useState("");

  const [gestureSensitivity] = useState(0.5); // Slider for Camera Gesture Sensitivity
  const [handPos, setHandPos] = useState<{x: number, y: number} | null>(null);
  const [isCameraEnabled, setIsCameraEnabled] = useState<boolean>(false); // Disabled by default to stop unwanted automatic chapter transitions
  const [showGuideModal, setShowGuideModal] = useState<boolean>(true); // Guide model popup for TCM Body Interaction on init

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
  // 15 seconds timer mechanism
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && !showTransition && !showLanding) {
      timer = setTimeout(() => {
        let organName = "";
        switch (currentMovement) {
          case 1: organName = "脾脏"; break;
          case 2: organName = "肺脏"; break;
          case 3: organName = "肝脏"; break;
          case 4: organName = "心脏"; break;
          case 5: organName = "肾脏"; break;
        }
        setHealedOrgan(organName);
        setShowHealingPopup(true);
        // Automatically hide after 5 seconds
        setTimeout(() => setShowHealingPopup(false), 5000);
      }, 15000);
    }
    return () => {
      clearTimeout(timer);
      setShowHealingPopup(false);
    };
  }, [isPlaying, currentMovement, showTransition, showLanding]);
  const MOVEMENT_TONE_MAP: Record<number, string> = {
    1: "gong",
    2: "shang",
    3: "jue",
    4: "zhi",
    5: "yu"
  };

  const [musicStatus, setMusicStatus] = useState<Record<string, { exists: boolean; size: number }>>({
    gong: { exists: false, size: 0 },
    shang: { exists: false, size: 0 },
    jue: { exists: false, size: 0 },
    zhi: { exists: false, size: 0 },
    yu: { exists: false, size: 0 },
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentGenTone, setCurrentGenTone] = useState<string | null>(null);
  const [genMessage, setGenMessage] = useState("");

  const checkMusicStatus = async () => {
    try {
      const res = await fetch("/api/music-status");
      if (res.ok) {
        const data = await res.json();
        if (data.status) {
          setMusicStatus(data.status);
        }
      }
    } catch (err) {
      console.warn("Failed checking music status:", err);
    }
  };

  useEffect(() => {
    checkMusicStatus();
  }, []);

  const handleGenerateMusic = async (toneName: string) => {
    setIsGenerating(true);
    setCurrentGenTone(toneName);
    setGenMessage("连接昆仑天籁 AI 谱曲服务...");
    try {
      const res = await fetch("/api/generate-music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tone: toneName }),
      });
      
      const result = await res.json();
      const isFallback = result.allFallback || result.results?.some((r: any) => r.status === "fallback");
      
      if (isFallback) {
        setGenMessage("🌟 已无缝启用「五音古乐高真声学物理引擎」！");
      } else {
        setGenMessage("✨ 专属 AI 大师山河音乐替换完毕！");
      }
      
      await checkMusicStatus();
      
      // Force reload the active movement's background music
      stopAllAudio();
      setTimeout(() => {
        playSequencerCore();
      }, 300);

      setTimeout(() => {
        setGenMessage("");
        setCurrentGenTone(null);
        setIsGenerating(false);
      }, 3500);
    } catch (err: any) {
      console.error(err);
      setGenMessage("❌ 谱曲异常，进入物理合成。");
      setTimeout(() => {
        setGenMessage("");
        setCurrentGenTone(null);
        setIsGenerating(false);
      }, 2500);
    }
  };

  // Audio specific states consolidated into App.tsx to avoid multi-file render lag
  const [activeSong, setActiveSong] = useState<PresetSong>(PRESETS[0]);
  const [volume] = useState(0.8);
  const [useYoutubeFallback] = useState(false);
  const [bpm, setBpm] = useState(PRESETS[0].bpm);
  const customFile = null;
  const errorMessage = null;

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
    if (showTransition) return;
    // Prevent capturing gestures on operational elements to prioritize their click responsiveness
    const target = e.target as HTMLElement;
    if (
      target.tagName === "INPUT" || 
      target.tagName === "BUTTON" || 
      target.closest("button") || 
      target.closest("input") || 
      target.closest("label") ||
      target.closest("canvas") ||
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
    if (showTransition) return;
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
    if (showTransition) return;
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
    if (showTransition) return;
    if (currentMovement < 5) {
      setSwipeDirection(1);
      setCurrentMovement(prev => prev + 1);
    } else {
      setBoundaryBounce("right");
      setTimeout(() => setBoundaryBounce(null), 450);
    }
  };

  const handleCameraSwipeRight = () => {
    if (showTransition) return;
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

  const handleOrganTrigger = (movementNum: number) => {
    if (showTransition) return;
    if (currentMovement !== movementNum) {
      setSwipeDirection(movementNum > currentMovement ? 1 : -1);
      setCurrentMovement(movementNum);
    }
  };

  // Bind currentMovement explicitly to the music presets for 1:1 mapping
  useEffect(() => {
    const idx = currentMovement - 1;
    if (idx >= 0 && idx < PRESETS.length) {
      const pSong = PRESETS[idx];
      if (activeSong.id !== pSong.id) {
        if (!sourceNodeRef.current) {
          stopAllAudio();
        }
        setActiveSong(pSong);
        setBpm(pSong.bpm);
        // Optionally restart sequencer context to sync
        if (isPlayingSeq && !sourceNodeRef.current) {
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

  const trackGainRef = useRef<GainNode | null>(null);

  // Adjust Master Volume dynamically
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  const stopAllAudio = () => {
    if (sourceNodeRef.current && audioContextRef.current) {
      try {
        if (trackGainRef.current) {
          const gainNode = trackGainRef.current;
          gainNode.gain.cancelScheduledValues(audioContextRef.current.currentTime);
          gainNode.gain.setValueAtTime(gainNode.gain.value, audioContextRef.current.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.001, audioContextRef.current.currentTime + 1.5);
          const oldSource = sourceNodeRef.current;
          setTimeout(() => {
            try { oldSource.stop(); } catch(e){}
            oldSource.disconnect();
          }, 1600);
        } else {
          sourceNodeRef.current.stop();
          sourceNodeRef.current.disconnect();
        }
      } catch (e) {}
      sourceNodeRef.current = null;
    }
    
    if (seqTimerRef.current) {
      clearInterval(seqTimerRef.current);
      seqTimerRef.current = null;
    }
    setIsPlayingSeq(false);
    setIsPlaying(false);
  };

  const synthesizeTraditionalInstrument = (frequency: number, movementNum: number) => {
    initAudio();
    const ctx = audioContextRef.current;
    const masterAnalyser = analyserRef.current;
    if (!ctx || !masterAnalyser) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    // Notify visual state
    setActiveNoteTrigger((prev) => prev + 1);

    const dest = masterAnalyser;

    if (movementNum === 1) {
      // --- 1. 埙 / 古琴 (Xun / Guqin) - Gong Earth (宫调) ---
      // Hollow, breathy wind (Xun) + deep resonating low string rumble
      const windOsc = ctx.createOscillator();
      const windGain = ctx.createGain();
      const windFilter = ctx.createBiquadFilter();

      windOsc.type = "sine";
      windOsc.frequency.setValueAtTime(frequency, ctx.currentTime);
      
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(4.5, ctx.currentTime);
      lfoGain.gain.setValueAtTime(2.5, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(windOsc.frequency);

      windFilter.type = "lowpass";
      windFilter.frequency.setValueAtTime(800, ctx.currentTime);

      windGain.gain.setValueAtTime(0.001, ctx.currentTime);
      windGain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
      windGain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.6);
      windGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);

      windOsc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(dest);

      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "triangle";
      subOsc.frequency.setValueAtTime(frequency * 0.5, ctx.currentTime);

      subGain.gain.setValueAtTime(0.001, ctx.currentTime);
      subGain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.02);
      subGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.2);
      subGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.0);

      subOsc.connect(subGain);
      subGain.connect(dest);

      lfo.start(ctx.currentTime);
      windOsc.start(ctx.currentTime);
      subOsc.start(ctx.currentTime);

      lfo.stop(ctx.currentTime + 2.0);
      windOsc.stop(ctx.currentTime + 2.0);
      subOsc.stop(ctx.currentTime + 2.0);

    } else if (movementNum === 2) {
      // --- 2. 编钟 / 青磬 (Bianzhong Chimes) - Shang Metal (商调) ---
      // Metal bells with rich metallic overtones & crystal long ringing resonance
      const metalGain = ctx.createGain();
      metalGain.connect(dest);

      const fOsc = ctx.createOscillator();
      fOsc.type = "sine";
      fOsc.frequency.setValueAtTime(frequency, ctx.currentTime);

      const overtones = [1.5, 2.76, 3.4, 4.2];

      overtones.forEach((ratio, i) => {
        const oOsc = ctx.createOscillator();
        const oGain = ctx.createGain();
        oOsc.type = "sine";
        oOsc.frequency.setValueAtTime(frequency * ratio, ctx.currentTime);
        
        oGain.gain.setValueAtTime(0.04 / (i + 1), ctx.currentTime);
        oGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3 * (3 - i));
        
        oOsc.connect(oGain);
        oGain.connect(metalGain);
        oOsc.start(ctx.currentTime);
        oOsc.stop(ctx.currentTime + 2.0);
      });

      metalGain.gain.setValueAtTime(0.001, ctx.currentTime);
      metalGain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.005);
      metalGain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.3);
      metalGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.2);

      fOsc.connect(metalGain);
      fOsc.start(ctx.currentTime);
      fOsc.stop(ctx.currentTime + 2.5);

    } else if (movementNum === 3) {
      // --- 3. 竹笛 + 古琴 (Dizi + Guqin) - Jue Wood (角调) ---
      // Airy flute with breath start chirp and soft sweet vibrato, plus a warm Guqin bass string pluck
      const fluteOsc = ctx.createOscillator();
      const fluteGain = ctx.createGain();
      const fluteFilter = ctx.createBiquadFilter();

      const highFreq = frequency * 1.02;
      fluteOsc.type = "triangle";
      fluteOsc.frequency.setValueAtTime(highFreq, ctx.currentTime);
      fluteOsc.frequency.exponentialRampToValueAtTime(frequency, ctx.currentTime + 0.06);

      const fluteLfo = ctx.createOscillator();
      const fluteLfoGain = ctx.createGain();
      fluteLfo.frequency.setValueAtTime(6.2, ctx.currentTime);
      fluteLfoGain.gain.setValueAtTime(3.8, ctx.currentTime);
      fluteLfo.connect(fluteLfoGain);
      fluteLfoGain.connect(fluteOsc.frequency);

      const noiseOsc = ctx.createOscillator();
      noiseOsc.type = "sawtooth";
      noiseOsc.frequency.setValueAtTime(4500, ctx.currentTime);
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.setValueAtTime(2000, ctx.currentTime);
      noiseFilter.Q.setValueAtTime(1.5, ctx.currentTime);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.03, ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);

      noiseOsc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);

      fluteFilter.type = "lowpass";
      fluteFilter.frequency.setValueAtTime(1400, ctx.currentTime);

      fluteGain.gain.setValueAtTime(0.001, ctx.currentTime);
      fluteGain.gain.linearRampToValueAtTime(0.20, ctx.currentTime + 0.04);
      fluteGain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.5);
      fluteGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);

      fluteOsc.connect(fluteFilter);
      fluteFilter.connect(fluteGain);
      fluteGain.connect(dest);

      fluteLfo.start(ctx.currentTime);
      fluteOsc.start(ctx.currentTime);
      noiseOsc.start(ctx.currentTime);

      fluteLfo.stop(ctx.currentTime + 1.5);
      fluteOsc.stop(ctx.currentTime + 1.5);
      noiseOsc.stop(ctx.currentTime + 0.2);

      // Deep Guqin Accompaniment Pluck (randomly skips to create space)
      if (Math.random() > 0.3) {
        const qinOsc = ctx.createOscillator();
        const qinGain = ctx.createGain();
        qinOsc.type = "sawtooth";
        qinOsc.frequency.setValueAtTime(frequency * 0.5, ctx.currentTime); // one octave lower
        
        const qinFilter = ctx.createBiquadFilter();
        qinFilter.type = "lowpass";
        qinFilter.frequency.setValueAtTime(800, ctx.currentTime);
        qinFilter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 1.0);

        qinGain.gain.setValueAtTime(0.001, ctx.currentTime);
        qinGain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.01);
        qinGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

        qinOsc.connect(qinFilter);
        qinFilter.connect(qinGain);
        qinGain.connect(dest);

        qinOsc.start(ctx.currentTime);
        qinOsc.stop(ctx.currentTime + 1.5);
      }

    } else if (movementNum === 4) {
      // --- 4. 琵琶 (Pipa) - Zhi Fire (徵调) ---
      // Sharp, rapid string pluck. Plays double plucks to simulate classic continuous technique
      const playPipaPluck = (timeOffset: number, volFactor: number) => {
        const osc = ctx.createOscillator();
        const pluckGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(frequency * 1.005, ctx.currentTime + timeOffset);

        filter.type = "highpass";
        filter.frequency.setValueAtTime(250, ctx.currentTime + timeOffset);

        pluckGain.gain.setValueAtTime(0.001, ctx.currentTime + timeOffset);
        pluckGain.gain.linearRampToValueAtTime(0.20 * volFactor, ctx.currentTime + timeOffset + 0.005);
        pluckGain.gain.exponentialRampToValueAtTime(0.01 * volFactor, ctx.currentTime + timeOffset + 0.08);
        pluckGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + timeOffset + 0.3);

        osc.connect(filter);
        filter.connect(pluckGain);
        pluckGain.connect(dest);

        osc.start(ctx.currentTime + timeOffset);
        osc.stop(ctx.currentTime + timeOffset + 0.4);
      };

      playPipaPluck(0, 1.0);
      playPipaPluck(0.08, 0.75);

    } else {
      // --- 5. 古筝 (Guzheng) - Yu Water (羽调) ---
      // Beautiful rolling ancient Guzheng (古筝) plucking cascades with authentic left-hand vibrato (揉弦)
      const playGuzhengPluck = (timeOffset: number, pitchMult: number, volFactor: number) => {
        const osc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const pluckGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        // Fundamental pitch
        const baseFreq = frequency * pitchMult;
        
        osc.type = "triangle";
        osc.frequency.setValueAtTime(baseFreq, ctx.currentTime + timeOffset);

        // Overtone for classic Guzheng metallic string pluck
        subOsc.type = "sine";
        subOsc.frequency.setValueAtTime(baseFreq * 2.0, ctx.currentTime + timeOffset);

        // Left hand Rou Xian (vibrato) LFO simulation
        const vibratoLfo = ctx.createOscillator();
        const vibratoGain = ctx.createGain();
        vibratoLfo.frequency.setValueAtTime(5.5, ctx.currentTime + timeOffset); // 5.5Hz natural vibrato
        vibratoGain.gain.setValueAtTime(baseFreq * 0.008, ctx.currentTime + timeOffset); // Subtle pitch bend
        
        vibratoLfo.connect(vibratoGain);
        vibratoGain.connect(osc.frequency);
        vibratoGain.connect(subOsc.frequency);

        // Sweeping lowpass filter: starts bright and warm, closes into a mellow tone
        filter.type = "lowpass";
        filter.Q.setValueAtTime(1.8, ctx.currentTime + timeOffset);
        filter.frequency.setValueAtTime(2200, ctx.currentTime + timeOffset);
        filter.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + timeOffset + 1.5);

        // Pluck volume envelope (rapid attack, high-quality exponential decay)
        pluckGain.gain.setValueAtTime(0.001, ctx.currentTime + timeOffset);
        pluckGain.gain.linearRampToValueAtTime(0.18 * volFactor, ctx.currentTime + timeOffset + 0.006);
        pluckGain.gain.exponentialRampToValueAtTime(0.04 * volFactor, ctx.currentTime + timeOffset + 0.25);
        pluckGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + timeOffset + 2.0);

        osc.connect(filter);
        subOsc.connect(filter);
        filter.connect(pluckGain);
        pluckGain.connect(dest);

        vibratoLfo.start(ctx.currentTime + timeOffset);
        osc.start(ctx.currentTime + timeOffset);
        subOsc.start(ctx.currentTime + timeOffset);

        vibratoLfo.stop(ctx.currentTime + timeOffset + 2.1);
        osc.stop(ctx.currentTime + timeOffset + 2.1);
        subOsc.stop(ctx.currentTime + timeOffset + 2.1);
      };

      // Realize the classic Guzheng 3-note glissando (历音) cascade
      playGuzhengPluck(0, 1.0, 1.0);       // Main string note
      playGuzhengPluck(0.12, 1.25, 0.45);  // Pentatonic third cascade (Jue)
      playGuzhengPluck(0.24, 1.5, 0.3);    // Pentatonic fifth cascade (Zhi)
      playGuzhengPluck(0.36, 2.0, 0.15);   // High-octave resonance (Gong)

      // Add a sustained, evolving crystal bowl pad for the ethereal ambient effect
      if (Math.random() > 0.4) {
        const padOsc = ctx.createOscillator();
        const padGain = ctx.createGain();
        padOsc.type = "sine";
        padOsc.frequency.setValueAtTime(frequency * 0.5, ctx.currentTime); // octave lower

        // Gentle chorusing
        const chorusOsc = ctx.createOscillator();
        chorusOsc.type = "sine";
        chorusOsc.frequency.setValueAtTime(frequency * 0.5 + 1.5, ctx.currentTime); // slight detune

        padGain.gain.setValueAtTime(0.001, ctx.currentTime);
        padGain.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 1.0);
        padGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 4.0);

        padOsc.connect(padGain);
        chorusOsc.connect(padGain);
        padGain.connect(dest);

        padOsc.start(ctx.currentTime);
        chorusOsc.start(ctx.currentTime);
        padOsc.stop(ctx.currentTime + 4.0);
        chorusOsc.stop(ctx.currentTime + 4.0);
      }
    }
  };

  // Play pentatonic note based on five vertical coordinate columns (C4, D4, E4, G4, A4) with reverb/echo simulation
  const playPentatonicNote = (colIndex: number) => {
    if (activeSong && activeSong.scale) {
      const scaleDegree = activeSong.scale[Math.max(0, Math.min(activeSong.scale.length - 1, colIndex))];
      const freq = getNoteFrequency(scaleDegree);
      synthesizeTraditionalInstrument(freq, currentMovement);
    } else {
      const freqs = [261.63, 293.66, 329.63, 392.00, 440.00];
      const freq = freqs[Math.max(0, Math.min(4, colIndex))];
      synthesizeTraditionalInstrument(freq, currentMovement);
    }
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
  const playSequencerCore = async () => {
    initAudio();
    stopAllAudio();
    setIsPlayingSeq(true);
    setIsPlaying(false);

    const ctx = audioContextRef.current;
    if (ctx && ctx.state === "suspended") {
      ctx.resume();
    }

    if (useYoutubeFallback && activeSong.youtubeUrl) {
       // Using embedded YouTube for high-fidelity original traditional music!
       setIsPlaying(true);
       
       // Feed a gentle sweeping sine drone into the analyser so the visualizer ink still flows beautifully
       if (ctx && analyserRef.current) {
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = getNoteFrequency(activeSong.scale[0]) / 2; 
          gainNode.gain.value = 0.03; 
          
          const lfo = ctx.createOscillator();
          lfo.frequency.value = 0.2; // Slow sweep
          const lfoGain = ctx.createGain();
          lfoGain.gain.value = 0.02;
          lfo.connect(lfoGain);
          lfoGain.connect(gainNode.gain);
          
          osc.connect(gainNode);
          gainNode.connect(analyserRef.current);
          osc.start();
          lfo.start();
          
          // Hack to allow stopAllAudio to silence the drone
          sourceNodeRef.current = osc as unknown as AudioBufferSourceNode;
       }
       return;
    }

    if (activeSong.audioUrl) {
      try {
        const response = await fetch(activeSong.audioUrl);
        if (response.ok) {
          const contentType = response.headers.get("content-type") || "";
          if (contentType.includes("text/html") || contentType.includes("application/xhtml+xml")) {
            throw new Error("Target audio file is not generated yet (received SPA HTML). Defaulting to high-quality real-time synth.");
          }
          const arrayBuffer = await response.arrayBuffer();
          const masterAnalyser = analyserRef.current;
          if (ctx && masterAnalyser) {
            const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
            const sourceNode = ctx.createBufferSource();
            sourceNode.buffer = audioBuffer;
            sourceNode.loop = true; // Auto-loop the preset song
            sourceNode.onended = () => {
               if (!isPlayingSeq) handleAudioEnded();
            };
            const trackGain = ctx.createGain();
            trackGain.gain.setValueAtTime(0.001, ctx.currentTime);
            trackGain.gain.exponentialRampToValueAtTime(1.0, ctx.currentTime + 1.5);
            trackGain.connect(masterAnalyser);
            trackGainRef.current = trackGain;

            sourceNode.connect(trackGain);
            sourceNodeRef.current = sourceNode;
            sourceNode.start(0);
            setIsPlaying(true);
            return; // Successfully played from URL
          }
        }
      } catch (err) {
        console.warn("Failed to load preset audioUrl, falling back to synth:", err);
      }
    }

    // --- Synthesizer Fallback ---
    setIsPlaying(true);
    const stepDurationMs = (60 / bpm) * 1000 * 0.5; // Half speed trigger
    seqStepRef.current = 0;
    let totalStepsPlayed = 0;

    const triggerStep = () => {
      const melodyIdx = activeSong.melody[seqStepRef.current];
      const scaleDegree = activeSong.scale[melodyIdx % activeSong.scale.length];
      const freq = getNoteFrequency(scaleDegree);
      synthesizeTraditionalInstrument(freq, currentMovement);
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
  const activeTone = TONE_DETAILS.find((t) => t.id === currentMovement) || TONE_DETAILS[0];

  return (
    <>
      <AnimatePresence>
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-8 left-1/2 z-[9999] bg-red-900/90 text-white px-4 py-2 rounded-lg shadow-lg text-sm text-center border border-red-500/30"
          >
            {errorMessage}
          </motion.div>
        )}
      </AnimatePresence>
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

      {/* Hidden ReactPlayer for authentic traditional Chinese audio reproduction */}
      {useYoutubeFallback && activeSong.youtubeUrl && (
         <div className="hidden">
           <Player
             url={activeSong.youtubeUrl}
             playing={isPlayingSeq}
             volume={volume}
             loop={true}
             width="0"
             height="0"
           />
         </div>
      )}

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
        className="fixed inset-0 bg-gradient-to-br from-[#1c300f] via-[#3d5423] to-[#0a1105] text-stone-900 font-sans px-2 md:px-0 py-2 sm:py-3 gap-1 sm:gap-2 flex flex-col justify-between overflow-hidden select-none box-border"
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
              <h1 className="text-xs font-serif font-black tracking-widest text-[#f5f4ea] uppercase">崑崙琴歌 · 書山河长卷</h1>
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

        <main className="flex-1 min-h-0 w-full max-w-[100%] sm:max-w-[95%] mx-auto relative z-10 overflow-hidden flex flex-col xl:flex-row gap-1.5 sm:gap-3 pt-0.5 pb-0.5 items-stretch">
          
          {/* 1. LEFT MAIN CONSOLE AREA (Canvas on Top, Audio Control Bar on Bottom) */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={currentMovement}
                initial={{ opacity: 0, scale: 0.98, y: swipeDirection * 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -swipeDirection * 20 }}
                transition={{ duration: 0.45, ease: [0.25, 0.8, 0.25, 1] }}
                className="w-full h-full flex flex-col gap-3 flex-1"
              >
                {/* Visual Canvas Card */}
                <div className="flex-1 min-h-[min(35vh,200px)] xl:min-h-[280px] bg-[#eaeaeb] rounded-[36px] p-2 sm:p-4 md:p-5 shadow-[0_12px_45px_rgba(0,0,0,0.3)] border border-stone-100 flex flex-col relative overflow-hidden">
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
                      {showTransition && <TransitionCharacter onComplete={handleTransitionComplete} />}
                    </AnimatePresence>
                    <AnimatePresence>
                      {showHealingPopup && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8, y: 30 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.8, y: 30 }}
                          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-0 m-auto w-fit h-fit px-8 py-5 rounded-2xl bg-stone-900/80 backdrop-blur-md border border-[#dbfa20]/30 shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex flex-col items-center justify-center gap-3"
                        >
                          <div className="w-10 h-10 rounded-full border border-[#dbfa20] flex items-center justify-center text-[#dbfa20] shadow-[0_0_15px_rgba(219,250,32,0.3)]">
                            <span className="text-xl">✨</span>
                          </div>
                          <span className="text-[#f5f4ea] font-sans font-bold text-lg tracking-widest text-center">
                            已疗愈 <span className="text-[#dbfa20] text-xl mx-2 font-black">{healedOrgan}</span> 部位
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

              {/* 2. RIGHT SIDEBAR PANEL */}
              <div className="w-full xl:w-[370px] shrink flex flex-col gap-1.5 sm:gap-2 xl:h-full xl:min-h-0 justify-between pb-1 overflow-x-hidden overflow-y-auto no-scrollbar">
                
                {/* Top Section: Guide Box (Frosted Glass Card) */}
                <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-[20px] p-2 sm:p-3 flex flex-col gap-1 sm:gap-1.5 relative shadow-lg">
                  <div className="absolute inset-0 rounded-[20px] overflow-hidden pointer-events-none z-0 opacity-5">
                    <div className="absolute right-[5%] bottom-[-10%] select-none tracking-tighter font-serif font-black text-stone-950 text-[80px] leading-none">
                      崑崙
                    </div>
                  </div>

                  <div className="relative z-10 w-full flex flex-col gap-1.5">
                    <h1 className="text-xl sm:text-2xl font-serif font-black text-white text-center tracking-widest mt-1 mb-2 filter drop-shadow">
                      音乐即疗愈—第{['', '一', '二', '三', '四', '五'][currentMovement]}章
                    </h1>
                    
                    {/* Click Tabs Bar */}
                    <div className="flex gap-1 bg-black/35 p-1 rounded-lg justify-between w-full mt-0.5 mb-2 border-0">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          onClick={() => {
                            if (currentMovement !== num) {
                              setSwipeDirection(num > currentMovement ? 1 : -1);
                              setCurrentMovement(num);
                            }
                          }}
                          className={`flex-1 py-1 rounded-md text-[11px] font-serif font-black transition-all cursor-pointer ${
                            currentMovement === num
                              ? "bg-[#dbfa20] text-stone-950 shadow-md scale-105"
                              : "text-stone-300 hover:text-white hover:bg-white/10"
                          }`}
                        >
                          {num === 1 ? "一" : num === 2 ? "二" : num === 3 ? "三" : num === 4 ? "四" : "五"}
                        </button>
                      ))}
                    </div>

                    {/* Significant larger, bold, highly legible instruction guide */}
                    <h2 className="text-base sm:text-lg font-sans font-black text-[#dbfa20] text-center tracking-wider leading-relaxed filter drop-shadow">
                      {isCameraEnabled ? (
                        "✨ 手放在身体对应五脏部位 → 切换对应音乐"
                      ) : (
                        "💡 手放在身体对应五脏部位 → 切换对应音乐 (请先开启摄像头)"
                      )}
                    </h2>
                    
                    <div className="w-full h-[1px] bg-white/10 my-0" />
                  </div>
                </div>

                {/* Middle Section: Cultural Info Panel (Beautiful Translucent Ink Calligraphy) */}
                <div className="shrink min-h-fit w-full bg-white/10 backdrop-blur-md rounded-xl sm:rounded-[20px] p-2 sm:p-3.5 shadow-xl border border-white/20 flex flex-col gap-1.5 sm:gap-2 font-serif text-stone-100">
                  <div className="flex flex-col gap-2 w-full leading-normal">
                    {/* Modality title calligraphic header */}
                    <h3 className="text-base font-black text-center text-[#ece8d6] border-b border-white/10 pb-1.5 flex items-center justify-center gap-2">
                      <span className="p-0.5 px-1 rounded bg-[#dbfa20] text-stone-950 inline-flex items-center justify-center shrink-0">
                        {getToneIcon(activeTone.icon, "w-3.5 h-3.5")}
                      </span>
                      {activeTone.title}
                    </h3>

                    {/* Modality Attributes */}
                    <div className="flex justify-around text-[10px] font-sans font-bold py-0.5 bg-white/5 border border-white/10 rounded-md text-stone-300">
                      <span>脏腑关联: <strong className="text-[#dbfa20] font-serif text-xs">{activeTone.organ}</strong></span>
                      <span className="opacity-30">|</span>
                      <span>五行属性: <strong className="text-yellow-400 font-serif text-xs">{activeTone.element}</strong></span>
                    </div>

                    {/* Calligraphy Verse Panel */}
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10 text-center my-0.5 relative shadow-inner">
                      <p className="font-black text-[13.5px] leading-relaxed tracking-widest text-[#fdfcf7]" style={{ fontFamily: '"Noto Serif SC", "Songti SC", serif' }}>
                        “{activeTone.originalPoem}”
                      </p>
                    </div>

                    {/* Functional/Therapeutic Specs */}
                    <div className="space-y-1 text-[11px] font-sans text-stone-300 leading-relaxed">
                      <div className="flex items-start gap-1">
                        <span className="font-serif font-black text-[#dbfa20] shrink-0 w-16">【疗愈】</span>
                        <span className="text-stone-100 font-medium">{activeTone.benefits}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Section: Camera Feed Tracker */}
                <div className="shrink-0 w-full bg-white/10 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-[20px] overflow-hidden p-2 sm:p-3 relative shadow-lg">
                  <div className="flex items-center justify-between text-stone-300 text-[10px] font-mono tracking-widest px-1 pb-1 sm:pb-2">
                    <span className="flex items-center gap-1.5 font-serif text-[#ece8d6] font-bold">
                      <span className={`w-1.5 h-1.5 rounded-full ${isCameraEnabled ? "bg-yellow-400 animate-pulse" : "bg-stone-500"}`} />
                      手势捕捉摄像头
                    </span>
                    <span className="text-[8px] text-stone-400/80">LIVE CAMERA</span>
                  </div>

                  {/* Rectangular stream box display */}
                  <div className="relative rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 bg-[#0f1115]/85 h-[90px] sm:h-[130px] w-full flex flex-col justify-center items-center">
                    {isCameraEnabled ? (
                      <>
                        <CameraGestureTracker 
                          onSwipeLeft={handleCameraSwipeLeft} 
                          onSwipeRight={handleCameraSwipeRight} 
                          onActivateIndicator={handleCameraIndicator}
                          onHandMove={(x, y) => setHandPos({x, y})}
                          onOrganTrigger={handleOrganTrigger}
                          isActive={true}
                          sensitivity={gestureSensitivity}
                          inline={true}
                          className="w-full h-full absolute inset-0 text-[#dbfa20]"
                        />
                        <button
                          onClick={() => {
                            setIsCameraEnabled(false);
                            setHandPos(null);
                          }}
                          className="absolute bottom-2 right-2 px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[9px] font-mono font-bold uppercase transition-all z-10 hover:scale-105 active:scale-95 border border-white/10"
                        >
                          关闭摄像头 / OFF
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4 text-center">
                        <span className="text-[10px] font-sans text-stone-400 mb-2.5">
                          隔空手势控音已关闭，开启后可挥手进卷
                        </span>
                        <button
                          onClick={() => setIsCameraEnabled(true)}
                          className="px-4 py-2 bg-[#dbfa20] text-stone-950 font-serif font-bold text-xs rounded-xl shadow-lg shadow-black/40 hover:scale-105 active:scale-95 transition-all duration-200"
                        >
                          开启隔空手势 (启动摄像头)
                        </button>
                      </div>
                    )}
                  </div>
                </div>

              </div>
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
                      backgroundColor: (swipeOffset < 0 && currentMovement === 5) || (swipeOffset > 0 && currentMovement === 1) 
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
                  {currentMovement < 5 ? "后续乐章" : "弦律极境"}
                </span>
                <span className="text-sm font-serif font-black text-stone-100 mt-1">
                  {currentMovement < 5 ? `（${MOVEMENTS_DATA[currentMovement + 1].word.replace(" ", "")}）` : "末章归寂"}
                </span>
              </div>
            </div>

            {/* Hint subtitle label */}
            <div className="mt-3 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#dbfa20] animate-pulse" />
              <span className="text-[10px] font-serif text-[#dacfa2]/80 tracking-widest">
                {((swipeOffset < 0 && currentMovement === 5) || (swipeOffset > 0 && currentMovement === 1)) ? (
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

        {showGuideModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-950/85 backdrop-blur-md z-[110] flex items-center justify-center p-4 selection:bg-[#dbfa20]/30"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="relative w-full max-w-5xl rounded-3xl bg-stone-900 border border-white/10 p-6 md:p-8 shadow-[0_30px_70px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col md:flex-row gap-8 items-center"
            >
              {/* Background decorative ring */}
              <div className="absolute -top-16 -right-16 w-36 h-36 rounded-full bg-[#dbfa20]/5 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-36 h-36 rounded-full bg-cyan-500/5 blur-3xl pointer-events-none" />

              <div className="flex-1 flex flex-col w-full">
                <div className="flex flex-col items-center text-center">
                  <span className="text-[10px] uppercase tracking-[0.25em] text-[#dbfa20] font-mono mb-2">
                    Kunlun Pentatonic Guide · 肢体视觉五音
                  </span>
                  <h3 className="text-xl md:text-2xl font-serif font-black text-stone-100 tracking-wider mb-2">
                    经络五音隔空交互指南
                  </h3>
                  <div className="h-[2px] w-12 bg-[#dbfa20]/30 mb-5" />
                </div>

                <div className="space-y-4 font-sans text-sm text-stone-300 leading-relaxed mb-6">
                  <p className="text-xs text-stone-300/80 text-center">
                    该系统采用高精度骨骼关节点追踪。将手尖（左手/右手）指向自身对应的脏腑区域，<span className="text-white font-bold">持续停留 1.2 秒</span> 即可隔空呼唤自然五音，平滑流转山水乐章。
                  </p>

                  {/* 5 elements grid list */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 w-full mx-auto px-2">
                    <div className="flex items-center gap-4 p-3 rounded-xl bg-stone-950/40 border border-white/5">
                      <span className="w-8 h-8 rounded-full bg-[#dbfa20]/20 border border-[#dbfa20] text-[#dbfa20] flex items-center justify-center font-bold text-sm" style={{ boxShadow: "0 0 8px rgba(219, 250, 32, 0.2)" }}>土</span>
                      <div>
                        <div className="text-sm md:text-base font-semibold text-stone-100">左腹 ➔ 脾脏【宫音】</div>
                        <div className="text-[11px] text-stone-400 mt-1">对应：第一乐章 · 山水沉浸</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 p-3 rounded-xl bg-stone-950/40 border border-white/5">
                      <span className="w-8 h-8 rounded-full bg-stone-100/20 border border-stone-100 text-stone-100 flex items-center justify-center font-bold text-sm" style={{ boxShadow: "0 0 8px rgba(255, 255, 255, 0.2)" }}>金</span>
                      <div>
                        <div className="text-sm md:text-base font-semibold text-stone-100">两侧胁肋 ➔ 肺脏【商音】</div>
                        <div className="text-[11px] text-stone-400 mt-1">对应：第二乐章 · 松风竹涛</div>
                      </div>
                    </div>

                  <div className="flex items-center gap-4 p-3 rounded-xl bg-stone-950/40 border border-white/5">
                    <span className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center font-bold text-sm" style={{ boxShadow: "0 0 8px rgba(16, 185, 129, 0.2)" }}>木</span>
                    <div>
                      <div className="text-sm md:text-base font-semibold text-stone-100">右腹 ➔ 肝脏【角音】</div>
                      <div className="text-[11px] text-stone-400 mt-1">对应：第三乐章 · 空谷幽境</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-3 rounded-xl bg-stone-950/40 border border-white/5">
                    <span className="w-8 h-8 rounded-full bg-red-500/20 border border-red-500 text-red-500 flex items-center justify-center font-bold text-sm" style={{ boxShadow: "0 0 8px rgba(239, 68, 68, 0.2)" }}>火</span>
                    <div>
                      <div className="text-sm md:text-base font-semibold text-stone-100">左胸 ➔ 心脏【徵音】</div>
                      <div className="text-[11px] text-stone-400 mt-1">对应：第四乐章 · 流泉梵音</div>
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex items-center gap-4 p-3 rounded-xl bg-stone-950/40 border border-white/5">
                    <span className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-500 text-cyan-400 flex items-center justify-center font-bold text-sm" style={{ boxShadow: "0 0 8px rgba(6, 182, 212, 0.2)" }}>水</span>
                    <div>
                      <div className="text-sm md:text-base font-semibold text-stone-100">腰部后下方 ➔ 肾脏【羽音】</div>
                      <div className="text-[11px] text-stone-400 mt-1">对应：第五乐章 · 绝壁听雪</div>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30 text-[11px] text-stone-400 flex flex-col gap-1 mt-2">
                  <span className="text-[#dbfa20] font-semibold">🔒 防抖防乱跳安全锁定：</span>
                  <span>1. 摄像头内若未清晰露出双手、或双手完全放下时，自动开启追踪安全锁，防止画外噪声乱跳乱动。</span>
                  <span>2. 请确保环境明亮，让电脑摄像头精准拍摄到您的上半身（特别是双肩、腰胯与双腿）。</span>
                </div>
              </div>

              {/* Control Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center items-center mt-2">
                <button
                  onClick={() => {
                    setIsCameraEnabled(true);
                    setShowGuideModal(false);
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-[#dbfa20] text-stone-950 rounded-xl font-serif font-black text-xs hover:scale-102 active:scale-98 transition-all hover:shadow-[0_0_15px_rgba(219,250,32,0.4)]"
                >
                  开启摄像头，开始体验
                </button>
                <button
                  onClick={() => {
                    setShowGuideModal(false);
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-stone-800 text-stone-200 rounded-xl font-serif font-medium text-xs hover:bg-stone-700 hover:text-white transition-all"
                >
                  暂不开启摄像头 · 仅浏览
                </button>
              </div>
              
              </div> {/* End of left column */}

              {/* Right side Diagram container */}
              <div className="flex-[0.8] w-full mt-4 md:mt-0 flex items-center justify-center shrink-0">
                 <div className="relative w-full max-w-[340px] aspect-[3/4] rounded-2xl overflow-hidden border border-white/10 shadow-[0_0_40px_rgba(219,250,32,0.1)] bg-stone-950/50 group">
                   <img 
                     src="/20260615164659_18b934d57c15bfbe7bcc.png" 
                     alt="宫商角徵羽人体部位图" 
                     className="absolute inset-0 w-full h-full object-cover transition-opacity"
                     onError={(e) => {
                       // Silent fail or a beautiful fallback for the placeholder
                       e.currentTarget.style.display = "none";
                     }}
                   />
                   <div className="absolute inset-0 border border-white/5 rounded-2xl pointer-events-none" />
                   
                   {/* Fallback prompt text if image isn't loaded */}
                   <div className="absolute inset-0 p-8 flex flex-col items-center justify-center text-center -z-10 group-hover:text-stone-300 transition-colors">
                      <span className="text-stone-500 font-serif text-sm">（五音对应脏腑图）</span>
                   </div>
                 </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  </>
  );
}
