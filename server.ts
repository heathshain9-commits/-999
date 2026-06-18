import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK lazily to prevent crashing the dev server if the key is missing at load time
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("⚠️ GEMINI_API_KEY is not defined in environment secrets. Default poetry will be used.");
      throw new Error("GEMINI_API_KEY is missing");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// REST API for Generating Ink Landscape Poetry
app.post("/api/poem", async (req, res) => {
  const { mood, songName } = req.body;
  
  const selectedMood = mood || "空灵, 山水, 舒缓";
  const selectedSong = songName || "昆仑谣";

  const hasApiKey = !!process.env.GEMINI_API_KEY;

  if (!hasApiKey) {
    console.info("[SYS] GEMINI_API_KEY is not configured yet. Providing classic premium fallback poetry.");
    return res.json(getRandomFallback(selectedSong, selectedMood));
  }

  try {
    const ai = getAiClient();
    
    const prompt = `你是一位精通国风美学、东方哲思与古典诗词的艺术大师。请为一首国风曲目《${selectedSong}》写一首适配当前意境（${selectedMood}）的古典诗词（可以是七言绝句、五言绝句或一副意境开阔的二行对联/律诗对仗词）。
    它需要带有强烈的自然山水、水墨画风格与昆仑神仙谣的意境，如烟雨、孤舟、飞鹤、远山、松涛或雪夜。
    
    另外根据这首诗的意境，帮我选择对应的水墨山水画视觉样式（比如雾化透明度, 山峰层数，是否落雪，飞鸟活跃度，松骨竹影摇曳幅度，波纹风格）。`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "你专门从事中国传统美学、古典诗词和山水画艺术意境的提取。请用简体中文创作，并返回精确格式的JSON对象。",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "诗词标题，如《昆仑听雨》" },
            author: { type: Type.STRING, description: "作者，或者是某种笔名如'砚音仙客'" },
            verses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "诗句列表，每行句。如 ['昆仑雪映千秋月', '沧海琴鸣万里风']"
            },
            translation: { type: Type.STRING, description: "这一句诗词的简单白话译文与意境描绘" },
            visualTheme: {
              type: Type.OBJECT,
              properties: {
                backgroundAlpha: { type: Type.NUMBER, description: "水墨雾气不透明度/氛围渲染度 (0.05到0.30之间的数值)" },
                mountainDensity: { type: Type.INTEGER, description: "远山重叠数 (建议在3至6之间)" },
                snowy: { type: Type.BOOLEAN, description: "是否落雪 (true或false)" },
                birdActivity: { type: Type.INTEGER, description: "孤骛/飞鹰活动频率等级 (1-低, 2-中, 3-高)" },
                windSway: { type: Type.NUMBER, description: "风吹林木或竹影的摇曳力度系数 (0.2至2.0之间)" },
                waveStyle: { type: Type.STRING, description: "波浪形态样式，只允许是：'ripple' (微波细浪), 'surge' (起伏叠浪), 'flat' (平湖如镜), 'misty' (烟雨空朦)" }
              },
              required: ["backgroundAlpha", "mountainDensity", "snowy", "birdActivity", "windSway", "waveStyle"]
            }
          },
          required: ["title", "author", "verses", "translation", "visualTheme"]
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Received empty response from Gemini API");
    }

    const data = JSON.parse(text);
    res.json(data);
  } catch (error: any) {
    const errorString = error instanceof Error ? error.message : JSON.stringify(error);
    if (errorString.includes("API key not valid") || errorString.includes("API_KEY_INVALID")) {
      console.warn("[WARN] GEMINI_API_KEY is missing or invalid. Falling back to traditional Chinese database.");
    } else {
      console.warn("[WARN] Gemini session paused or errored. Falling back to traditional Chinese database:", errorString);
    }
    res.json(getRandomFallback(selectedSong, selectedMood));
  }
});

// REST API for checking traditional pentatonic music status
app.get("/api/music-status", (_req, res) => {
  const publicDir = path.join(process.cwd(), "public");
  const tones = ["gong", "shang", "jue", "zhi", "yu"];
  const status: Record<string, { exists: boolean; size: number }> = {};

  for (const t of tones) {
    const targetPath = path.join(publicDir, `${t}.mp3`);
    if (fs.existsSync(targetPath)) {
      const stats = fs.statSync(targetPath);
      // Ensure file is not empty (size > 100 bytes is a safe check for valid audio payloads)
      status[t] = { exists: stats.size > 100, size: stats.size };
    } else {
      status[t] = { exists: false, size: 0 };
    }
  }

  res.json({ status, hasApiKey: !!process.env.GEMINI_API_KEY });
});

// REST API for generating individual or all traditional Chinese pentatonic therapy tracks using Google Lyria
app.post("/api/generate-music", async (req, res) => {
  const { tone } = req.body; // e.g. "gong", "shang", "jue", "zhi", "yu", or "all"
  const hasApiKey = !!process.env.GEMINI_API_KEY;

  const TONE_PROMPTS: Record<string, string> = {
    gong: "A grand and stable traditional Chinese instrumental music in Gong mode (宫调式). Slow tempo (65 BPM), broad and resonant melody. Featuring deep ancient Xun (clay flute) and majestic Chime-bells (Bianzhong), driven by the low-frequency pulse of a massive traditional Chinese ceremonial drum. Guzheng provides a solid bass foundation. Majestic, grounded, meditative, sovereign earth energy, premium soundtrack texture. (一首宏大沉稳的中国传统宫调式器乐曲。速度缓慢（65 BPM），旋律宽广悠扬。核心配器为深沉的古埙（Xun）与宏大的编钟（Chime-bells），伴随着厚重的中国大鼓（Tanggu）做低频律动，古筝在低音区做扎实的和弦铺垫。整体音乐氛围如磐石般稳重，包容万物，充满大地的力量感。)",
    shang: "An epic and clear traditional Chinese instrumental music in Shang mode (商调式). Moderately fast tempo (95 BPM), powerful and crisp rhythm. Leading with a high-pitched, sharp Chinese bamboo flute (Dizi) and intense, rapid Pipa plucking (扫弦). Accompanied by metallic gongs and sharp Paigu drums. Heroic, rigorous, cold metallic textures, vast battlefield cinematic atmosphere. (一首高亢铿锵的中国传统商调式史诗器乐曲。速度中快（95 BPM），节奏刚劲有力。核心配器为音色清脆高亢的中国竹笛（Dizi），配合琵琶（Pipa）密集的扫弦与斩钉截铁的金属锣、排鼓打击乐。旋律线条凌厉，带有金戈铁马、山河辽阔的肃杀与清冷感。)",
    jue: "A vibrant and flowing traditional Chinese instrumental music in Jue mode (角调式). Medium tempo (80 BPM), with a soaring, upward-moving melodic line. Featuring the ethereal vertical bamboo flute (Xiao) interwoven with the organic, breathing tones of the Guqin. Light percussions like wooden fish and shakers simulate rustling leaves. Wind blowing through forests, rising energy, emotional release, natural vitality. (一首充满生机、流畅生发的中国传统角调式器乐曲。速度中速（80 BPM），旋律线呈向上蔓延的动态。核心配器为音色空灵的箫（Xiao）与古琴（Guqin）的中高音区走带，木鱼与细腻的沙锤勾勒出密集的细微节奏。音乐如风起九霄，万物复苏，充满条达舒畅的生命力。)",
    zhi: "A passionate, fast-paced traditional Chinese instrumental music in Zhi mode (徵调式). High energy, fast tempo (110 BPM), strong rhythmic pulse. Dominated by rapid Pipa tremolo (轮指) and lively Zhongruan syncopations, accompanied by agile, flying bamboo flute melodies and crisp finger cymbals. Bright, joyful, flickering fire energy, bursting with dynamic heartbeat rhythm. (一首热烈欢快、节奏跃动的中国传统徵调式器乐曲。速度较快（110 BPM），颗粒感极强。核心配器为快速轮指的琵琶（Pipa）与中阮（Zhongruan），配合欢快的竹笛急奏与清脆的碰铃。旋律如同空山新雨后的溪流跳跃，又如火焰般澎湃，充满热烈奔放的爆发力。)",
    yu: "A deep, meditative, and ethereal traditional Chinese instrumental music in Yu mode (羽调式). Very slow tempo (55 BPM) with long ambient decaying reverbs. Dominated by deep bass plucks and crystalline harmonics of the Guqin, layered with distant flowing Panflute and celestial crystal bowls. Serene, deep water ripples, gathering spirit, ultimate tranquility, all-encompassing voids. (一首幽深空灵、万象归一的中国传统羽调式冥想器乐曲。速度极慢（55 BPM），带有长延音与回音效果。核心配器为古琴（Guqin）的深沉低音与空灵泛音，配合远处的排箫（Panflute）与发光的水晶磬（Crystal Singing Bowls）。整体音乐如寒潭映月，深邃内敛，万象消融于虚无。)"
  };

  const tonesToGenerate = tone === "all" ? Object.keys(TONE_PROMPTS) : [tone];
  const results: any[] = [];
  const publicDir = path.join(process.cwd(), "public");

  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // Gracefully handle missing API key as a soft fallback to custom synthetic sounds
  if (!hasApiKey) {
    console.info("[Lyria Fallback] GEMINI_API_KEY is not defined. Moving to interactive traditional synthesis.");
    for (const t of tonesToGenerate) {
      results.push({
        tone: t,
        status: "fallback",
        message: "Key not configured. Custom state set to utilize pristine interactive physical synthesizers."
      });
    }
    return res.json({ results, allFallback: true });
  }

  try {
    const ai = getAiClient();

    for (const t of tonesToGenerate) {
      if (!TONE_PROMPTS[t]) {
        results.push({ tone: t, status: "error", message: `Unknown tone name: ${t}` });
        continue;
      }

      try {
        console.info(`[Lyria API] Launching stream generation for pentatonic tone: ${t}...`);
        const responseStream = await ai.models.generateContentStream({
          model: "lyria-3-clip-preview",
          contents: TONE_PROMPTS[t],
          config: {
            responseModalities: ["AUDIO"],
          }
        });

        let audioBase64 = "";
        for await (const chunk of responseStream) {
          const parts = chunk.candidates?.[0]?.content?.parts;
          if (!parts) continue;
          for (const part of parts) {
            if (part.inlineData?.data) {
              audioBase64 += part.inlineData.data;
            }
          }
        }

        if (!audioBase64) {
          throw new Error("No audio payload returned from Google Lyria Stream.");
        }

        const buffer = Buffer.from(audioBase64, "base64");
        const targetPath = path.join(publicDir, `${t}.mp3`);
        fs.writeFileSync(targetPath, buffer);
        console.info(`[Lyria API] Saved generated ${t}.mp3 successfully (${buffer.length} bytes).`);

        results.push({ tone: t, status: "success", size: buffer.length });
      } catch (err: any) {
        console.error(`[Lyria API] Generation error for tone ${t}, reverting to local physical synthesizer override:`, err);
        results.push({ 
          tone: t, 
          status: "fallback", 
          message: `Model returned: ${err.message || "Beta access limit"}. Reverting to physical web-synth override.` 
        });
      }
    }

    const hasErrors = results.some(r => r.status === "error");
    const allFallback = results.every(r => r.status === "fallback");
    res.json({ results, hasErrors, allFallback });
  } catch (error: any) {
    console.warn("[Lyria API Init Fallback] Failed connecting client. Using beautiful synthesized instrument fallback:", error.message);
    const mockResults = tonesToGenerate.map(t => ({
      tone: t,
      status: "fallback",
      message: error.message || "Synthesized instrument model override active."
    }));
    res.json({ results: mockResults, allFallback: true });
  }
});

// Rich traditional database helper containing premium default entries
function getRandomFallback(songName: string, _mood: string) {
  const fallbacks = [
    {
      title: "昆仑谣",
      author: "寒砚琴徽",
      verses: [
        "昆仑雪落苍冥阔",
        "一曲清歌山水长",
        "墨染孤舟烟雨外",
        "抚琴半榻月如霜"
      ],
      translation: "昆仑雪花飘落，天地空阔而悠长；悠扬清脆的曲子在烟雨之外、万重青山之间回转流连。抚触琴徽，静静体会如霜华般澄澈的水墨世界。",
      visualTheme: {
        backgroundAlpha: 0.16,
        mountainDensity: 4,
        snowy: true,
        birdActivity: 2,
        windSway: 0.9,
        waveStyle: "ripple"
      }
    },
    {
      title: "山河寒砚",
      author: "云山醉墨",
      verses: [
        "孤松独立凭风啸",
        "清溪碧水泛轻澜",
        "白鹭双栖烟屿广",
        "一痕泼墨写江山"
      ],
      translation: `意在表达《${songName}》中广袤苍茫的山河寒砚意韵。孤松在啸林中屹立，而脚下清澈溪流泛起阵阵微波，只需要简单的写意泼墨即可写尽江山的神奇瑰丽。`,
      visualTheme: {
        backgroundAlpha: 0.12,
        mountainDensity: 5,
        snowy: false,
        birdActivity: 3,
        windSway: 1.3,
        waveStyle: "surge"
      }
    },
    {
      title: "空山新雨",
      author: "溪山钓翁",
      verses: [
        "空山雨霁晚风凉",
        "竹影斑驳叶暗香",
        "独坐苔痕抚清角",
        "流泉洗耳韵流光"
      ],
      translation: `当听到这首《${songName}》新雨空山旋律。空旷山峦在雨后倍显青翠，幽幽晚风中散发着竹叶的芬芳。惬意端坐在苔痕旁微弹古乐，洗净喧嚣尘埃。`,
      visualTheme: {
        backgroundAlpha: 0.08,
        mountainDensity: 3,
        snowy: false,
        birdActivity: 1,
        windSway: 1.6,
        waveStyle: "misty"
      }
    },
    {
      title: "听涛吟",
      author: "太一居士",
      verses: [
        "松涛拍浪震天关",
        "万叠阴霾俯仰间",
        "欲驾白鹤乘风去",
        "极目天涯是玉山"
      ],
      translation: "群峦起伏，松林松涛如浪潮般震动着雄关，仰卧俯瞰之间，心中充斥着乘风飞仙的超脱感。极目苍天，远方那一抹出尘的银白便是传说中的仙境玉山。",
      visualTheme: {
        backgroundAlpha: 0.22,
        mountainDensity: 5,
        snowy: true,
        birdActivity: 3,
        windSway: 1.8,
        waveStyle: "surge"
      }
    }
  ];

  // Pick a random index
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

// Configure Vite middleware or Static files serving
async function configureServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SYS] Server launched on http://0.0.0.0:${PORT} under NODE_ENV=${process.env.NODE_ENV}`);
  });
}

configureServer();
