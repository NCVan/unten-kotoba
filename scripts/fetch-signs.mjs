// Tải hình biển báo (SVG, public domain / CC) từ Wikimedia Commons về assets/signs/
// Chạy: node scripts/fetch-signs.mjs   (bỏ qua file đã có; mã bắt đầu bằng "g-" là hình tự vẽ)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/vocab.json'), 'utf8'));
const outDir = path.join(root, 'assets/signs');
fs.mkdirSync(outDir, { recursive: true });

const codes = new Set();
for (const c of data.categories) for (const it of c.items) if (it[3] && !it[3].startsWith('g-')) codes.add(it[3]);

const UA = { 'User-Agent': 'kuruma-kotoba-static-site/1.0 (educational, one-off download)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const creditsPath = path.join(outDir, 'CREDITS.json');
const credits = fs.existsSync(creditsPath) ? JSON.parse(fs.readFileSync(creditsPath, 'utf8')) : {};

async function info(title) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=LicenseShortName|Artist&format=json&titles=' + encodeURIComponent('File:' + title);
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { headers: UA });
    const t = await r.text();
    if (t.startsWith('{')) {
      const p = Object.values(JSON.parse(t).query.pages)[0];
      return p.imageinfo ? p.imageinfo[0] : null;
    }
    await sleep(4000 * (i + 1));
  }
  return null;
}

for (const code of codes) {
  const dest = path.join(outDir, code + '.svg');
  if (fs.existsSync(dest) && !fs.readFileSync(dest, 'utf8').includes('<html')) continue;
  let got = null, title = null;
  for (const prefix of ['Japan_road_sign_', 'Japanese_road_sign_']) {
    title = prefix + code + '.svg';
    got = await info(title);
    await sleep(800);
    if (got) break;
  }
  if (!got) { console.log('MISSING', code); continue; }
  let svg = null;
  for (let i = 1; i <= 6 && !svg; i++) {
    const r = await fetch(got.url, { headers: UA });
    const t = await r.text();
    if (r.ok && t.includes('<svg') && !t.includes('<html')) svg = t;
    else {
      // 429: làm theo Retry-After của Wikimedia (thường 600 giây), không gửi dồn
      const ra = Number(r.headers.get('retry-after')) || 0;
      const ms = Math.max(ra * 1000 + 5000, 8000 * i);
      console.log('wait', code, r.status, Math.round(ms / 1000) + 's');
      await sleep(ms);
    }
  }
  if (!svg) { console.log('FAILED', code); continue; }
  // An toàn: bỏ script / handler nếu có (hình chỉ hiển thị qua <img>, nhưng vẫn làm sạch)
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '');
  fs.writeFileSync(dest, svg);
  const m = got.extmetadata || {};
  credits[code] = {
    file: title.replace(/_/g, ' '),
    source: got.descriptionurl,
    license: m.LicenseShortName?.value || '',
    artist: (m.Artist?.value || '').replace(/<[^>]+>/g, '').trim(),
  };
  console.log('ok', code, credits[code].license);
  fs.writeFileSync(creditsPath, JSON.stringify(credits, null, 1));
  await sleep(5000);
}
fs.writeFileSync(creditsPath, JSON.stringify(credits, null, 1));
