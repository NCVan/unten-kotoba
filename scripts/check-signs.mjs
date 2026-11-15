// Kiểm tra: mọi mã biển báo trong data/vocab.json đều có file SVG hợp lệ trong assets/signs/,
// và in bảng đối chiếu tên từ vựng ↔ tên file nguồn (CREDITS.json).  Chạy: node scripts/check-signs.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const credits = JSON.parse(fs.readFileSync(path.join(root, 'assets/signs/CREDITS.json'), 'utf8'));
let bad = 0, n = 0;
for (const c of data.categories) for (const [ja, , vi, sign] of c.items) {
  if (!sign) continue;
  n++;
  const f = path.join(root, 'assets/signs', sign + '.svg');
  const txt = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const ok = txt.includes('<svg') && !txt.includes('<html');
  if (!ok) bad++;
  const src = sign.startsWith('g-') ? '(tự vẽ)' : credits[sign]?.file || '(không rõ nguồn)';
  console.log(`${ok ? 'OK ' : 'LỖI'}  ${sign.padEnd(28)} ${ja}  —  ${vi}  [${src}]`);
}
console.log(`\n${n - bad}/${n} biển báo hiển thị được${bad ? `, ${bad} lỗi — chạy lại: node scripts/fetch-signs.mjs` : ''}`);
process.exit(bad ? 1 : 0);
