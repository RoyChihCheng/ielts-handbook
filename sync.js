'use strict';
// ── 跨裝置同步：只有用專屬連結開過的裝置才啟用；資料存到老師的 Google 試算表 ──
(() => {
  if (!ME) return;
  const MK = SKEY + ':meta', $s = document.getElementById('sync');
  // v 版本號　d 還沒上傳的項目　at 最後修改時間　star/rw 逐字記錄加入(+)或移除(-)的時間　logs 待傳的作答紀錄
  let m = { v: {}, d: {}, at: {}, star: {}, rw: {}, logs: [], tr: {}, name: '' };
  try { m = { ...m, ...JSON.parse(localStorage.getItem(MK) || '{}') }; } catch {}
  const keep = () => { try { localStorage.setItem(MK, JSON.stringify(m)); } catch {} };
  const flatRw = () => Object.entries(db.rw).flatMap(([r, o]) => Object.keys(o).filter(k => o[k]).map(k => `${r}|${k}`));
  const body = k => JSON.stringify([db.ans[k] || null, db.score[k] || null]);
  const blank = k => !db.score[k] && !(db.ans[k] && (db.ans[k].done || Object.values(db.ans[k].v).some(Boolean)));
  let snap = {}, timer = 0, busy = false, again = false, first = true;
  const shoot = () => { snap = {}; new Set([...Object.keys(db.ans), ...Object.keys(db.score)]).forEach(k => { snap[k] = body(k); }); };
  const show = (t, c) => { $s.hidden = false; $s.className = c || ''; $s.textContent = (m.name ? m.name + '　' : '') + t; };

  // 找出這次改了什麼
  function diff(when) {
    let hit = false; const now = when || Date.now();
    new Set([...Object.keys(db.ans), ...Object.keys(db.score)]).forEach(k => {
      const b = body(k); if (b === snap[k]) return; const known = snap[k] !== undefined || m.v['k' + k]; snap[k] = b;
      if (!known && blank(k)) return; m.d['k' + k] = 1; m.at[k] = now; hit = true;
    });
    const marks = (log, on, key) => {
      on.forEach(w => { if (!(log[w] > 0)) { log[w] = now; m.d[key] = 1; hit = true; } });
      const set = new Set(on); Object.keys(log).forEach(w => { if (log[w] > 0 && !set.has(w)) { log[w] = -now; m.d[key] = 1; hit = true; } });
    };
    marks(m.star, Object.keys(db.star), 'star'); marks(m.rw, flatRw(), 'rw');
    return hit;
  }
  window.onSave = () => { if (diff()) { keep(); show('待儲存', 'wait'); later(6000); } };
  const later = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); };

  const pack = k => k === 'star' ? m.star : k === 'rw' ? m.rw : { a: db.ans[k.slice(1)] || null, s: db.score[k.slice(1)] || null, at: m.at[k.slice(1)] || 0 };
  // 收到雲端的版本。這台也改過同一節時合併：以較晚的為主，沒寫的題目用另一份補上
  function take(k, d) {
    if (k === 'star' || k === 'rw') {
      const log = m[k]; let mine = false;
      Object.keys(d).forEach(w => { if (!log[w] || Math.abs(d[w]) > Math.abs(log[w])) log[w] = d[w]; });
      Object.keys(log).forEach(w => { if (log[w] !== d[w]) mine = true; });
      if (k === 'star') { db.star = {}; Object.keys(log).forEach(w => { if (log[w] > 0) db.star[w] = 1; }); }
      else { db.rw = {}; Object.keys(log).forEach(x => { if (log[x] > 0) { const [r, p] = x.split('|'); (db.rw[r] || (db.rw[r] = {}))[p] = true; } }); }
      if (mine) m.d[k] = 1; else delete m.d[k];
      return;
    }
    const id = k.slice(1); let x = d;
    if (m.d[k] && !blank(id)) {
      const me = pack(k), [late, old] = me.at >= d.at ? [me, d] : [d, me];
      x = { ...late, s: late.s || old.s };
      if (late.a && old.a && !late.a.done) {
        const v = { ...old.a.v }; Object.keys(late.a.v).forEach(n => { if (late.a.v[n]) v[n] = late.a.v[n]; });
        x.a = { ...late.a, v, over: { ...old.a.over, ...late.a.over } };
      } else x.a = late.a || old.a;
    }
    if (JSON.stringify([x.a, x.s]) === JSON.stringify([d.a, d.s])) delete m.d[k]; else m.d[k] = 1;
    if (x.a) db.ans[id] = x.a; else delete db.ans[id];
    if (x.s) db.score[id] = x.s; else delete db.score[id];
    m.at[id] = Math.max(x.at || 0, m.at[id] || 0); snap[id] = body(id);
  }

  async function sync(leaving) {
    clearTimeout(timer); if (busy) { again = true; return; } busy = true; again = false;
    const sent = {}, items = {}; Object.keys(m.d).forEach(k => { items[k] = { v: m.v[k] || 0, d: pack(k) }; sent[k] = JSON.stringify(items[k].d); });
    const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 25000); show('儲存中', 'wait');
    try {
      const text = JSON.stringify({ s: ME, items, have: m.v, logs: m.logs });
      // text/plain 不會觸發 CORS 預檢，Apps Script 才收得到
      const r = await (await fetch(CFG, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: text, signal: ctl.signal, keepalive: leaving === true && text.length < 15000 })).json();
      if (!r.ok) { show(r.err === 'code' ? '連結無效，請向老師要新的連結' : '雲端暫時無法儲存，已存在這台裝置', 'bad'); if (r.err !== 'code') later(60000); return; }
      m.name = r.name || '';
      Object.keys(r.saved).forEach(k => { m.v[k] = r.saved[k]; if (JSON.stringify(pack(k)) === sent[k]) delete m.d[k]; });
      const got = new Set(r.logs); m.logs = m.logs.filter(g => !got.has(g.id));
      const ks = Object.keys(r.items); ks.forEach(k => { m.v[k] = r.items[k].v; take(k, r.items[k].d); });
      if (ks.length) { store(); const f = document.activeElement, no = f && f.dataset && f.dataset.no, c = cur(); if (first || !no || (c && ks.includes('k' + c.k))) { const p = no && f.selectionStart; render(1); const g = no && document.querySelector(`[data-no="${no}"]`); if (g) { g.focus({ preventScroll: true }); try { g.setSelectionRange(p, p); } catch {} } } }
      keep(); if (Object.keys(m.d).length || m.logs.length) again = true; else show('已存到雲端', 'ok');
    } catch { show('離線中，連上網路後會自動儲存', 'bad'); later(30000); } finally { clearTimeout(stop); busy = false; if (again) later(800); }
  }

  // 對答案時留下一筆紀錄給老師看
  window.onSubmit = (c, st, res) => {
    const now = Date.now(), test = c.k[0] === 'T', s = byId[c.k], name = v => v || '（沒有作答）';
    const opt = (i, v) => { const o = i.q && Array.isArray(i.q[1]) ? i.q[1] : i.q && i.q[0] === 'MC' ? i.q.slice(2, 6) : i.part === 'B' ? i.b[1] : null; return o && v ? `${v} ${o[L.indexOf(v)] || ''}` : i.part === 'A' && v && s ? `${v} ${s.bank[L.indexOf(v)] || ''}` : v; };
    const ask = i => i.part === 'A' ? '短文填空' : i.part === 'B' ? i.b[0].replace(/\*\*/g, '') : i.part === 'C' ? i.c[0].replace(/<\/?u>/g, '') : i.part === 'D' ? `${i.d[0]}（${i.d[1]}）` : String((i.q && (typeof i.q[0] === 'string' && i.q[0].length > 3 ? i.q[0] : i.q[1])) || '');
    const trans = c.list.filter(i => i.self && (st.v[i.no] || '').trim() && m.tr[`${c.k}-${i.no}`] !== st.v[i.no].trim()).map(i => { m.tr[`${c.k}-${i.no}`] = st.v[i.no].trim(); return [i.no, i.e[0], st.v[i.no].trim(), i.show]; });
    m.logs.push({ id: `${c.k}-${now}`, at: now, unit: test ? `總複習 ${c.k.slice(1)}` : `${c.k} ${s.zh}`, s: db.score[c.k].s, t: db.score[c.k].t, min: Math.max(1, Math.round((st.sec || 0) / 60)), wrong: c.list.filter(i => !i.self && !res[i.no]).map(i => [i.no, ask(i), name(opt(i, (st.v[i.no] || '').trim())), i.q && i.q[0] === 'MC' ? opt(i, i.key) : i.show]), trans });
    diff(); keep(); later(50);
  };
  window.myLink = () => `${location.origin}${location.pathname}?s=${ME}`;
  window.logout = async () => {
    await sync(); const left = Object.keys(m.d).length || m.logs.length;
    if (!confirm(left ? '有紀錄還沒存到雲端，現在登出會遺失。確定要登出嗎？' : '登出後，這台裝置不會留下你的紀錄。下次用專屬連結打開就會回來。要登出嗎？')) return;
    clearTimeout(timer); [SKEY, MK, KEY + ':me'].forEach(k => localStorage.removeItem(k)); window.onSave = null; location.href = location.pathname;
  };

  // 啟動：先把這台裝置原有的紀錄併進來（要本人同意），再向雲端拿資料
  shoot(); Object.keys(snap).forEach(k => { if (m.at[k] === undefined && !blank(k)) delete snap[k]; });
  if (!localStorage.getItem(SKEY + ':asked')) {
    let old = null; try { old = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    if (old && (Object.keys(old.score || {}).length || Object.keys(old.star || {}).length || Object.values(old.ans || {}).some(a => Object.values(a.v || {}).some(Boolean)))) {
      if (confirm('這台裝置有之前的作答紀錄。如果是你做的，按「確定」併入你的個人紀錄；不是的話按「取消」。')) { old = fix({ ans: {}, score: {}, star: {}, rw: {}, ...old }); db = { ...old, ans: { ...old.ans, ...db.ans }, score: { ...old.score, ...db.score }, star: { ...old.star, ...db.star }, rw: { ...old.rw, ...db.rw } }; }
    }
    localStorage.setItem(SKEY + ':asked', '1');
  }
  diff(1); store(); keep(); // 時間記為 1：和雲端衝突時以雲端為主
  // 第一次讀取完成前先擋住作答，避免在舊資料上作答
  document.body.classList.add('loading'); show('讀取你的紀錄', 'wait');
  const open = () => { first = false; document.body.classList.remove('loading'); }; setTimeout(open, 12000);
  sync().then(() => { open(); render(1); });
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (Object.keys(m.d).length || m.logs.length) sync(true); } else sync(); });
})();
