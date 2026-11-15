// Xuất data/vocab.json ra data/vocab.csv (UTF-8 có BOM, mở thẳng bằng Excel).
// Chạy: node scripts/export-csv.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const rows = [['nhom_id', 'nhom_jp', 'nhom_vi', 'tu_vung', 'hiragana', 'nghia_tieng_viet', 'hinh_bien_bao', 'ghi_chu']];
for (const c of data.categories)
  for (const [ja, kana, vi, sign, note] of c.items)
    rows.push([c.id, c.ja, c.vi, ja, kana, vi, sign ? `assets/signs/${sign}.svg` : '', note || '']);
fs.writeFileSync(path.join(root, 'data/vocab.csv'), '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n'));
console.log('wrote', rows.length - 1, 'rows');
