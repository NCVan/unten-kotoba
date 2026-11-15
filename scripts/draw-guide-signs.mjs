// Vẽ các biển chỉ dẫn / dấu hiệu không có sẵn trên Wikimedia Commons (mã "g-...").
// Hình đơn giản hóa, chỉ để minh họa khi học.  Chạy: node scripts/draw-guide-signs.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const out = path.join(root, 'assets/signs');
fs.mkdirSync(out, { recursive: true });

const BLUE = '#0b4ea2', GREEN = '#00775a', WHITE = '#ffffff';
const JP = "font-family='Noto Sans JP, Hiragino Sans, Yu Gothic, sans-serif' font-weight='700'";

const boardText = (w, h, bg, lines, size) => {
  const step = size * 1.2, y0 = h / 2 - ((lines.length - 1) * step) / 2 + size * 0.36;
  const t = lines.map((l, i) => `<text x='${w / 2}' y='${y0 + i * step}' fill='${WHITE}' font-size='${size}' text-anchor='middle' ${JP}>${l}</text>`).join('');
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'><rect x='2' y='2' width='${w - 4}' height='${h - 4}' rx='10' fill='${bg}' stroke='${WHITE}' stroke-width='4'/>${t}</svg>`;
};

const signs = {
  'g-parking': `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect x='4' y='4' width='192' height='192' rx='14' fill='${BLUE}' stroke='${WHITE}' stroke-width='6'/><text x='100' y='150' fill='${WHITE}' font-size='140' text-anchor='middle' font-family='Arial, sans-serif' font-weight='700'>P</text></svg>`,
  'g-phone': boardText(240, 200, BLUE, ['非常電話', 'SOS'], 44),
  'g-taihi': boardText(240, 160, BLUE, ['待避所'], 56),
  'g-hijou': boardText(260, 180, BLUE, ['非常', '駐車帯'], 52),
  'g-touhan': boardText(260, 180, BLUE, ['登坂', '車線'], 56),
  'g-sa': boardText(260, 180, GREEN, ['SA', 'サービスエリア'], 40),
  'g-pa': boardText(260, 180, GREEN, ['PA', 'パーキングエリア'], 36),
  'g-kokudou': `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 210'><path d='M8 8 H192 V120 Q192 170 100 202 Q8 170 8 120 Z' fill='${BLUE}' stroke='${WHITE}' stroke-width='6'/><text x='100' y='52' fill='${WHITE}' font-size='34' text-anchor='middle' ${JP}>国道</text><text x='100' y='150' fill='${WHITE}' font-size='92' text-anchor='middle' font-family='Arial, sans-serif' font-weight='700'>1</text></svg>`,
  'g-houmen': `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'><rect x='3' y='3' width='294' height='194' rx='10' fill='${BLUE}' stroke='${WHITE}' stroke-width='5'/><path d='M150 180 V80 M150 80 l-16 22 M150 80 l16 22 M150 120 H60 M60 120 l20 -14 M60 120 l20 14 M150 120 H240 M240 120 l-20 -14 M240 120 l-20 14' stroke='${WHITE}' stroke-width='9' fill='none' stroke-linecap='round'/><text x='150' y='50' fill='${WHITE}' font-size='30' text-anchor='middle' ${JP}>東京</text><text x='58' y='170' fill='${WHITE}' font-size='26' text-anchor='middle' ${JP}>横浜</text><text x='242' y='170' fill='${WHITE}' font-size='26' text-anchor='middle' ${JP}>千葉</text></svg>`,
  'g-wakaba': `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 240'><path d='M100 230 L12 150 V10 L100 80 Z' fill='#f2c200' stroke='#222' stroke-width='3'/><path d='M100 230 L188 150 V10 L100 80 Z' fill='#119a3f' stroke='#222' stroke-width='3'/></svg>`,
  'g-karimen': `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 120'><rect x='3' y='3' width='294' height='114' fill='${WHITE}' stroke='#222' stroke-width='4'/><text x='150' y='58' fill='#222' font-size='40' text-anchor='middle' ${JP}>仮免許</text><text x='150' y='102' fill='#222' font-size='34' text-anchor='middle' ${JP}>練習中</text></svg>`,
};

for (const [k, v] of Object.entries(signs)) fs.writeFileSync(path.join(out, k + '.svg'), v);
console.log('drew', Object.keys(signs).length, 'signs');
