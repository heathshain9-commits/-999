import React, { useRef, useState, useEffect } from "react";
import { Upload, Music, Play, Pause, RotateCcw, Sparkles, Sliders, Feather, Volume2 } from "lucide-react";
import { PresetSong } from "../types";

// Traditional Chinese pentatonic scales (C-Gong Major Scale)
const PENTATONIC_SCALE = [
  { name: "宫 (Gong)", note: "C4", freq: 261.63, pinyin: "gōng", color: "bg-amber-100 hover:bg-amber-200 border-amber-300 text-amber-900" },
  { name: "商 (Shang)", note: "D4", freq: 293.66, pinyin: "shāng", color: "bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-900" },
  { name: "角 (Jue)", note: "E4", freq: 329.63, pinyin: "jué", color: "bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-900" },
  { name: "徵 (Zhi)", note: "G4", freq: 392.00, pinyin: "zhǐ", color: "bg-red-50 hover:bg-red-100 border-red-200 text-red-900" },
  { name: "羽 (Yu)", note: "A4", freq: 440.00, pinyin: "yǔ", color: "bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900" },
  { name: "少宫 (Gong+)", note: "C5", freq: 523.25, pinyin: "shào gōng", color: "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900" },
];

const PRESETS: PresetSong[] = [
  {
    id: "kunlun-yao",
    title: "昆仑谣 (Kunlun Melodies)",
    description: "空灵典雅的行乐，如云中漫步，白鹤和鸣",
    bpm: 72,
    scale: ["C4", "D4", "E4", "G4", "A4", "C5"],
    melody: [0, 1, 3, 4, 3, 5, 4, 3, 2, 1, 3, 0], // pentatonic indices
    gongType: "c",
  },
  {
    id: "shanshui-han-yan",
    title: "山河寒砚 (Ink Mountains)",
    description: "厚重静谧的古韵，如群峦吐雾，泼墨天成",
    bpm: 60,
    scale: ["G3", "B3", "C4", "D4", "F4", "G4"],
    melody: [3, 2, 0, 1, 3, 4, 3, 5, 2, 3, 1, 0],
    gongType: "g",
  },
  {
    id: "kongshan-xinyu",
    title: "空山新雨 (Mountain Rains)",
    description: "轻快细腻的清响，如玉泉叮咚，流溪泛漪",
    bpm: 92,
    scale: ["D4", "E4", "G4", "A4", "C5", "D5"],
    melody: [0, 2, 1, 3, 2, 5, 4, 3, 5, 2, 1, 0],
    gongType: "d",
  },
];

interface AudioPanelProps {
  onAnalyserCreated: (analyser: AnalyserNode | null) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  visualIntensity: number;
  setVisualIntensity: (val: number) => void;
  onGuzhengPluck: (noteFreq: number) => void;
  onThemeGenerate: (mood: string, name: string) => void;
  themeLoading: boolean;
  gestureSensitivity?: number;
  setGestureSensitivity?: (val: number) => void;
}

export const AudioPanel: React.FC<AudioPanelProps> = ({
  onAnalyserCreated,
  isPlaying,
  setIsPlaying,
  visualIntensity,
  setVisualIntensity,
  onGuzhengPluck,
  onThemeGenerate,
  themeLoading,
  gestureSensitivity = 0.5,
  setGestureSensitivity,
}) => {
  const [activeSong, setActiveSong] = useState<PresetSong>(PRESETS[0]);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [bpm, setBpm] = useState(PRESETS[0].bpm);
  const [moodText, setMoodText] = useState("空灵 悠远 水墨 烟雨");
  const [dragActive, setDragActive] = useState(false);

  // Web Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const internalAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sequencer intervals definition
  const seqTimerRef = useRef<NodeJS.Timeout | null>(null);
  const seqStepRef = useRef(0);

  // Initialize Audio Context and Analyser Nodes
  const initAudio = () => {
    if (audioContextRef.current) return;

    // Standard cross-browser AudioContext initialization
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;

    const gainNode = ctx.createGain();
    gainNode.gain.value = volume;

    // Chain node structure
    gainNode.connect(ctx.destination);
    analyser.connect(gainNode);

    audioContextRef.current = ctx;
    analyserRef.current = analyser;
    gainNodeRef.current = gainNode;

    onAnalyserCreated(analyser);
  };

  // Re-sync gain nodes on volume modifier adjustments
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  // Clean-up on unmount
  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, []);

  // Stop dynamic sound instances
  const stopAllAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {}
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (internalAudioRef.current) {
      internalAudioRef.current.pause();
    }
    if (seqTimerRef.current) {
      clearInterval(seqTimerRef.current);
      seqTimerRef.current = null;
    }
    setIsPlayingSeq(false);
    setIsPlaying(false);
  };

  // Synthesizer Engine for producing organic Guzheng (古筝)/Guqin string plucks
  const synthesizeGuzhengPluck = (frequency: number) => {
    initAudio();
    const ctx = audioContextRef.current;
    const analyser = analyserRef.current;
    if (!ctx || !analyser) return;

    // Resume suspended audio layers inside sandbox browser
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    // Subtractive Guzheng Pluck model: Sub-fundamental, rich 2nd and 3rd harmonics Plucked metallic spike with slow decay
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const pluckGain = ctx.createGain();
    const pluckFilter = ctx.createBiquadFilter();

    osc.type = "sawtooth"; // Gives metallic buzz of standard Guzheng bridge
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);

    subOsc.type = "triangle"; // Full warm fundamental bass support
    subOsc.frequency.setValueAtTime(frequency * 0.99, ctx.currentTime);

    // Filter shape: lowpass initialized at high frequency and swept down
    pluckFilter.type = "lowpass";
    pluckFilter.Q.setValueAtTime(3.5, ctx.currentTime);
    pluckFilter.frequency.setValueAtTime(2500, ctx.currentTime);
    pluckFilter.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 1.2);

    // Envelope Generator on string plucking sound
    pluckGain.gain.setValueAtTime(0.001, ctx.currentTime);
    pluckGain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.008); // Sharp Pluck spike
    pluckGain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 0.15); // Decay
    pluckGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.0); // Slow Ringing Release

    // Connect node chain to master Analyser
    osc.connect(pluckFilter);
    subOsc.connect(pluckFilter);
    pluckFilter.connect(pluckGain);
    pluckGain.connect(analyser);

    // Turn indices on
    osc.start(ctx.currentTime);
    subOsc.start(ctx.currentTime);
    
    osc.stop(ctx.currentTime + 2.1);
    subOsc.stop(ctx.currentTime + 2.1);

    // Call callback to notify Canvas animation systems
    onGuzhengPluck(frequency);
  };

  // Play Preset song sequencer loop (Procedural play system resembling traditional string rhythms)
  const togglePlaySequencer = () => {
    initAudio();
    if (isPlayingSeq) {
      stopAllAudio();
    } else {
      stopAllAudio();
      setIsPlayingSeq(true);
      setIsPlaying(true);

      const ctx = audioContextRef.current;
      if (ctx && ctx.state === "suspended") {
        ctx.resume();
      }

      const stepDurationMs = (60 / bpm) * 1000 * 0.5; // Eighth note interval
      seqStepRef.current = 0;

      const triggerStep = () => {
        // Retrieve indices
        const melodyIdx = activeSong.melody[seqStepRef.current];
        
        // Find matching notes
        const stringNote = PENTATONIC_SCALE[melodyIdx % PENTATONIC_SCALE.length];
        
        synthesizeGuzhengPluck(stringNote.freq);

        seqStepRef.current = (seqStepRef.current + 1) % activeSong.melody.length;
      };

      triggerStep();
      seqTimerRef.current = setInterval(triggerStep, stepDurationMs);
    }
  };

  // Synchronise BPM adjustments
  useEffect(() => {
    if (isPlayingSeq) {
      stopAllAudio();
      togglePlaySequencer();
    }
  }, [bpm, activeSong]);

  // File drag & drop file loaders
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith("audio/")) {
        loadCustomAudioFile(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      loadCustomAudioFile(e.target.files[0]);
    }
  };

  // Load selected custom audio file from browser sandbox into AudioContext Analyser
  const loadCustomAudioFile = (file: File) => {
    stopAllAudio();
    setCustomFile(file);
    initAudio();

    const reader = new FileReader();
    reader.onload = async (event) => {
      const arrayBuffer = event.target?.result as ArrayBuffer;
      if (!arrayBuffer) return;

      const ctx = audioContextRef.current;
      const analyser = analyserRef.current;
      if (!ctx || !analyser) return;

      try {
        setIsPlaying(false);
        // Decode raw file and connect a source node
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        
        const sourceNode = ctx.createBufferSource();
        sourceNode.buffer = audioBuffer;
        sourceNode.loop = true;

        sourceNode.connect(analyser);
        sourceNodeRef.current = sourceNode;

        // Auto trigger play
        sourceNode.start(0);
        setIsPlaying(true);
      } catch (err) {
        console.error("Audio Decoding Error:", err);
        alert("无法解码此音频文件，请尝试其他标准的 .mp3 或 .wav 格式。");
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

  return (
    <div className="flex flex-col gap-6 w-full h-full bg-white/70 backdrop-blur-md rounded-2xl border border-stone-200 p-6 shadow-md">
      
      {/* SECTION 1: Traditional Guzheng (古筝/古琴) Strings Keyboard Sound Board */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <label className="text-sm font-serif font-medium text-stone-900 tracking-wider flex items-center gap-1.5 focus:outline-none">
            <Feather className="w-4 h-4 text-stone-600 animate-pulse" />
            写意五声古琴 · 点击抚琴 (Guzheng Interactive Strings)
          </label>
          <span className="text-[10px] font-sans font-medium text-stone-400 border border-stone-200 rounded px-1.5 py-0.5">
            PENTATONIC
          </span>
        </div>

        {/* 6 beautiful strings mapping the standard Chinese Scale notes */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {PENTATONIC_SCALE.map((item, idx) => (
            <button
              key={idx}
              onClick={() => synthesizeGuzhengPluck(item.freq)}
              className={`relative flex flex-col justify-center items-center py-4 px-2 rounded-xl border-b-4 transition-all duration-150 transform active:scale-95 active:translate-y-0.5 ${item.color} shadow-sm cursor-pointer select-none`}
            >
              <div className="absolute top-1 text-[8px] opacity-40 font-mono tracking-widest">{item.pinyin.toUpperCase()}</div>
              <div className="text-xl font-serif font-bold tracking-wider mt-1.5">{item.name.split(" ")[0]}</div>
              <div className="text-[10px] font-mono opacity-65 flex items-center gap-0.5 mt-1">
                {item.note}
              </div>
              <div className="w-full mt-3 h-[1px] bg-stone-300/60 shadow-[0_1px_3px_rgba(0,0,0,0.1)]"></div>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 2: Dynamic Traditional Sequencer or Custom Audio Upload */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-stone-100">
        
        {/* Preset Tracks Sequencer */}
        <div className="flex flex-col justify-between">
          <div>
            <label className="text-xs font-serif font-semibold text-stone-500 tracking-widest block uppercase mb-3">
              壹 · 水墨意境曲目 / Melodic Presets
            </label>

            <div className="space-y-2.5">
              {PRESETS.map((pSong) => (
                <div
                  key={pSong.id}
                  onClick={() => {
                    stopAllAudio();
                    setActiveSong(pSong);
                    setBpm(pSong.bpm);
                  }}
                  className={`flex flex-col p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                    activeSong.id === pSong.id
                      ? "bg-stone-900 border-stone-900 text-[#ece6d9]"
                      : "bg-stone-50/50 hover:bg-stone-50 border-stone-200 text-stone-700"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-serif font-medium text-sm flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5" />
                      {pSong.title}
                    </span>
                    <span className={`text-[10px] font-mono opacity-75 ${activeSong.id === pSong.id ? 'text-[#f5eedc]' : 'text-stone-500'}`}>
                      {pSong.bpm} BPM
                    </span>
                  </div>
                  <span className="text-xs opacity-75 font-serif">{pSong.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={togglePlaySequencer}
              className={`flex-1 flex justify-center items-center gap-2 py-2.5 px-4 rounded-xl font-serif font-bold text-sm tracking-wider transition-all duration-200 cursor-pointer ${
                isPlayingSeq
                  ? "bg-red-950 text-red-100 hover:bg-red-900 shadow-sm border border-red-800"
                  : "bg-stone-900 hover:bg-stone-800 text-[#fcfaf2] shadow-md"
              }`}
            >
              {isPlayingSeq ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  暂停诗乐 (Pause Sequencer)
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  轻抚琴弦 (Play Sequencer)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Custom Audio Drag and Drop file Uploader */}
        <div className="flex flex-col justify-between">
          <div>
            <label className="text-xs font-serif font-semibold text-stone-500 tracking-widest block uppercase mb-3">
              贰 · 自定义音频文件 / Use Custom Audio Filestream
            </label>

            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`relative h-32 rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-4 transition-all duration-200 ${
                dragActive
                  ? "border-stone-800 bg-stone-50"
                  : customFile
                  ? "border-stone-300 bg-emerald-50/20"
                  : "border-stone-200 hover:border-stone-300 bg-stone-50/20"
              }`}
            >
              <input
                type="file"
                id="audio-file-input"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {customFile ? (
                <div className="text-center w-full truncate px-4">
                  <Music className="w-8 h-8 mx-auto text-emerald-600 mb-2 animate-bounce" />
                  <p className="font-serif font-medium text-sm text-stone-800 truncate">
                    {customFile.name}
                  </p>
                  <p className="text-[10px] text-stone-400 font-mono mt-1">
                    已挂载到水墨画卷
                  </p>
                </div>
              ) : (
                <label
                  htmlFor="audio-file-input"
                  className="text-center cursor-pointer w-full h-full flex flex-col justify-center items-center"
                >
                  <Upload className="w-8 h-8 mx-auto text-stone-400 mb-2" />
                  <p className="font-serif font-medium text-sm text-stone-700">
                    拖拽或点击上传本地国风音频
                  </p>
                  <p className="text-[10px] text-stone-400 mt-1 font-mono">
                    支持 MP3 / WAV 伴奏导入
                  </p>
                </label>
              )}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            {customFile && (
              <>
                <button
                  onClick={toggleCustomPlay}
                  className="flex-1 flex justify-center items-center gap-2 py-2.5 px-4 rounded-xl font-serif text-sm tracking-widest bg-emerald-800 hover:bg-emerald-700 text-[#fcfaf2] transition-colors cursor-pointer"
                >
                  {isPlaying && !isPlayingSeq ? (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      暂停本地
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      播放本地
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    stopAllAudio();
                    setCustomFile(null);
                  }}
                  className="flex justify-center items-center p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-500 cursor-pointer"
                  title="清除本地文件"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: Visual parameters & AI Poetry generator prompt */}
      <div className="pt-4 border-t border-stone-100 grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Sliders visual modifiers */}
        <div className="space-y-4">
          <label className="text-xs font-serif font-semibold text-stone-500 tracking-widest block uppercase mb-1">
            叁 · 意境微调 (Aesthetic Knobs)
          </label>

          {/* Intensity Slider */}
          <div>
            <div className="flex justify-between items-center text-xs text-stone-500 mb-1.5 font-serif font-medium">
              <span className="flex items-center gap-1"><Sliders className="w-3 h-3 text-stone-400" /> 画面跳动幅度 (Intensity)</span>
              <span className="font-mono">{visualIntensity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={visualIntensity}
              onChange={(e) => setVisualIntensity(parseFloat(e.target.value))}
              className="w-full accent-stone-700 h-1.5 bg-stone-100 rounded-lg cursor-pointer"
            />
          </div>

          {/* Speed/BPM Slider */}
          <div>
            <div className="flex justify-between items-center text-xs text-stone-500 mb-1.5 font-serif font-medium">
              <span className="flex items-center gap-1"><Sliders className="w-3 h-3 text-stone-400" /> 节拍速度 (Sequencer BPM)</span>
              <span className="font-mono">{bpm} BPM</span>
            </div>
            <input
              type="range"
              min="40"
              max="140"
              step="2"
              value={bpm}
              disabled={customFile !== null && isPlaying && !isPlayingSeq}
              onChange={(e) => setBpm(parseInt(e.target.value))}
              className={`w-full accent-stone-700 h-1.5 bg-stone-100 rounded-lg cursor-pointer ${
                customFile && isPlaying && !isPlayingSeq ? "opacity-40 cursor-not-allowed" : ""
              }`}
            />
          </div>

          {/* Combined Master Volume */}
          <div>
            <div className="flex justify-between items-center text-xs text-stone-500 mb-1.5 font-serif font-medium">
              <span className="flex items-center gap-1"><Volume2 className="w-3 h-3 text-stone-400" /> 主音量 (Volume)</span>
              <span className="font-mono">{Math.floor(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full accent-stone-700 h-1.5 bg-stone-100 rounded-lg cursor-pointer"
            />
          </div>

          <div className="bg-white/40 p-3 rounded-lg border border-stone-200/50">
            <div className="flex justify-between items-center text-xs text-stone-500 mb-1.5 font-serif font-medium">
              <span className="flex items-center gap-1">✋ 灵敏度 (Gesture Sens)</span>
              <span className="font-mono">{Math.floor(gestureSensitivity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={gestureSensitivity}
              onChange={(e) => setGestureSensitivity?.(parseFloat(e.target.value))}
              className="w-full accent-[#dbfa20] h-1.5 bg-stone-100 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Gemini Poetry parameters prompt builder */}
        <div className="flex flex-col justify-between">
          <div>
            <label className="text-xs font-serif font-semibold text-stone-500 tracking-widest block uppercase mb-1.5">
              肆 · 山水意境生成词 (AI Landscape Prompt)
            </label>
            <p className="text-[11px] text-stone-400 font-serif mb-2 leading-relaxed">
              输入您的心境关键词，由 Gemini AI 生成全新古典绝句及泼墨山水主题参数：
            </p>
            <input
              type="text"
              value={moodText}
              onChange={(e) => setMoodText(e.target.value)}
              placeholder="例如: 寒溪 垂钓 飞雪 白云"
              className="w-full text-stone-800 text-sm font-serif px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-stone-600 focus:bg-white transition-colors"
            />
          </div>

          <button
            onClick={() => onThemeGenerate(moodText, customFile ? customFile.name.split(".")[0] : activeSong.title)}
            disabled={themeLoading}
            className={`w-full flex justify-center items-center gap-1.5 mt-3 py-2.5 px-4 rounded-xl text-sm font-serif font-bold tracking-widest transition-all duration-200 border cursor-pointer ${
              themeLoading
                ? "bg-stone-50 border-stone-200 text-stone-400 cursor-not-allowed"
                : "bg-amber-50 border-amber-200 hover:border-amber-300 hover:bg-amber-100/50 text-amber-950 shadow-xs"
            }`}
          >
            <Sparkles className={`w-4 h-4 text-amber-700 ${themeLoading ? 'animate-bounce' : 'animate-spin-slow'}`} />
            {themeLoading ? "正在研墨作诗..." : "重绘画卷与题词 (Re-ink Art)"}
          </button>
        </div>
      </div>
    </div>
  );
};
