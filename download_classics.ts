import fs from 'fs';
import path from 'path';
import https from 'https';

const FILES = {
  "chunjiang.ogg": "https://upload.wikimedia.org/wikipedia/commons/4/4b/Guzheng_-_Spring_River_Flower_Moon_Night.ogg",
  "jiukuang.ogg": "https://upload.wikimedia.org/wikipedia/commons/9/9f/Guqin_-_Jiu_Kuang.ogg",
  "shenrenchang.ogg": "https://upload.wikimedia.org/wikipedia/commons/2/23/Guqin_-_Shen_Ren_Chang.ogg",
  "youlan.ogg": "https://upload.wikimedia.org/wikipedia/commons/d/df/Guqin_-_You_Lan.ogg",
  // Let's use another guqin file
  "pingsha.ogg": "https://upload.wikimedia.org/wikipedia/commons/d/df/Guqin_-_You_Lan.ogg"
};

const publicDir = path.join(process.cwd(), 'public');
if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

async function download() {
  for (const [filename, url] of Object.entries(FILES)) {
    const dest = path.join(publicDir, filename);
    await new Promise((resolve) => {
      https.get(url, (res) => {
        if (res.statusCode === 200) {
          const file = fs.createWriteStream(dest);
          res.pipe(file);
          file.on('finish', () => { file.close(); resolve(true); });
        } else {
          console.error("Failed", filename, res.statusCode);
          resolve(false);
        }
      });
    });
  }
  console.log("Done");
}

download();
