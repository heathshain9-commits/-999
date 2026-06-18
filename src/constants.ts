export const CHAPTER_PRESETS: Record<number, { note: string, element: string, material: string, name: string, type: string, desc: string, color: string, shape: string, flow: string, mode: string, musicDesc: string, poem: string, patternDesc: string }> = {
  1: { note: '宫', element: '土', material: '土/匏', name: '埙/鼓', type: '古乐', desc: '厚重沉稳，方圆相济。颗粒感如岩石黄土，缓慢向四周沉降扩散。', color: '#D2B48C', shape: 'heavy', flow: 'slow', mode: '宫调式', musicDesc: '五音之主，对应 C 正音。其声雄浑庄重，如大地的厚重与博大。', poem: '宫音慷慨声博大，<br>宛如后土载万物。', patternDesc: '【土·沉降】当前粒子呈现厚重的琥珀色，轨迹受重力场向下沉降扩散，模拟大地的包容与博大之象。' },
  2: { note: '商', element: '金', material: '金/石', name: '编钟', type: '古乐', desc: '清冷肃杀，锐利如芒。质感纯正银白，线条如刀刻，流动感极强。', color: '#E0E0E0', shape: 'sharp', flow: 'fast', mode: '商调式', musicDesc: '清冷肃杀，对应 D 正音。激越旷远，曲调带有秋日的悲悯与苍凉。', poem: '金商一动秋风凉，<br>清响激越寒玉声。', patternDesc: '【金·锐利】当前粒子转化为冷银色，线条呈短促、锐利的刀刻状快速切过，模拟秋日金石激越之气。' },
  3: { note: '角', element: '木', material: '木/竹', name: '竹笛', type: '古乐', desc: '生机盎然，柔韧蔓延。翠绿如竹影，轨迹呈向上的分叉生长感。', color: '#2E8B57', shape: 'curved', flow: 'growth', mode: '角调式', musicDesc: '草木萌芽，对应 E 正音。朝气蓬勃，旋律具有向上的生命力。', poem: '春风一弄角声开，<br>青林翠竹万物生。', patternDesc: '【木·生长】当前粒子呈现翠绿色，运用卷曲噪声呈现向上分叉、无限蔓延的轨迹，模拟草木破土的生命力。' },
  4: { note: '徵', element: '火', material: '革/丝', name: '古琴', type: '古乐', desc: '炽热飞扬，灿烂夺目。朱红飞火，动态急促跳动，轨迹如丝绸。', color: '#B22222', shape: 'spark', flow: 'rapid', mode: '徵调式', musicDesc: '热烈欢快，对应 G 正音。如火飞扬，节奏跳跃紧凑，情绪高亢。', poem: '徵音热烈炽如火，<br>急管繁弦动星河。', patternDesc: '【火·爆发】当前粒子呈朱红色，动态改为高频跳跃、向外突发性飞溅的火星场，模拟盛夏烈火的炽热与欢快。' },
  5: { note: '羽', element: '水', material: '天地', name: '万象', type: '古乐', desc: '空灵流转，万象归一。水墨晕染，抚琴生涟，汇集五行八音。', color: '#0a0a0a', shape: 'ink', flow: 'fluid', mode: '羽调式', musicDesc: '空灵流转，对应 A 正音。幽深如水，万象归一，最宜隔空抚琴。', poem: '羽音幽深如流水，<br>万物归一入虚无。', patternDesc: '【水·万象】当前进入手势互动区。水墨粒子呈流体涡流状在指尖晕染化开，模拟水流的空灵、包容与万象虚无。' }
};

export const hexToRgbString = (hex: string): string => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '18, 18, 18';
};
