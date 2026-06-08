import express from "express";
import path from "path";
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
