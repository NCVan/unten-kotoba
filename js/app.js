/* Kuruma Kotoba — từ vựng lái xe ô tô ở Nhật. Vanilla JS, không cần build.
   Dữ liệu: data/vocab.json. Nhóm & tiến độ: localStorage (khóa "kk:v1"). */
(() => {
  'use strict';

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kataToHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const fold = (s) => kataToHira(String(s || '').normalize('NFKC').toLowerCase())
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  const fmt = (n) => n.toLocaleString('vi-VN');
  const uid = () => Math.random().toString(36).slice(2, 9);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
    markOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    speak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  };

  // ---------- store ----------
  const KEY = 'kk:v1';
  const store = (() => {
    let s;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; }
    if (!s || !Array.isArray(s.groups)) s = { groups: [], known: {}, current: null, prefs: {} };
    s.known ||= {}; s.prefs ||= {};
    if (!s.groups.length) { const g = { id: uid(), name: 'Nhóm của tôi', ids: [] }; s.groups.push(g); s.current = g.id; }
    if (!s.groups.some((g) => g.id === s.current)) s.current = s.groups[0].id;
    return s;
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ } updateNavCount(); };
  const groupById = (id) => store.groups.find((g) => g.id === id);
  const groupsOf = (wid) => store.groups.filter((g) => g.ids.includes(wid));
  function toggleInGroup(g, wid, force) {
    const has = g.ids.includes(wid);
    const want = force ?? !has;
    if (want && !has) g.ids.push(wid);
    if (!want && has) g.ids = g.ids.filter((x) => x !== wid);
    save();
    return want;
  }
  function newGroup(name) {
    const g = { id: uid(), name: name.trim().slice(0, 60) || 'Nhóm mới', ids: [] };
    store.groups.push(g); save(); return g;
  }

  // ---------- data ----------
  let DATA = null, WORDS = [], BYID = new Map();
  async function load() {
    const res = await fetch('data/vocab.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    DATA = await res.json();
    for (const c of DATA.categories) {
      c.count = c.items.length;
      for (const [ja, kana, vi, sign, note] of c.items) {
        const w = { id: c.id + ':' + ja, cat: c, ja, kana, vi, sign: sign || '', note: note || '' };
        w.fja = fold(ja + ' ' + kana);
        w.fvi = fold(vi + ' ' + (note || ''));
        if (BYID.has(w.id)) continue; // trùng trong cùng nhóm: bỏ qua
        BYID.set(w.id, w); WORDS.push(w);
      }
    }
    // dọn id không còn tồn tại trong dữ liệu
    for (const g of store.groups) g.ids = g.ids.filter((id) => BYID.has(id));
    save();
  }
  const signSrc = (code) => 'assets/signs/' + encodeURIComponent(code) + '.svg';

  // ---------- speech ----------
  let jaVoice = null;
  const pickVoice = () => { jaVoice = (speechSynthesis.getVoices() || []).find((v) => /^ja/i.test(v.lang)) || null; };
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(w) {
    if (!('speechSynthesis' in window)) return toast('Trình duyệt không hỗ trợ đọc giọng nói');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(w.kana.replace(/[（）()〜・]/g, ' '));
    u.lang = 'ja-JP'; u.rate = 0.9; if (jaVoice) u.voice = jaVoice;
    speechSynthesis.speak(u);
  }

  // ---------- toast ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800);
  }
  function updateNavCount() {
    const el = $('#navGroupCount'); if (el) el.textContent = store.groups.length > 1 ? String(store.groups.length) : '';
  }

  // ---------- router ----------
  const routes = { list: renderList, groups: renderGroups, cards: renderCards };
  function route() {
    closePopover();
    const [name = 'list', arg = ''] = location.hash.replace(/^#\/?/, '').split('/');
    const fn = routes[name] || renderList;
    document.querySelectorAll('.nav a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.route === (routes[name] ? name : 'list')));
    document.querySelectorAll('.nav a[aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
    if (deckKeyHandler) { document.removeEventListener('keydown', deckKeyHandler); deckKeyHandler = null; }
    fn(decodeURIComponent(arg));
    window.scrollTo(0, 0);
  }

  // =====================================================================
  // LIST
  // =====================================================================
  const listState = { q: '', cat: 'all', limit: 120 };

  function filterWords() {
    const q = fold(listState.q.trim());
    let pool = listState.cat === 'all' ? WORDS : listState.cat === 'signs' ? WORDS.filter((w) => w.sign) : WORDS.filter((w) => w.cat.id === listState.cat);
    if (!q) return pool;
    const toks = q.split(/\s+/).filter(Boolean);
    const out = [];
    for (const w of pool) {
      const hay = w.fja + ' ' + w.fvi;
      if (!toks.every((t) => hay.includes(t))) continue;
      let score = 3;
      const ja = fold(w.ja), kana = fold(w.kana), vi = fold(w.vi);
      if (ja === q || kana === q || vi === q) score = 0;
      else if (ja.startsWith(q) || kana.startsWith(q) || vi.startsWith(q)) score = 1;
      else if (w.fja.includes(q)) score = 2;
      out.push([score, w]);
    }
    return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }

  function renderList() {
    const cats = DATA.categories;
    const signCount = WORDS.filter((w) => w.sign).length;
    const cur = groupById(store.current);
    app.innerHTML = `
      <div class="title-row">
        <div>
          <h1>Từ vựng lái xe ô tô ở Nhật</h1>
          <p class="subline"><strong>${fmt(WORDS.length)}</strong> từ trong <strong>${cats.length}</strong> nhóm chủ đề, <strong>${fmt(signCount)}</strong> từ có hình biển báo</p>
        </div>
        <a class="btn btn-primary" id="studyCur" href="#/cards/g:${esc(cur.id)}">Học flashcard “${esc(cur.name)}” · ${cur.ids.length}</a>
      </div>
      <label class="search">
        <span class="visually-hidden">Tìm từ vựng</span>
        ${ICON.search.replace('<svg', '<svg class="icon" aria-hidden="true"')}
        <input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="Tìm bằng tiếng Nhật, hiragana hoặc tiếng Việt — ví dụ: 駐車, ちゅうしゃ, đỗ xe, do xe" value="${esc(listState.q)}">
        <button class="clear" id="clearQ" type="button" aria-label="Xóa tìm kiếm" ${listState.q ? '' : 'hidden'}>${ICON.x}</button>
      </label>
      <div class="chips" role="group" aria-label="Chủ đề">
        ${chip('all', 'Tất cả')}${chip('signs', 'Có biển báo')}${cats.map((c) => chip(c.id, c.vi)).join('')}
      </div>
      <div class="list-layout">
        <aside class="cats" aria-label="Chủ đề">
          <p class="cats-title">Chủ đề</p>
          ${catBtn('all', 'Tất cả từ vựng', '', WORDS.length)}
          ${catBtn('signs', 'Có hình biển báo', '標識', signCount)}
          ${cats.map((c) => catBtn(c.id, c.vi, c.ja, c.count)).join('')}
        </aside>
        <section class="panel" aria-labelledby="resultsTitle">
          <div class="list-head">
            <h2 class="count" id="resultsTitle" aria-live="polite"></h2>
            <div class="list-head-actions">
              <label class="visually-hidden" for="curGroup">Nhóm đang thêm vào</label>
              <span class="count">Thêm vào</span>
              <select id="curGroup" class="btn">${store.groups.map((g) => `<option value="${esc(g.id)}" ${g.id === store.current ? 'selected' : ''}>${esc(g.name)} (${g.ids.length})</option>`).join('')}</select>
              <button class="btn btn-quiet" id="addAll" type="button">Thêm cả kết quả</button>
            </div>
          </div>
          <ul class="rows" id="rows"></ul>
          <div class="more" id="more" hidden><button class="btn" type="button" id="moreBtn">Xem thêm</button></div>
        </section>
      </div>`;

    const q = $('#q');
    let t;
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { listState.q = q.value; listState.limit = 120; $('#clearQ').hidden = !q.value; drawRows(); }, 80);
    });
    $('#clearQ').addEventListener('click', () => { q.value = ''; listState.q = ''; $('#clearQ').hidden = true; drawRows(); q.focus(); });
    app.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      listState.cat = b.dataset.cat; listState.limit = 120;
      app.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.cat === listState.cat)));
      drawRows();
    }));
    $('#curGroup').addEventListener('change', (e) => { store.current = e.target.value; save(); drawRows(); updateStudyBtn(); });
    $('#addAll').addEventListener('click', () => {
      const g = groupById(store.current); const res = filterWords();
      let n = 0; for (const w of res) if (!g.ids.includes(w.id)) { g.ids.push(w.id); n++; }
      save(); drawRows(); updateStudyBtn();
      toast(n ? `Đã thêm ${fmt(n)} từ vào “${g.name}”` : `Tất cả kết quả đã có trong “${g.name}”`);
    });
    $('#moreBtn').addEventListener('click', () => { listState.limit += 200; drawRows(); });
    $('#rows').addEventListener('click', onRowClick);
    drawRows();
    if (!matchMedia('(max-width: 640px)').matches) q.focus({ preventScroll: true });
  }
  const chip = (id, label) => `<button class="chip" type="button" data-cat="${id}" aria-pressed="${listState.cat === id}">${esc(label)}</button>`;
  const catBtn = (id, vi, ja, n) => `<button class="cat" type="button" data-cat="${id}" aria-pressed="${listState.cat === id}"><span>${esc(vi)}${ja ? `<span class="cat-ja" lang="ja">${esc(ja)}</span>` : ''}</span><span class="n">${fmt(n)}</span></button>`;

  function updateStudyBtn() {
    const g = groupById(store.current), a = $('#studyCur');
    if (a && g) { a.href = '#/cards/g:' + g.id; a.textContent = `Học flashcard “${g.name}” · ${g.ids.length}`; }
    const sel = $('#curGroup');
    if (sel) sel.innerHTML = store.groups.map((x) => `<option value="${esc(x.id)}" ${x.id === store.current ? 'selected' : ''}>${esc(x.name)} (${x.ids.length})</option>`).join('');
  }

  function rowHTML(w, opts = {}) {
    const cur = groupById(store.current);
    const inCur = cur && cur.ids.includes(w.id);
    const gs = groupsOf(w.id);
    const thumb = w.sign
      ? `<img src="${signSrc(w.sign)}" alt="Biển báo: ${esc(w.ja)}" loading="lazy" data-zoom="${esc(w.id)}" width="64" height="56">`
      : '<span class="none" aria-hidden="true"></span>';
    const side = opts.remove
      ? `<button class="icon-btn" type="button" data-act="remove" aria-label="Bỏ “${esc(w.ja)}” khỏi nhóm" title="Bỏ khỏi nhóm">${ICON.trash}</button>`
      : `<div class="in-groups">${gs.map((g) => `<span class="gpill" title="${esc(g.name)}">${esc(g.name)}</span>`).join('')}</div>
         <button class="icon-btn ${inCur ? 'on' : ''}" type="button" data-act="toggle" aria-pressed="${inCur}" aria-label="${inCur ? 'Bỏ khỏi' : 'Thêm vào'} nhóm “${esc(cur.name)}”" title="${inCur ? 'Bỏ khỏi' : 'Thêm vào'} “${esc(cur.name)}”">${inCur ? ICON.markOn : ICON.mark}</button>
         <button class="icon-btn" type="button" data-act="groups" aria-haspopup="dialog" aria-label="Chọn nhóm cho “${esc(w.ja)}”" title="Chọn nhóm">${ICON.more}</button>`;
    return `<li class="row" data-id="${esc(w.id)}">
      <div class="thumb">${thumb}</div>
      <div>
        <div class="word-ja" lang="ja">${esc(w.ja)}</div>
        <div class="word-kana" lang="ja">${esc(w.kana)}</div>
      </div>
      <div class="word-vi">${esc(w.vi)}${w.note ? `<div class="word-note">${esc(w.note)}</div>` : ''}${listState.cat === 'all' || opts.showCat ? `<div class="word-cat">${esc(w.cat.vi)}</div>` : ''}</div>
      <div class="row-side">
        <button class="icon-btn speak" type="button" data-act="speak" aria-label="Nghe phát âm “${esc(w.ja)}”" title="Nghe phát âm">${ICON.speak}</button>
        ${side}
      </div>
    </li>`;
  }

  function drawRows() {
    const res = filterWords();
    const shown = res.slice(0, listState.limit);
    const total = listState.cat === 'all' ? WORDS.length : listState.cat === 'signs' ? WORDS.filter((w) => w.sign).length : DATA.categories.find((c) => c.id === listState.cat).count;
    $('#resultsTitle').innerHTML = listState.q
      ? `<strong>${fmt(res.length)}</strong> kết quả cho “${esc(listState.q)}”`
      : `<strong>${fmt(total)}</strong> từ`;
    $('#rows').innerHTML = shown.length
      ? shown.map((w) => rowHTML(w)).join('')
      : `<li class="empty"><strong>Không tìm thấy từ nào</strong>Thử gõ không dấu (vd: “do xe”), bằng hiragana, hoặc chọn “Tất cả từ vựng”.</li>`;
    $('#more').hidden = res.length <= shown.length;
    if (!$('#more').hidden) $('#moreBtn').textContent = `Xem thêm (${fmt(res.length - shown.length)} từ nữa)`;
  }

  function onRowClick(e) {
    const img = e.target.closest('[data-zoom]');
    if (img) return zoom(BYID.get(img.dataset.zoom));
    const b = e.target.closest('[data-act]'); if (!b) return;
    const li = b.closest('.row'); const w = BYID.get(li.dataset.id);
    const act = b.dataset.act;
    if (act === 'speak') return speak(w);
    if (act === 'toggle') {
      const g = groupById(store.current);
      const on = toggleInGroup(g, w.id);
      li.outerHTML = rowHTML(w);
      updateStudyBtn();
      toast(on ? `Đã thêm vào “${g.name}”` : `Đã bỏ khỏi “${g.name}”`);
    }
    if (act === 'groups') openGroupPopover(b, w);
  }

  // ---------- popover: choose groups ----------
  let popAnchor = null;
  function openGroupPopover(anchor, w) {
    const pop = $('#popover');
    if (popAnchor === anchor && !pop.hidden) return closePopover();
    popAnchor = anchor;
    const draw = () => {
      pop.innerHTML = `<h3>Nhóm chứa “<span lang="ja">${esc(w.ja)}</span>”</h3>
        ${store.groups.map((g) => `<label class="pop-opt"><input type="checkbox" data-g="${esc(g.id)}" ${g.ids.includes(w.id) ? 'checked' : ''}><span>${esc(g.name)}</span><span class="n">${g.ids.length}</span></label>`).join('')}
        <form class="pop-new"><input name="n" placeholder="Tên nhóm mới" aria-label="Tên nhóm mới" maxlength="60"><button class="btn btn-primary" type="submit">Tạo</button></form>`;
      pop.querySelectorAll('[data-g]').forEach((cb) => cb.addEventListener('change', () => {
        toggleInGroup(groupById(cb.dataset.g), w.id, cb.checked); refreshRow(w); updateStudyBtn(); draw();
        pop.querySelector(`[data-g="${cb.dataset.g}"]`)?.focus();
      }));
      pop.querySelector('form').addEventListener('submit', (ev) => {
        ev.preventDefault(); const name = ev.target.n.value.trim(); if (!name) return;
        const g = newGroup(name); toggleInGroup(g, w.id, true); refreshRow(w); updateStudyBtn(); draw();
        toast(`Đã tạo nhóm “${g.name}”`);
      });
    };
    draw();
    pop.hidden = false;
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = Math.min(window.innerWidth - pw - 12, r.right - pw);
    let top = r.bottom + 6; if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 6);
    pop.style.left = Math.max(12, left) + 'px'; pop.style.top = top + 'px';
    pop.querySelector('input')?.focus();
  }
  function closePopover() { const p = $('#popover'); if (p) p.hidden = true; if (popAnchor) { popAnchor = null; } }
  function refreshRow(w) { const li = document.querySelector(`.row[data-id="${CSS.escape(w.id)}"]`); if (li) li.outerHTML = rowHTML(w); }
  document.addEventListener('pointerdown', (e) => { const p = $('#popover'); if (!p.hidden && !p.contains(e.target) && !e.target.closest('[data-act="groups"]')) closePopover(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#popover').hidden) { const a = popAnchor; closePopover(); a?.focus(); } closeZoom(); } });
  window.addEventListener('scroll', () => { $('.bar').classList.toggle('scrolled', scrollY > 4); if (!$('#popover').hidden) closePopover(); }, { passive: true });

  // ---------- zoom a sign ----------
  function zoom(w) {
    closeZoom();
    const d = document.createElement('div'); d.className = 'zoom'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', w.ja);
    d.innerHTML = `<figure><img src="${signSrc(w.sign)}" alt="Biển báo: ${esc(w.ja)}"><figcaption><div class="word-ja" lang="ja">${esc(w.ja)}</div><div class="word-kana" lang="ja">${esc(w.kana)}</div><div class="word-vi">${esc(w.vi)}</div></figcaption></figure>`;
    d.addEventListener('click', closeZoom); document.body.appendChild(d);
  }
  function closeZoom() { document.querySelectorAll('.zoom').forEach((z) => z.remove()); }

  // =====================================================================
  // GROUPS
  // =====================================================================
  function renderGroups(arg) {
    const sel = groupById(arg) || groupById(store.current) || store.groups[0];
    const words = sel ? sel.ids.map((id) => BYID.get(id)).filter(Boolean) : [];
    const known = words.filter((w) => store.known[w.id]).length;
    app.innerHTML = `
      <div class="title-row">
        <div>
          <h1>Nhóm học</h1>
          <p class="subline">Gom từ cần học thành nhóm, rồi luyện bằng flashcard. Có <strong>${store.groups.length}</strong> nhóm.</p>
        </div>
      </div>
      <div class="groups-grid">
        <section class="panel" aria-label="Danh sách nhóm">
          <div class="group-list">
            ${store.groups.map((g) => `<button class="group-item" type="button" data-gid="${esc(g.id)}" aria-pressed="${g.id === sel?.id}"><span class="name">${esc(g.name)}</span><span class="n">${g.ids.length} từ</span></button>`).join('')}
          </div>
          <form class="group-new" id="newG"><input name="n" placeholder="Tên nhóm mới, vd: Biển cấm" aria-label="Tên nhóm mới" maxlength="60"><button class="btn btn-primary" type="submit">Tạo nhóm</button></form>
          <div class="group-tools">
            <button class="btn" type="button" id="exp">Xuất nhóm (.json)</button>
            <label class="btn" for="impFile">Nhập từ file</label>
            <input id="impFile" type="file" accept="application/json,.json" hidden>
          </div>
        </section>
        ${sel ? `
        <section class="panel" aria-labelledby="gname">
          <div class="group-head">
            <label class="visually-hidden" for="gname">Tên nhóm</label>
            <input class="rename" id="gname" value="${esc(sel.name)}" maxlength="60">
            <a class="btn btn-primary" href="#/cards/g:${esc(sel.id)}" ${words.length ? '' : 'aria-disabled="true" tabindex="-1" style="pointer-events:none;opacity:.4"'}>Học flashcard</a>
            <button class="btn btn-quiet" type="button" id="resetKnown" ${known ? '' : 'disabled'}>Đặt lại “đã nhớ”</button>
            <button class="btn btn-quiet" type="button" id="delG" ${store.groups.length > 1 ? '' : 'disabled'}>Xóa nhóm</button>
          </div>
          <div class="group-stats">
            <strong>${words.length}</strong> từ · đã nhớ <strong>${known}</strong> · còn lại <strong>${words.length - known}</strong>
            <div class="known-bar" aria-hidden="true"><span style="width:${words.length ? (known / words.length) * 100 : 0}%"></span></div>
          </div>
          <ul class="rows" id="grows">
            ${words.length ? words.map((w) => rowHTML(w, { remove: true, showCat: true })).join('') : `<li class="empty"><strong>Nhóm này chưa có từ nào</strong>Vào <a href="#/list">Từ vựng</a>, chọn nhóm “${esc(sel.name)}” ở ô “Thêm vào”, rồi bấm nút đánh dấu bên cạnh từ.</li>`}
          </ul>
        </section>` : ''}
      </div>`;

    app.querySelectorAll('[data-gid]').forEach((b) => b.addEventListener('click', () => { store.current = b.dataset.gid; save(); location.hash = '#/groups/' + b.dataset.gid; }));
    $('#newG').addEventListener('submit', (e) => {
      e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return e.target.n.focus();
      const g = newGroup(n); store.current = g.id; save(); location.hash = '#/groups/' + g.id; toast(`Đã tạo nhóm “${g.name}”`);
    });
    $('#exp').addEventListener('click', exportGroups);
    $('#impFile').addEventListener('change', importGroups);
    if (!sel) return;
    $('#gname').addEventListener('change', (e) => { sel.name = e.target.value.trim().slice(0, 60) || sel.name; save(); renderGroups(sel.id); toast('Đã đổi tên nhóm'); });
    $('#delG').addEventListener('click', () => {
      if (!confirm(`Xóa nhóm “${sel.name}” (${sel.ids.length} từ)? Từ vựng gốc không bị ảnh hưởng.`)) return;
      store.groups = store.groups.filter((g) => g !== sel); store.current = store.groups[0].id; save();
      location.hash = '#/groups/' + store.current; toast('Đã xóa nhóm');
    });
    $('#resetKnown').addEventListener('click', () => { for (const w of words) delete store.known[w.id]; save(); renderGroups(sel.id); });
    $('#grows').addEventListener('click', (e) => {
      const img = e.target.closest('[data-zoom]'); if (img) return zoom(BYID.get(img.dataset.zoom));
      const b = e.target.closest('[data-act]'); if (!b) return;
      const w = BYID.get(b.closest('.row').dataset.id);
      if (b.dataset.act === 'speak') return speak(w);
      if (b.dataset.act === 'remove') { toggleInGroup(sel, w.id, false); renderGroups(sel.id); toast(`Đã bỏ “${w.ja}” khỏi nhóm`); }
    });
  }

  function exportGroups() {
    const blob = new Blob([JSON.stringify({ app: 'kuruma-kotoba', version: 1, groups: store.groups, known: store.known }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'kuruma-kotoba-nhom.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importGroups(e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then((t) => {
      const d = JSON.parse(t);
      if (!Array.isArray(d.groups)) throw new Error('bad');
      let added = 0;
      for (const g of d.groups) {
        const ids = (g.ids || []).filter((id) => BYID.has(id));
        const same = store.groups.find((x) => x.name === g.name);
        if (same) { for (const id of ids) if (!same.ids.includes(id)) same.ids.push(id); }
        else { store.groups.push({ id: uid(), name: String(g.name || 'Nhóm nhập').slice(0, 60), ids }); added++; }
      }
      Object.assign(store.known, d.known || {});
      save(); renderGroups(); toast(`Đã nhập: ${added} nhóm mới, các nhóm trùng tên đã được gộp`);
    }).catch(() => toast('File không đúng định dạng'));
  }

  // =====================================================================
  // FLASHCARDS
  // =====================================================================
  let deckKeyHandler = null;
  function sourceWords(src) {
    const [k, id] = [src.slice(0, 1), src.slice(2)];
    if (k === 'g') { const g = groupById(id); return g ? g.ids.map((x) => BYID.get(x)).filter(Boolean) : []; }
    if (k === 'c') return id === 'signs' ? WORDS.filter((w) => w.sign) : WORDS.filter((w) => w.cat.id === id);
    return [];
  }
  function sourceName(src) {
    const id = src.slice(2);
    if (src[0] === 'g') return groupById(id)?.name || '';
    if (id === 'signs') return 'Tất cả biển báo có hình';
    return DATA.categories.find((c) => c.id === id)?.vi || '';
  }

  function renderCards(arg) {
    const p = Object.assign({ dir: 'ja', shuffle: true, skipKnown: false, kanaFront: false }, store.prefs);
    let src = /^[gc]:/.test(arg) ? arg : (store.prefs.src || 'g:' + store.current);
    if (src[0] === 'g' && !groupById(src.slice(2))) src = 'g:' + store.current;
    store.prefs.src = src; save();

    app.innerHTML = `
      <div class="title-row">
        <div>
          <h1>Flashcard</h1>
          <p class="subline" id="deckLine"></p>
        </div>
      </div>
      <div class="cards-layout">
        <section class="stage" id="stage" aria-label="Thẻ học"></section>
        <aside class="panel settings settings-panel" aria-label="Tùy chọn">
          <label class="field"><span>Học từ</span>
            <select id="src">
              <optgroup label="Nhóm của bạn">${store.groups.map((g) => `<option value="g:${esc(g.id)}">${esc(g.name)} (${g.ids.length})</option>`).join('')}</optgroup>
              <optgroup label="Chủ đề">
                <option value="c:signs">Tất cả biển báo có hình (${WORDS.filter((w) => w.sign).length})</option>
                ${DATA.categories.map((c) => `<option value="c:${c.id}">${esc(c.vi)} (${c.count})</option>`).join('')}
              </optgroup>
            </select>
          </label>
          <div class="field"><span>Mặt trước</span>
            <div class="seg" role="group" aria-label="Mặt trước">
              <button type="button" data-dir="ja" aria-pressed="${p.dir === 'ja'}">Tiếng Nhật</button>
              <button type="button" data-dir="vi" aria-pressed="${p.dir === 'vi'}">Tiếng Việt</button>
            </div>
          </div>
          <label class="check"><input type="checkbox" id="shuffle" ${p.shuffle ? 'checked' : ''}> Trộn ngẫu nhiên</label>
          <label class="check"><input type="checkbox" id="kanaFront" ${p.kanaFront ? 'checked' : ''}> Hiện hiragana ở mặt trước</label>
          <label class="check"><input type="checkbox" id="skipKnown" ${p.skipKnown ? 'checked' : ''}> Bỏ qua từ đã nhớ</label>
          <button class="btn" type="button" id="restart">Bắt đầu lại</button>
        </aside>
      </div>`;
    $('#src').value = src;
    $('#src').addEventListener('change', (e) => { location.hash = '#/cards/' + e.target.value; });
    app.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
      store.prefs.dir = b.dataset.dir; save();
      app.querySelectorAll('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      drawCard();
    }));
    for (const id of ['shuffle', 'kanaFront', 'skipKnown']) $('#' + id).addEventListener('change', (e) => {
      store.prefs[id] = e.target.checked; save(); if (id === 'kanaFront') drawCard(); else start();
    });
    $('#restart').addEventListener('click', start);

    let deck = [], pos = 0, flipped = false, stats = { known: 0, again: 0 }, total = 0;

    function start() {
      const all = sourceWords(src);
      let ws = store.prefs.skipKnown ? all.filter((w) => !store.known[w.id]) : all.slice();
      if (store.prefs.shuffle ?? true) shuffle(ws);
      deck = ws; pos = 0; flipped = false; stats = { known: 0, again: 0 }; total = ws.length;
      $('#deckLine').innerHTML = `Đang học <strong>${esc(sourceName(src))}</strong> · ${fmt(all.length)} từ, đã nhớ ${fmt(all.filter((w) => store.known[w.id]).length)}`;
      drawCard();
    }

    function drawCard() {
      const stage = $('#stage');
      if (!total) {
        const isGroup = src[0] === 'g';
        stage.innerHTML = `<div class="panel done"><h2>${isGroup ? 'Nhóm này chưa có từ nào' : 'Không còn từ nào để học'}</h2>
          <p class="subline">${isGroup ? 'Vào màn hình Từ vựng và bấm nút đánh dấu bên cạnh từ để thêm vào nhóm, hoặc chọn một chủ đề ở ô “Học từ”.' : 'Bỏ chọn “Bỏ qua từ đã nhớ” để ôn lại toàn bộ.'}</p>
          <a class="btn btn-primary" href="#/list">Mở danh sách từ vựng</a></div>`;
        return;
      }
      if (pos >= deck.length) {
        stage.innerHTML = `<div class="panel done"><h2>Xong lượt học</h2>
          <div class="figure">${stats.known} / ${total}</div>
          <p class="subline">Đã nhớ ${stats.known} từ, bấm “Chưa nhớ” ${stats.again} lần.</p>
          <button class="btn btn-primary btn-lg" type="button" id="again">Học lại từ đầu</button></div>`;
        $('#again').addEventListener('click', start);
        return;
      }
      const w = deck[pos];
      const dir = store.prefs.dir || 'ja';
      const img = w.sign ? `<img class="sign" src="${signSrc(w.sign)}" alt="Biển báo">` : '';
      const jaBlock = (withKana) => `<div class="big-ja" lang="ja">${esc(w.ja)}</div>${withKana ? `<div class="kana" lang="ja">${esc(w.kana)}</div>` : ''}`;
      const front = dir === 'ja'
        ? `${img}${jaBlock(store.prefs.kanaFront)}`
        : `<div class="big-vi">${esc(w.vi)}</div>`;
      const back = dir === 'ja'
        ? `${img}<div class="kana" lang="ja">${esc(w.kana)}</div><div class="big-vi">${esc(w.vi)}</div>${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}`
        : `${img}${jaBlock(true)}${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}`;
      const remaining = deck.length - pos;
      stage.innerHTML = `
        <div class="progress" aria-label="Tiến độ">
          <span><strong>${Math.min(pos + 1, deck.length)}</strong> / ${deck.length}</span>
          <span class="track" aria-hidden="true"><span class="k" style="width:${(stats.known / total) * 100}%"></span><span class="s" style="width:${(Math.max(0, total - stats.known - remaining) / total) * 100}%"></span></span>
          <span>đã nhớ <strong>${stats.known}</strong></span>
        </div>
        <button class="card ${flipped ? 'flipped' : ''}" type="button" id="card" aria-label="Lật thẻ">
          <div class="card-inner">
            <div class="face front" aria-hidden="${flipped}"><span class="meta">${esc(w.cat.vi)}</span>${front}<span class="hint">Bấm vào thẻ hoặc phím cách để lật</span></div>
            <div class="face back" aria-hidden="${!flipped}"><span class="meta">${esc(w.cat.vi)}</span>${back}</div>
          </div>
        </button>
        <div class="card-actions">
          <button class="icon-btn prev" type="button" id="prev" aria-label="Thẻ trước" ${pos ? '' : 'disabled'} style="width:48px;height:48px">${ICON.left}</button>
          <button class="btn btn-again" type="button" id="no">Chưa nhớ</button>
          <button class="btn btn-know" type="button" id="yes">Đã nhớ</button>
          <button class="icon-btn next" type="button" id="speakC" aria-label="Nghe phát âm" style="width:48px;height:48px">${ICON.speak}</button>
        </div>
        <p class="keys"><kbd>Space</kbd> lật thẻ · <kbd>1</kbd> chưa nhớ · <kbd>2</kbd> đã nhớ · <kbd>←</kbd> thẻ trước · <kbd>S</kbd> nghe</p>`;
      const card = $('#card');
      card.addEventListener('click', flip);
      $('#no').addEventListener('click', () => mark(false));
      $('#yes').addEventListener('click', () => mark(true));
      $('#prev').addEventListener('click', () => { if (pos) { pos--; flipped = false; drawCard(); } });
      $('#speakC').addEventListener('click', () => speak(w));
      // vuốt trên điện thoại: trái = chưa nhớ, phải = đã nhớ
      let x0 = null;
      card.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      card.addEventListener('touchend', (e) => {
        if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 70) { e.preventDefault(); mark(dx > 0); }
      });
    }
    function flip() { flipped = !flipped; const c = $('#card'); if (!c) return; c.classList.toggle('flipped', flipped); c.querySelector('.front').setAttribute('aria-hidden', String(flipped)); c.querySelector('.back').setAttribute('aria-hidden', String(!flipped)); }
    function mark(ok) {
      const w = deck[pos]; if (!w) return;
      if (ok) { store.known[w.id] = true; stats.known++; }
      else { delete store.known[w.id]; stats.again++; deck.push(w); }
      save(); pos++; flipped = false; drawCard();
    }
    deckKeyHandler = (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (e.key === ' ' || e.key === 'Enter') { if (e.target.closest('button') && e.target.id !== 'card') return; e.preventDefault(); flip(); }
      else if (e.key === '1') mark(false);
      else if (e.key === '2') mark(true);
      else if (e.key === 'ArrowLeft') $('#prev')?.click();
      else if (e.key === 'ArrowRight') mark(true);
      else if (e.key.toLowerCase() === 's' && deck[pos]) speak(deck[pos]);
    };
    document.addEventListener('keydown', deckKeyHandler);
    start();
  }

  // ---------- boot ----------
  window.addEventListener('hashchange', route);
  updateNavCount();
  load().then(route).catch((err) => {
    app.innerHTML = `<div class="error"><h1>Không tải được dữ liệu</h1>
      <p>Trình duyệt chặn đọc file khi mở trực tiếp <code>index.html</code> (file://). Hãy mở bằng một máy chủ tĩnh, ví dụ chạy <code>python -m http.server</code> trong thư mục dự án rồi vào <code>http://localhost:8000</code>, hoặc dùng bản trên GitHub Pages.</p>
      <p>Chi tiết: ${esc(err.message)}</p></div>`;
  });
})();
