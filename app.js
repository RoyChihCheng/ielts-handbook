'use strict';
const STUDIO = 'https://roychihcheng.github.io/ielts-practice/', KEY = 'ielts-handbook-v1';
const $app = document.getElementById('app'), { secs, tests } = window.VOCAB, guide = window.GUIDE;
const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', id = s => `${s.r}.${s.n}`, byId = Object.fromEntries(secs.map(s => [id(s), s]));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/&lt;(\/?)u&gt;/g, '<$1u>');

// ── 專屬連結 ?s=代碼：記住後從網址列拿掉，免得學生把帶代碼的網址轉給別人 ──
const CFG = window.SYNC || '', ME = (() => {
  const q = new URLSearchParams(location.search).get('s'), ok = c => /^s[0-9a-f]{23}$/.test(c || '');
  try { if (CFG && ok(q)) localStorage.setItem(KEY + ':me', q); if (q !== null) history.replaceState(null, '', location.pathname + location.hash); const c = localStorage.getItem(KEY + ':me'); return CFG && ok(c) ? c : ''; } catch { return ''; }
})();
const SKEY = ME ? `${KEY}:${ME}` : KEY;
// ── 進度：存在這台裝置的瀏覽器；用專屬連結時另由 sync.js 存到雲端 ──
let db = { ans: {}, score: {}, star: {}, rw: {} };
try { db = { ...db, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch {}
const fix = db => {
  if (!db.b2) { // 2026-12 B 題由句子配對改成選字義：清掉舊的 B 答案，其他作答與成績保留
    Object.keys(db.ans).forEach(k => { const s = secs.find(x => id(x) === k), a = db.ans[k]; if (!s || !a.v) return; const from = s.gapans.length + s.q.length; for (let n = from + 1; n <= from + 6; n++) { delete a.v[n]; if (a.over) delete a.over[n]; } a.done = false; });
    db.b2 = 1;
  }
  return db;
};
fix(db);
const store = () => { try { localStorage.setItem(SKEY, JSON.stringify(db)); } catch {} };
const save = () => { store(); if (window.onSave) window.onSave(); };
const good = k => db.score[k] && db.score[k].s / db.score[k].t >= .8;
const tag = k => { const x = db.score[k]; return x ? `<em class="${good(k) ? 'good' : ''}">${x.s} / ${x.t}</em>` : ''; };
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
if (canSpeak) speechSynthesis.getVoices(); // 有些瀏覽器第一次呼叫才開始載入語音
const say = w => { if (!canSpeak) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w.replace(/\bsth\b/g, 'something').replace(/\bsb\b/g, 'somebody')); u.lang = 'en-GB'; u.rate = .9; const v = speechSynthesis.getVoices().find(v => /en[-_]GB/.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); };
let toastT; const toast = m => { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.append(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), 2600); };
const ICON = { say: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>', star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.5-6 4.5z"/></svg>' };

// ── 對答案 ──
const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[‐‑–-]/g, ' ').replace(/[.,!?]+$/, '').replace(/iz(e|ed|es|er|ers|ing|ation|ations|able)\b/g, 'is$1').replace(/\s+/g, ' ').trim();
const accepts = key => key.split(' / ').flatMap(k => { const inner = [...k.matchAll(/\(([^)]+)\)/g)].map(m => m[1]).filter(x => /^[A-Z]{2,}$/.test(x)); return [k, k.replace(/\([^)]*\)/g, ' '), k.replace(/[()]/g, ''), ...inner]; }).map(norm);
const QT = { TF: { T: 'TRUE', F: 'FALSE', NG: 'NOT GIVEN' }, YN: { Y: 'YES', N: 'NO', NG: 'NOT GIVEN' }, PM: { A: 'A', B: 'B', C: 'C' } };
const QI = { TF: 'Do the statements agree with the information in the text? Write TRUE, FALSE or NOT GIVEN.', YN: 'Do the statements agree with the views of the writer? Write YES, NO or NOT GIVEN.', PM: 'Which paragraph contains the following information?（同一段可重複選）', MC: 'Choose the correct letter, A, B, C or D.' };
// 一節的題目攤平成一列；ans/cor 都用字串比對
function items(s) {
  const out = [], add = o => out.push({ no: out.length + 1, ...o });
  s.gapans.forEach((a, i) => add({ part: 'A', key: a, show: `${a} ${s.gaps[i]}`, swap: s.swap.includes(i + 1) ? s.swap.map(n => s.gapans[n - 1]) : null }));
  s.q.forEach(q => { const mc = q[0] === 'MC'; add({ part: 'Q', q, key: q[mc ? 6 : 2], show: mc ? q[6] : QT[q[0]][q[2]], why: q[mc ? 7 : 3] }); });
  s.bm.forEach(b => add({ part: 'B', b, key: b[2], show: `${b[2]} ${b[1]['ABCD'.indexOf(b[2])]}` }));
  s.C.forEach((c, i) => add({ part: 'C', c, opts: s.copt[i], key: c[1], show: c[1], text: 1 }));
  s.D.forEach(d => add({ part: 'D', d, key: [d[2], ...(d[3] || []).map(x => x.replace('*', ''))].join(' / '), show: d[2], also: (d[3] || []).filter(x => x[0] !== '*'), text: 1 }));
  s.E.forEach((e, i) => add({ part: 'E', e, eg: s.eex[i], show: e[2], self: 1 }));
  return out;
}
function mark(list, st) {
  const res = {}; const seen = {};
  for (const it of list) {
    const v = (st.v[it.no] || '').trim();
    if (it.self) { res[it.no] = !!st.over[it.no]; continue; }
    let ok = it.text ? accepts(it.key).includes(norm(v)) : v === it.key;
    if (it.swap && it.swap.includes(v)) { ok = !seen[v]; seen[v] = 1; }
    res[it.no] = ok && !!v;
  }
  return res;
}
const state = k => db.ans[k] || (db.ans[k] = { v: {}, over: {}, done: false });

// ── 頁面 ──
const foot = `<footer>${ME ? '你的作答、成績和單字本會存到老師的試算表，只有你和老師看得到。換裝置時，用專屬連結打開就能接著做。' : '作答和進度只存在這台裝置的瀏覽器，換裝置不會同步。'}範文是教學示範，未經官方評分。</footer>`;
const RW = [['reading', '閱讀'], ['task1', 'Task 1'], ['task2', 'Task 2']], did = (r, k) => !!(db.rw[r] && db.rw[r][k]);
const searchBox = `<input class="search" type="search" id="find" placeholder="查單字：輸入英文或中文" aria-label="查單字" autocomplete="off" autocapitalize="off" spellcheck="false"><div id="found"></div>`;
function home() {
  const nx = secs.find(s => !db.score[id(s)]), any = Object.keys(db.score).length;
  const bub = (href, t, label, c) => `<a class="bub ${c}" href="${href}" aria-label="${esc(label)}" title="${esc(label)}">${t}</a>`, st = k => db.score[k] ? (good(k) ? 'full' : 'part') : '';
  let rows = '';
  guide.forEach(g => {
    const v = secs.filter(s => s.r === g.r);
    rows += `<tr><td class="n">${g.r}</td><td class="th">${esc(g.zh)}</td><td class="bs">${v.map(s => bub(`#/v/${id(s)}`, s.n, `字彙 ${id(s)} ${s.zh}${db.score[id(s)] ? `，${db.score[id(s)].s}/${db.score[id(s)].t}` : ''}`, st(id(s)))).join('') || '<small>綜合實戰</small>'}</td><td class="bs">${RW.map(([k, t]) => bub(`#/rw/${g.r}/${k}`, t.replace('Task ', 'T'), `第 ${g.r} 回 ${t}`, did(g.r, k) ? 'full' : '')).join('')}</td></tr>`;
    if (g.r <= 12 && g.r % 3 === 0) { const n = g.r / 3; rows += `<tr class="rv"><td class="n"></td><td class="th">總複習 ${n}</td><td class="bs" colspan="2">${bub(`#/test/${n}`, '30 題', `總複習 ${n}，第 ${g.r - 2} 到 ${g.r} 回`, st('T' + n))}</td></tr>`; }
  });
  return `<h1>IELTS 一個月衝刺 <span class="nb">線上練習</span></h1><p class="lede">和紙本手冊同樣的題號。點圓圈開始，做完馬上對答案。</p>
  <div class="row">${nx ? `<a class="btn primary" href="#/v/${id(nx)}">${any ? '繼續' : '從這裡開始'}：${id(nx)} ${esc(nx.zh)}</a>` : ''}</div>${searchBox}
  <div class="sheet"><table><thead><tr><th></th><th>主題</th><th>字彙（第 1–4 節）</th><th>閱讀與寫作</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="legend"><span><i></i>還沒做</span><span><i class="part"></i>答對不到八成</span><span><i class="full"></i>完成</span></div></div>
  <div class="row"><button class="btn" data-act="copy">複製成績給老師</button>${ME ? '<button class="btn" data-act="mylink">複製我的專屬連結</button><button class="btn quiet" data-act="logout">從這台裝置登出</button>' : '<button class="btn quiet" data-act="reset">清除所有紀錄</button>'}</div>${foot}`;
}
function vocabHome() {
  let h = `<h1>核心字彙 1300</h1><p class="lede">每節先看字表，再翻字卡，最後做練習。第 2 節是同一回閱讀文章的難字，請在閱讀前學完。</p>${searchBox}`;
  for (let r = 1; r <= 12; r++) {
    h += `<section class="group"><h2>第 ${r} 回　${esc(guide[r - 1].zh)}</h2><ul>${secs.filter(s => s.r === r).map(s => `<li><a href="#/v/${id(s)}"><b>${id(s)}</b><span>${esc(s.zh)}</span>${tag(id(s))}</a></li>`).join('')}${r % 3 ? '' : `<li><a href="#/test/${r / 3}"><b>複習</b><span>總複習 ${r / 3}：第 ${r - 2} 到 ${r} 回，30 題</span>${tag('T' + r / 3)}</a></li>`}</ul></section>`;
  }
  return h + foot;
}
let hide = '';
const wordRow = (v, sid) => { const k = v[0]; return `<div class="w">${canSpeak ? `<button class="ico" data-say="${esc(k)}" aria-label="聽 ${esc(k)} 的發音">${ICON.say}</button>` : '<span></span>'}<div class="t en ${hide === 'en' ? 'blur' : ''}">${esc(k)}</div><div class="${hide === 'zh' ? 'blur' : ''}"><small>${esc(v[1])}</small> ${esc(v[2])}${sid ? `<br><small><a href="#/v/${sid}">${sid}</a></small>` : ''}</div><div class="${hide === 'en' ? 'blur' : ''}"><span class="col">${esc(v[3])}</span><br><span class="rel">${esc(v[4])}</span><br><span class="en">${esc(v[5])}</span></div><button class="ico" data-star="${esc(k)}" aria-pressed="${!!db.star[k]}" aria-label="把 ${esc(k)} 加入單字本" title="加入單字本">${ICON.star}</button></div>`; };
const tabs = (k, on) => `<div class="tabs">${[['list', '字表', ''], ['cards', '字卡', '/cards'], ['do', '練習', '/do']].map(([a, t, u]) => `<a class="${on === a ? 'on' : ''}" ${on === a ? 'aria-current="page"' : ''} href="#/v/${k}${u}">${t}</a>`).join('')}</div>`;
const head = (s, on) => `<h1>${id(s)} ${esc(s.zh)} <span class="en">${esc(s.en)}</span></h1>${tabs(id(s), on)}`;
const pager = s => { const i = secs.indexOf(s), a = secs[i - 1], b = secs[i + 1]; return `<div class="pager">${a ? `<a class="btn" href="#/v/${id(a)}">上一節：${id(a)}</a>` : '<span></span>'}${b ? `<a class="btn" href="#/v/${id(b)}">下一節：${id(b)}</a>` : ''}</div>`; };
const hideBtns = () => `<div class="row"><button class="btn" data-hide="zh" aria-pressed="${hide === 'zh'}">遮中文</button><button class="btn" data-hide="en" aria-pressed="${hide === 'en'}">遮英文</button>${hide ? '<span class="small">點遮住的地方就會顯示</span>' : ''}</div>`;
function wordList(s) {
  return head(s, 'list') + hideBtns() + `<div class="list">${s.vocab.map(v => wordRow(v)).join('')}</div>` + (s.notes.length ? `<h2>用字提醒</h2><div class="box">${s.notes.map(n => `<p>${md(n)}</p>`).join('')}</div>` : '') + `<div class="row"><a class="btn primary" href="#/v/${id(s)}/do">做這一節的練習</a></div>` + pager(s) + foot;
}
let deck = [], at = 0, flipped = false;
function cards(words, title) {
  if (!words.length) return title + '<p>沒有單字。</p>';
  if (deck.src !== title) { deck = [...words].sort(() => Math.random() - .5); deck.src = title; at = 0; flipped = false; }
  const v = deck[at];
  if (!v) return title + `<div class="box"><p>這一輪 ${deck.length} 張看完了。</p><div class="row"><button class="btn primary" data-act="again">再看一輪</button>${route[0] === 'v' ? `<a class="btn" href="#/v/${route[1]}/do">做這一節的練習</a>` : ''}</div></div>`;
  return title + `<p class="hint">第 ${at + 1} / ${deck.length} 張。看英文，先在心裡說出中文，再翻面。<span class="keys">鍵盤：← → 換張，空白鍵翻面。</span><span class="touch">左右滑動可以換張。</span></p><div class="deck"><button class="side" data-act="prev" aria-label="上一張" ${at ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button class="flash" data-act="flip"><span class="big">${esc(v[0])}</span>${flipped ? `<span class="zh"><small>${esc(v[1])}</small> <b>${esc(v[2])}</b></span><span style="color:var(--teal)">${esc(v[3])}</span><span class="en">${esc(v[5])}</span>` : '<small>點卡片翻面</small>'}</button><button class="side" data-act="next" aria-label="下一張"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>
  <div class="row">${canSpeak ? `<button class="btn" data-say="${esc(v[0])}">聽發音</button>` : ''}<button class="btn" data-act="hard">不熟，加入單字本</button><button class="btn primary" data-act="next">會了，下一張</button></div>`;
}
const opt = (no, val, label, st, name) => `<label class="${st.v[no] === val ? 'sel' : ''}"><input type="radio" name="q${no}" data-no="${no}" value="${val}" ${st.v[no] === val ? 'checked' : ''} ${st.done ? 'disabled' : ''}> ${name}${label}</label>`;
function fb(it, st, res, inline) {
  if (!st.done || it.self) return '';
  const ok = res[it.no];
  const also = it.also || []; let msg = ok ? '✓' : `✗ 答案： ${esc(it.show)}`;
  if (it.text) { // D 題：寫法不只一種，列出其他也算對的；寫了少見的寫法就提醒常用的
    if (!ok && also.length) msg += `　<span class="why">也可以寫：${esc(also.join('、'))}</span>`;
    if (ok) msg += ` ${esc(st.v[it.no].trim())}` + (accepts(it.show).includes(norm(st.v[it.no])) ? '' : `　<span class="why">也對；較常用：${esc(it.show)}</span>`);
  }
  return `<span class="fb ${inline ? 'i' : ''} ${ok ? 'ok' : 'no'}">${msg}${it.why ? `　<span class="why">${esc(it.why)}</span>` : ''}</span>`;
}
const cls = (it, st, res) => st.done ? (res[it.no] ? 'good-b' : 'bad-b') : '';
function practice(s) {
  const k = id(s), st = state(k), list = items(s), res = mark(list, st), P = p => list.filter(i => i.part === p), rng = p => { const a = P(p); return `${a[0].no}–${a[a.length - 1].no}`; }, dis = st.done ? 'disabled' : '';
  const sel = (it, opts) => `<select data-no="${it.no}" class="${cls(it, st, res)}" ${dis} aria-label="第 ${it.no} 題"><option value="">選擇</option>${opts.map(([v, t]) => `<option value="${v}" ${st.v[it.no] === v ? 'selected' : ''}>${v} ${esc(t)}</option>`).join('')}</select>`;
  const A = P('A'), bank = s.bank.map((w, i) => [L[i], w]);
  const pass = s.body.map((p, i) => `<p class="en"><b>${L[i]}</b>　${esc(p).replace(/\{(\d+)\}/g, (_, n) => { const it = A[n - 1]; return `<span class="num">${n}</span>${sel(it, bank)}${fb(it, st, res, 1)}`; })}</p>`).join('');
  const inp = it => `<input class="ans ${cls(it, st, res)}" data-no="${it.no}" value="${esc(st.v[it.no] || '')}" ${dis} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="第 ${it.no} 題答案">`;
  const auto = list.filter(i => !i.self), sc = auto.filter(i => res[i.no]).length;
  return head(s, 'do') + result(st, sc, auto.length, s, list, res) + `<div class="partA"><h2 id="pA">A　短文填空（第 ${rng('A')} 題）</h2><p class="hint">從字庫選出適合的字。每個選項只用一次，有 ${s.bank.length - s.gaps.length} 個用不到。</p><div class="bank">${bank.map(([l, w]) => `<span data-l="${l}"><b>${l}</b> ${esc(w)}</span>`).join('')}</div>
  <div class="box pass"><h3>${esc(s.title)}</h3>${pass}</div></div>
  <h2 id="pQ">閱讀題（第 ${rng('Q')} 題）</h2><p class="hint">${QI[s.q[0][0]]}</p><div class="box">${P('Q').map(it => { const mc = it.q[0] === 'MC'; return `<div class="q"><div class="stem en"><span class="num">${it.no}</span> ${esc(it.q[1])}</div><div class="opts ${mc ? 'v' : ''}">${mc ? it.q.slice(2, 6).map((o, i) => opt(it.no, L[i], ' ' + esc(o), st, `<b>${L[i]}</b>`)).join('') : Object.entries(QT[it.q[0]]).map(([v, t]) => opt(it.no, v, t, st, '')).join('')}</div>${fb(it, st, res)}</div>`; }).join('')}</div>
  <h2 id="pB">B　單字意思（第 ${rng('B')} 題）</h2><p class="hint">看整句的意思，選出粗體字的英文解釋。</p><div class="box">${P('B').map(it => `<div class="q"><div class="stem en"><span class="num">${it.no}</span> ${md(it.b[0])}</div><div class="opts v">${it.b[1].map((o, i) => opt(it.no, L[i], ' ' + esc(o), st, `<b>${L[i]}</b>`)).join('')}</div>${fb(it, st, res)}</div>`).join('')}</div>
  <h2 id="pC">C　同義替換（第 ${rng('C')} 題）</h2><p class="hint">哪個說法可以替換畫底線的部分？點選項，或自己打字。</p><div class="box">${P('C').map(it => `<div class="q"><div class="stem en"><span class="num">${it.no}</span> ${md(it.c[0])}</div><div class="opts picks">${it.opts.map(o => `<button class="pick" data-pick="${it.no}" data-v="${esc(o)}" ${dis}>${esc(o)}</button>`).join('')}</div><div class="opts">${inp(it)}</div>${fb(it, st, res)}</div>`).join('')}</div>
  <h2 id="pD">D　詞性變化（第 ${rng('D')} 題）</h2><p class="hint">填入括號內單字的正確形式。</p><div class="box">${P('D').map(it => `<div class="q"><div class="stem en"><span class="num">${it.no}</span> ${esc(it.d[0])}　<b>(${esc(it.d[1])})</b></div><div class="opts">${inp(it)}</div>${fb(it, st, res)}</div>`).join('')}</div>
  <h2 id="pE">E　翻譯（第 ${rng('E')} 題）</h2><p class="hint">先看例句怎麼用提示字，再翻譯。寫完對照參考句，意思正確並用到提示字就算對。</p><div class="box">${P('E').map(it => `<div class="q"><div class="stem"><span class="num">${it.no}</span> ${esc(it.e[0])}　<small>提示：<b>${esc(it.e[1])}</b></small></div>${it.eg.map(x => `<p class="eg"><b>例句</b><span class="en">${esc(x)}</span></p>`).join('')}<textarea data-no="${it.no}" ${dis} spellcheck="false" aria-label="第 ${it.no} 題翻譯">${esc(st.v[it.no] || '')}</textarea>${st.done ? `<span class="fb">參考句：<span class="en">${esc(it.show)}</span></span><label class="fb"><input type="checkbox" data-self="${it.no}" ${st.over[it.no] ? 'checked' : ''}> 我寫對了</label>` : ''}</div>`).join('')}</div>` + pager(s) + dock(st, list, res) + foot;
}
const PN = { A: 'A<i> 填空</i>', Q: '閱讀<i>題</i>', B: 'B<i> 字義</i>', C: 'C<i> 替換</i>', D: 'D<i> 詞性</i>', E: 'E<i> 翻譯</i>' }; // <i> 在手機上隱藏
const dock = (st, list) => `<div class="dock"><div class="parts">${list[0].part ? [...new Set(list.map(i => i.part))].map(p => `<button data-go="p${p}" data-p="${p}">${PN[p]}<small></small></button>`).join('') : '<button data-go="app"><span id="cnt"></span></button>'}</div>${st.done ? '' : '<button class="btn time" data-act="timer" id="tm">計時</button><button class="btn primary" data-act="submit">對答案</button>'}</div>`;
// 錯題對應到本節的詞條，方便一次加入單字本
function missed(s, list, res) {
  const low = x => norm(x).split(' ');
  const find = t => { const ws = low(t); return s.vocab.find(v => norm(v[0]) === norm(t)) || s.vocab.find(v => low(v[0]).some(a => a.length > 3 && ws.some(b => b.slice(0, 5) === a.slice(0, 5)))); };
  const out = new Set();
  list.forEach((it, i) => { if (res[it.no] || it.self || it.part === 'Q') return; const t = it.part === 'A' ? s.gaps[i] : it.part === 'B' ? (/\*\*(.+?)\*\*/.exec(it.b[0]) || [])[1] : it.part === 'D' ? it.d[1] : it.key.split(' / ')[0]; const v = t && find(t); if (v) out.add(v[0]); });
  return [...out];
}
// 字卡換張：-1 上一張、1 下一張、0 翻面
const onCards = () => (route[0] === 'v' && route[2] === 'cards') || (route[0] === 'words' && route[1] === 'cards');
function turn(n) {
  if (n ? at + n < 0 || at + n > deck.length : !deck[at]) return;
  if (n) { at += n; flipped = false; } else flipped = !flipped;
  render(1); const f = document.querySelector('.flash,[data-act=again]'); if (f) f.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {
  if (!onCards() || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1); }
  else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); turn(0); }
});
let touch = null;
document.addEventListener('touchstart', e => { touch = onCards() && e.touches.length === 1 && e.target.closest('.flash') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!touch) return; const x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; touch = null;
  if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) { e.preventDefault(); turn(x < 0 ? 1 : -1); }
}, { passive: false });
let missNow = [];
function result(st, sc, t, s, list, res) {
  if (!st.done) return '';
  missNow = s ? missed(s, list, res).filter(w => !db.star[w]) : [];
  const nx = s && secs[secs.indexOf(s) + 1];
  return `<div class="result"><strong>${t} 題答對 ${sc} 題</strong><p class="hint">${sc === t ? '全部答對。' : '每題下方有正確答案，往下看就能訂正。'}${s ? '翻譯題請對照參考句，自己勾選。' : ''}</p><div class="row">${sc < t ? '<button class="btn primary" data-act="redo-wrong">只重做錯題</button>' : ''}${missNow.length ? `<button class="btn" data-act="keep">把錯的 ${missNow.length} 個字加入單字本</button>` : ''}<button class="btn" data-act="redo">全部重做</button>${nx ? `<a class="btn ${sc === t ? 'primary' : ''}" href="#/v/${id(nx)}">下一節：${id(nx)}</a>` : ''}</div></div>`;
}
const testItems = t => t.map((q, i) => ({ no: i + 1, key: q[2], show: `${q[2]} ${q[1][L.indexOf(q[2])]}`, why: '', q }));
function test(n) {
  const st = state('T' + n), list = testItems(tests[n - 1]), res = mark(list, st), sc = list.filter(i => res[i.no]).length;
  return `<h1>總複習 ${n}：第 ${3 * n - 2} 到 ${3 * n} 回</h1><p class="hint">30 題，建議 15 分鐘，不看字表。</p>` + result(st, sc, list.length) + `<div class="box">${list.map(it => `<div class="q"><div class="stem en"><span class="num">${it.no}</span> ${esc(it.q[0].replace('____', '________'))}</div><div class="opts">${it.q[1].map((o, i) => opt(it.no, L[i], ' ' + esc(o), st, `<b>${L[i]}</b>`)).join('')}</div>${fb(it, st, res)}${st.done && !res[it.no] ? `<a class="fb" href="#/v/${it.q[3]}">回到 ${it.q[3]} 複習</a>` : ''}</div>`).join('')}</div>` + dock(st, list) + foot;
}
function words() {
  const all = secs.flatMap(s => s.vocab.filter(v => db.star[v[0]]).map(v => [v, id(s)]));
  const h = `<h1>我的單字本</h1>`;
  return h + (all.length ? `<div class="row"><a class="btn primary" href="#/words/cards">用字卡複習 ${all.length} 個字</a></div>` + hideBtns() + `<div class="list">${all.map(([v, k]) => wordRow(v, k)).join('')}</div>` : '<p class="lede">還沒有單字。在字表按書籤，或在字卡按「不熟」，字就會收進來。</p><a class="btn primary" href="#/vocab">去字表挑字</a>') + foot;
}
const rwDone = (r, k, t) => `<label class="btn"><input type="checkbox" data-rw="${r}|${k}" ${db.rw[r]?.[k] ? 'checked' : ''}>&nbsp;${t}</label>`;
function rwHome() {
  return `<h1>閱讀寫作 15 回</h1><p class="lede">每回一篇閱讀、一題 Task 1、一題 Task 2。先到練習室計時作答，再回來看解析。</p>` + guide.map(g => `<section class="group"><h2>第 ${g.r} 回　${esc(g.zh)}</h2><ul>${[g.reading.title, g.task1.type, g.task2.type].map((d, i) => `<li><a href="#/rw/${g.r}/${RW[i][0]}"><b>${RW[i][1]}</b><span>${esc(d)}</span>${did(g.r, RW[i][0]) ? '<em class="good">完成</em>' : ''}</a></li>`).join('')}</ul></section>`).join('') + foot;
}
const ul = a => `<ul class="dot">${a.map(x => `<li>${md(x)}</li>`).join('')}</ul>`;
const tbl = (h, rows) => `<div class="wrap"><table class="tb ${h.length === 3 ? 'stack' : ''}"><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const ref = x => { const m = /^R(\d+\.\d)$/.exec(x || ''); return m && byId[m[1]] ? `<a href="#/v/${m[1]}">${m[1]}</a>` : esc(x || ''); };
const det = (t, b) => b ? `<details><summary>${t}</summary><div>${b}</div></details>` : '';
function rw(r, k) {
  const g = guide[r - 1], t = g[k], go = `${STUDIO}${k === 'reading' ? 'reading' : 'writing'}/#${encodeURIComponent(t.id)}`;
  let h = `<h1>第 ${r} 回 <span class="nb">${esc(g.zh)}</span></h1><div class="tabs">${RW.map(([a, b]) => `<a class="${a === k ? 'on' : ''}" ${a === k ? 'aria-current="page"' : ''} href="#/rw/${r}/${a}">${b}</a>`).join('')}</div>${k === 'reading' ? `<h2 class="en" style="margin-top:0">${esc(t.title)}</h2>` : ''}<p class="hint">${esc(t.source.replace(/ · /g, '，'))}<br>${esc((k === 'reading' ? t.focus : t.type).replace(/ · /g, '、'))}</p><ol class="steps">`;
  if (k === 'reading') h += `<li><h2>1. 作答前先看</h2>${byId[r + '.2'] ? `<p>先學完 <a href="#/v/${r}.2">字彙 ${r}.2 ${esc(byId[r + '.2'].zh)}</a>。</p>` : ''}${ul(t.tips)}</li>`;
  const n0 = k === 'reading' ? 2 : 1;
  h += `<li><h2>${n0}. 到練習室計時 ${k === 'task2' ? 40 : 20} 分鐘</h2><p>練習室會開在新分頁，${k === 'reading' ? '做完可以在那裡對答案' : '寫完可以下載成 Word'}。</p><div class="row"><a class="btn primary" href="${go}" target="_blank" rel="noopener">開啟這一題</a>${rwDone(r, k, '我做完了')}</div></li><li><h2>${n0 + 1}. ${k === 'reading' ? '看解析' : '對照分析與範文'}</h2>`;
  if (k === 'reading') h += det(`答案與解析（Questions ${t.start}–${t.end}，做完再打開）`, tbl(['題', '答案', '解析'], Object.keys(t.answers).map(n => [n, `<b>${esc(t.answers[n].join(' / '))}</b>`, esc(t.explain[n])]))) + det('關鍵字詞', tbl(['英文', '中文'], t.keywords.map(x => x.map(esc))));
  else h += det('審題分析', ul(t.analysis)) + det('段落大綱', t.outline.length ? tbl(['段落', '重點'], t.outline.map(x => x.map(esc))) : '') + det(`範文（${t.words} 字，寫完再打開）`, `<div class="model en">${t.model.map(p => `<p>${esc(p)}</p>`).join('')}</div>`) + det('逐段解析', tbl(['段落', '寫作重點'], t.notes.map(x => x.map(esc)))) + det('好用句型', t.language.length ? tbl(['英文', '中文'], t.language.map(x => x.map(esc))) : '') + det('範文高分詞彙', t.vocab.length ? tbl(['英文', '中文', '字彙手冊'], t.vocab.map(x => [esc(x[0]), esc(x[1]), ref(x[2])])) : '') + det('提升分數', t.upgrade.length ? ul(t.upgrade.map(u => Array.isArray(u) ? u.join('　') : u)) : '');
  return h + `</li></ol><div class="pager">${r > 1 ? `<a class="btn" href="#/rw/${r - 1}">上一回</a>` : '<span></span>'}${r < 15 ? `<a class="btn" href="#/rw/${r + 1}">下一回</a>` : ''}</div>` + foot;
}

// ── 路由與事件 ──
let route = [], left = 0, tick, lastAct = 0;
const spend = st => { const n = Date.now(); if (lastAct) st.sec = Math.round((st.sec || 0) + Math.min(n - lastAct, 3e5) / 1000); lastAct = n; }; // 約略用時：停手超過 5 分鐘不計
function render(keep) {
  const y = scrollY; route = location.hash.replace(/^#\/?/, '').split('/');
  const [a, b, c] = route; let h;
  if (a === 'vocab') h = vocabHome();
  else if (a === 'v' && byId[b]) h = c === 'do' ? practice(byId[b]) : c === 'cards' ? cards(byId[b].vocab, head(byId[b], 'cards')) : wordList(byId[b]);
  else if (a === 'test' && tests[b - 1]) h = test(+b);
  else if (a === 'words') h = b === 'cards' ? cards(secs.flatMap(s => s.vocab).filter(v => db.star[v[0]] || deck.includes(v)), '<h1>單字本字卡</h1><p><a href="#/words">回單字本</a></p>') : words();
  else if (a === 'rw' && guide[b - 1]) h = rw(+b, ['task1', 'task2'].includes(c) ? c : 'reading');
  else if (a === 'rw') h = rwHome();
  else h = home();
  $app.innerHTML = h; count(); if (!keep) lastAct = Date.now();
  document.title = (document.querySelector('h1') ? document.querySelector('h1').textContent.trim() + '｜' : '') + 'IELTS 衝刺手冊';
  document.querySelectorAll('.bar nav a').forEach(x => x.classList.toggle('on', x.hash === '#/' + ({ v: 'vocab', test: 'vocab' }[a] || a)));
  if (keep) scrollTo(0, y); else { scrollTo(0, 0); $app.focus({ preventScroll: true }); }
}
const cur = () => route[0] === 'test' ? { k: 'T' + route[1], list: testItems(tests[route[1] - 1]) } : route[0] === 'v' && route[2] === 'do' ? { k: route[1], list: items(byId[route[1]]) } : null;
function count() {
  const c = cur(); if (!c) return; const st = state(c.k), res = st.done ? mark(c.list, st) : null, has = i => (st.v[i.no] || '').trim(), e = document.getElementById('cnt');
  const txt = l => st.done ? `${l.filter(i => res[i.no]).length}/${l.length}` : `${l.filter(has).length}/${l.length}`;
  if (e) e.textContent = (st.done ? '答對 ' : '已作答 ') + txt(c.list);
  document.querySelectorAll('.dock [data-p]').forEach(b => { b.querySelector('small').textContent = txt(c.list.filter(i => i.part === b.dataset.p)); });
  document.querySelectorAll('.pick').forEach(b => { const on = norm(st.v[b.dataset.pick] || '') === norm(b.dataset.v); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  const used = c.list.filter(i => i.part === 'A').map(has); document.querySelectorAll('.bank [data-l]').forEach(x => x.classList.toggle('used', used.includes(x.dataset.l)));
}
function stopTimer() { clearInterval(tick); tick = 0; }
function rescore(c) { const st = state(c.k), res = mark(c.list, st), auto = c.list.filter(i => !i.self); db.score[c.k] = { s: auto.filter(i => res[i.no]).length, t: auto.length }; save(); }
const onInput = e => { const n = e.target.dataset.no, c = cur(); if (!n || !c) return; spend(state(c.k)); state(c.k).v[n] = e.target.value; if (e.target.type === 'radio') document.querySelectorAll(`[name=q${n}]`).forEach(x => x.parentNode.classList.toggle('sel', x.checked)); save(); count(); };
const find = q => {
  const box = document.getElementById('found'), k = q.trim().toLowerCase(); if (!k) { box.innerHTML = ''; return; }
  const hit = []; secs.forEach(s => s.vocab.forEach(v => { if (v[0].toLowerCase().includes(k) || v[2].includes(q.trim())) hit.push([v, id(s)]); }));
  hit.sort((a, b) => b[0][0].toLowerCase().startsWith(k) - a[0][0].toLowerCase().startsWith(k));
  box.innerHTML = hit.length ? `<p class="hint" style="margin-top:10px">找到 ${hit.length} 個${hit.length > 20 ? '，列出前 20 個' : ''}</p><div class="list">${hit.slice(0, 20).map(([v, s]) => wordRow(v, s)).join('')}</div>` : '<p class="hint" style="margin-top:10px">手冊裡沒有這個字，換個拼法試試。</p>';
};
$app.addEventListener('input', e => e.target.id === 'find' ? find(e.target.value) : onInput(e));
$app.addEventListener('keydown', e => { // 填空題按 Enter 跳到下一格
  if (e.key !== 'Enter' || e.isComposing || !e.target.classList.contains('ans')) return;
  e.preventDefault(); const a = [...document.querySelectorAll('.ans,textarea')], n = a[a.indexOf(e.target) + 1]; if (n) n.focus();
});
$app.addEventListener('change', e => {
  const t = e.target, c = cur(); if (t.tagName === 'SELECT') onInput(e);
  if (t.dataset.self) { state(c.k).over[t.dataset.self] = t.checked; save(); }
  if (t.dataset.rw) { const [r, k] = t.dataset.rw.split('|'); (db.rw[r] || (db.rw[r] = {}))[k] = t.checked; save(); }
});
$app.addEventListener('click', e => {
  const b = e.target.closest('button,.blur'); if (!b) return;
  if (b.classList.contains('blur')) { b.classList.remove('blur'); return; }
  const d = b.dataset, c = cur();
  if (d.say) return say(d.say);
  if (d.star) { if (db.star[d.star]) delete db.star[d.star]; else db.star[d.star] = 1; b.setAttribute('aria-pressed', !!db.star[d.star]); toast(db.star[d.star] ? '已加入單字本' : '已從單字本移除'); return save(); }
  if (d.pick) { const e = $app.querySelector(`.ans[data-no="${d.pick}"]`); e.value = d.v; state(c.k).v[d.pick] = d.v; save(); count(); return; }
  if (d.go) { document.getElementById(d.go).scrollIntoView(); return; }
  if (d.hide) { hide = hide === d.hide ? '' : d.hide; return render(1); }
  switch (d.act) {
    case 'flip': return turn(0);
    case 'prev': return turn(-1);
    case 'hard': db.star[deck[at][0]] = 1; save(); toast('已加入單字本'); // falls through
    case 'next': return turn(1);
    case 'keep': missNow.forEach(w => { db.star[w] = 1; }); save(); toast(`已加入 ${missNow.length} 個字`); return render(1);
    case 'again': deck = []; return render(1);
    case 'submit': {
      const st = state(c.k), miss = c.list.filter(i => !(st.v[i.no] || '').trim()).length;
      if (miss && !confirm(`還有 ${miss} 題沒有作答，要直接對答案嗎？`)) return;
      stopTimer(); spend(st); st.done = true; rescore(c); if (window.onSubmit) window.onSubmit(c, st, mark(c.list, st)); return render();
    }
    case 'redo-wrong': { const st = state(c.k), res = mark(c.list, st); c.list.forEach(i => { if (!i.self && !res[i.no]) delete st.v[i.no]; }); st.done = false; st.sec = 0; save(); return render(); }
    case 'redo': db.ans[c.k] = { v: {}, over: {}, done: false }; save(); return render();
    case 'timer': {
      if (tick) { stopTimer(); b.textContent = '繼續'; return; }
      if (!left || b.textContent === '計時') left = (route[0] === 'test' ? 15 : 25) * 60;
      const show = () => { const m = document.getElementById('tm'); if (!m) return stopTimer(); m.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '時間到'; if (left-- <= 0) stopTimer(); };
      show(); tick = setInterval(show, 1000); return;
    }
    case 'copy': {
      const t = [`IELTS 衝刺手冊成績 ${new Date().toLocaleDateString('zh-TW')}`, ...secs.map(id).concat([1, 2, 3, 4].map(n => 'T' + n)).filter(k => db.score[k]).map(k => `${k.replace('T', '總複習 ')}：${db.score[k].s}/${db.score[k].t}`), ...guide.filter(g => Object.values(db.rw[g.r] || {}).some(Boolean)).map(g => `讀寫第 ${g.r} 回：${RW.filter(([k]) => db.rw[g.r][k]).map(x => x[1]).join('、')}`)].join('\n');
      const byHand = () => prompt('請手動複製：', t);
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('已複製，可以貼給老師'), byHand); else byHand();
      return;
    }
    case 'mylink': { const u = window.myLink(), byHand = () => prompt('請手動複製：', u); if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => toast('已複製。這條連結只給你自己用'), byHand); else byHand(); return; }
    case 'logout': return window.logout();
    case 'reset': if (confirm('要清除這台裝置上的所有作答、成績和單字本嗎？無法復原。')) { db = { ans: {}, score: {}, star: {}, rw: {}, b2: 1 }; save(); render(); }
  }
});
addEventListener('hashchange', () => { document.querySelectorAll('.toast').forEach(x => x.remove()); stopTimer(); left = 0; hide = ''; deck = []; render(); });
render();
