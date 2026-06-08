export const CHAPTER_PRESETS: Record<number, { note: string, element: string, material: string, name: string, type: string, desc: string, color: string, shape: string, flow: string, mode: string, musicDesc: string, poem: string }> = {
  1: { note: '宫', element: '土', material: '土/匏', name: '埙/鼓', type: '古乐', desc: '厚重沉稳，方圆相济。颗粒感如岩石黄土，缓慢向四周沉降扩散。', color: '#D2B48C', shape: 'heavy', flow: 'slow', mode: '宫调式 (Gong Mode)', musicDesc: '五音之主，对应 C 正音。其声雄浑庄重，如大地的厚重与博大。', poem: '宫音慷慨声博大，宛如后土载万物。' },
  2: { note: '商', element: '金', material: '金/石', name: '编钟', type: '古乐', desc: '清冷肃杀，锐利如芒。质感纯正银白，线条如刀刻，流动感极强。', color: '#E0E0E0', shape: 'sharp', flow: 'fast', mode: '商调式 (Shang Mode)', musicDesc: '清冷肃杀，对应 D 正音。激越旷远，曲调带有秋日的悲悯与苍凉。', poem: '金商一动秋风凉，清响激越寒玉声。' },
  3: { note: '角', element: '木', material: '木/竹', name: '竹笛', type: '古乐', desc: '生机盎然，柔韧蔓延。翠绿如竹影，轨迹呈向上的分叉生长感。', color: '#2E8B57', shape: 'curved', flow: 'growth', mode: '角调式 (Jue Mode)', musicDesc: '草木萌芽，对应 E 正音。朝气蓬勃，旋律具有向上的生命力。', poem: '春风一弄角声开，青林翠竹万物生。' },
  4: { note: '徵', element: '火', material: '革/丝', name: '古琴', type: '古乐', desc: '炽热飞扬，灿烂夺目。朱红飞火，动态急促跳动，轨迹如丝绸。', color: '#B22222', shape: 'spark', flow: 'rapid', mode: '徵调式 (Zhi Mode)', musicDesc: '热烈欢快，对应 G 正音。如火飞扬，节奏跳跃紧凑，情绪高亢。', poem: '徵音热烈炽如火，急管繁弦动星河。' },
  5: { note: '羽', element: '水', material: '天地', name: '万象', type: '古乐', desc: '空灵流转，万象归一。水墨晕染，抚琴生涟，汇集五行八音。', color: '#0a0a0a', shape: 'ink', flow: 'fluid', mode: '羽调式 (Yu Mode)', musicDesc: '空灵流转，对应 A 正音。幽深如水，万象归一，最宜隔空抚琴。', poem: '羽音幽深如流水，万物归一入虚无。' }
};

export const hexToRgbString = (hex: string): string => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '18, 18, 18';
};
