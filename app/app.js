// رتّلها • بَيان — منطق التطبيق
import { makeStore } from '../core/store.js';
import * as A from '../core/audio.js';
import { openSheet, closeSheet } from '../core/sheet.js';
import { MAKHARIJ, CONFUSABLE, ALL_LETTERS, sifatOf, makhrajOf } from './letters.js';

const APP_VERSION = '1.0.0';
const store = makeStore('rb_');
const $ = id => document.getElementById(id);
const view = $('view');
const S = Object.assign({ size: 34, theme: 'auto', phon: 'always', reciter: 6, slow: 0.6 }, store.get('settings', {}));
let INDEX = null;
const surahCache = new Map();
let book = store.get('book', []);           // [{k:'2:5:3', t:'...'}]
const recs = {};                            // تسجيلات هذه الجلسة فقط
let recorder = null;

const RECITERS = [[6, 'محمود خليل الحصري'], [7, 'مشاري العفاسي']];
const FAMILY = [
  { name: 'رتّلها • المَثاني', d: 'تعلّم الفاتحة آية آية', url: 'https://alkuime.github.io/rattilha-mathani/' },
  { name: 'رتّلها • مِيزان', d: 'أحكام التجويد حكماً حكماً', url: 'https://alkuime.github.io/rattilha-mizan/' }
];
// حروف يكثر فيها الخطأ، تظهر لها ملاحظة في بطاقة الكلمة
const HARD = { 'ض': 'الضاد: من حافة اللسان مع الأضراس، لا تُنطق دالاً ولا ظاءً.', 'ظ': 'الظاء: بطرف اللسان مع أطراف الثنايا العليا، لا تُنطق زاياً.', 'ذ': 'الذال: بطرف اللسان مع أطراف الثنايا العليا، لا تُنطق زاياً ولا دالاً.', 'ث': 'الثاء: بطرف اللسان مع أطراف الثنايا، لا تُنطق سيناً ولا تاءً.', 'ح': 'الحاء: من وسط الحلق، لا تُنطق هاءً.', 'ع': 'العين: من وسط الحلق، لا تُنطق همزة.', 'ق': 'القاف: من أقصى اللسان، لا تُنطق كافاً ولا همزة.', 'ص': 'الصاد: مفخّمة، لا تُنطق سيناً.', 'ط': 'الطاء: مفخّمة، لا تُنطق تاءً.', 'غ': 'الغين: من أدنى الحلق، لا تُنطق قافاً.', 'خ': 'الخاء: من أدنى الحلق، لا تُنطق كافاً.' };

/* ---------- أدوات ---------- */
function applySettings() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.style.setProperty('--q-size', S.size + 'px');
  document.body.classList.toggle('phon-tap', S.phon === 'tap');
  store.set('settings', S);
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2400); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const plain = t => t.replace(/[ً-ٰٟۖ-ۭ]/g, '');
async function safe(p) { try { return await p; } catch (e) { toast('تعذّر تشغيل الصوت. تحقّق من الاتصال بالإنترنت أول مرة.'); return false; } }
async function surah(s) {
  if (!surahCache.has(s)) surahCache.set(s, fetch(`data/s/${String(s).padStart(3, '0')}.json`).then(r => r.json()));
  return surahCache.get(s);
}
function mark(ayah, w) { document.querySelectorAll('.w').forEach(b => b.classList.toggle('on', +b.dataset.a === ayah && +b.dataset.w === w)); }

/* ---------- التنقّل ---------- */
function go(r) { A.stop(); location.hash = r; }
function render() {
  A.stop(); closeSheet(true);
  const [name, arg] = (location.hash.replace('#', '') || 'read/' + store.get('last', 1)).split('/');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.r === name));
  $('backBtn').hidden = true;
  if (name === 'letters') { $('topTitle').textContent = 'الحروف'; renderLetters(); }
  else if (name === 'book') { $('topTitle').textContent = 'كراستي'; renderBook(); }
  else renderRead(Math.min(114, Math.max(1, +arg || 1)));
  scrollTo(0, 0);
}
addEventListener('hashchange', render);
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.r === 'read' ? 'read/' + store.get('last', 1) : b.dataset.r));
$('setBtn').onclick = openSettings;
$('topTitle').onclick = () => { if (location.hash.startsWith('#read') || !location.hash) openIndex(); };

/* ---------- اقرأ ---------- */
async function renderRead(s) {
  store.set('last', s);
  const d = await surah(s);
  $('topTitle').textContent = `سورة ${d.n}`;
  const html = d.a.map((ay, ai) => {
    const n = ai + 1;
    const words = ay.map((w, wi) => `<button class="w" data-a="${n}" data-w="${wi + 1}">${esc(w[0])}</button>`).join('');
    const phon = ay.map(w => `<span>${esc(w[1])}</span>`).join('');
    return `<div class="card ay" id="a${n}"><div class="words">${words}<button class="anum" data-a="${n}" aria-label="تشغيل الآية ${n}">﴿${arNum(n)}﴾</button></div><div class="phon">${phon}</div></div>`;
  }).join('');
  view.innerHTML = `<div class="stack">
    ${d.reviewed ? '' : '<p class="draft">سطر النطق مسودة آلية تُراجَع على المنير تدريجياً</p>'}
    ${html}
    <div class="navrow">${s > 1 ? `<button class="btn ghost" id="pv">→ ${esc(INDEX[s - 2].n)}</button>` : ''}${s < 114 ? `<button class="btn ghost" id="nx">${esc(INDEX[s].n)} ←</button>` : ''}</div>
  </div>`;
  view.querySelectorAll('.w').forEach(b => b.onclick = () => openWord(s, +b.dataset.a, +b.dataset.w));
  view.querySelectorAll('.anum').forEach(b => b.onclick = () => openAyah(s, +b.dataset.a));
  if (S.phon === 'tap') view.querySelectorAll('.ay').forEach(c => c.addEventListener('click', e => { if (!e.target.closest('button')) c.classList.toggle('open'); }));
  if ($('pv')) $('pv').onclick = () => go('read/' + (s - 1));
  if ($('nx')) $('nx').onclick = () => go('read/' + (s + 1));
}

function openIndex() {
  const sh = openSheet(`<h2>الفهرس</h2><input class="search" id="q" placeholder="ابحث باسم السورة أو رقمها" inputmode="search"><div class="idx" id="ix"></div>`);
  const draw = q => { $('ix').innerHTML = INDEX.filter(x => !q || plain(x.n).includes(plain(q)) || String(x.s) === q.trim()).map(x => `<button data-s="${x.s}"><b>${arNum(x.s)}</b><span style="flex:1">${esc(x.n)}</span><span class="muted">${arNum(x.ayat)} آية</span></button>`).join(''); sh.querySelectorAll('#ix button').forEach(b => b.onclick = () => go('read/' + b.dataset.s)); };
  draw(''); $('q').oninput = e => draw(e.target.value);
}

/* ---------- الآية: تشغيل وتكرار وتسجيل ---------- */
function openAyah(s, n) {
  const k = `${s}:${n}`;
  openSheet(`<h2>الآية ${arNum(n)}</h2>
    <div class="row"><button class="btn" id="p1">▶ استمع</button><button class="btn ghost" id="p3">كرّر ٣×</button><button class="btn ghost" id="p5">كرّر ٥×</button></div>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="pw">كلمة كلمة</button><button class="btn ghost" id="ps">ببطء</button></div>
    <h3 style="margin:16px 0 8px">ردّد وقارن</h3>
    <div class="row"><button class="btn ghost" id="rr">⏺ سجّل صوتي</button><button class="btn ghost" id="rc" ${recs[k] ? '' : 'disabled'}>⇆ قارن</button></div>`, { onClose: () => { A.stop(); mark(0, 0); } });
  const play = (o = {}) => safe(A.playAyah(S.reciter, k, { onWord: w => mark(n, w), ...o }));
  $('p1').onclick = () => play();
  const rep = async c => { for (let i = 0; i < c; i++) { if (!(await play())) return; await new Promise(r => setTimeout(r, 700)); } };
  $('p3').onclick = () => rep(3); $('p5').onclick = () => rep(5);
  $('ps').onclick = () => play({ rate: S.slow + 0.15 });
  $('pw').onclick = async () => { const d = await surah(s); for (let i = 1; i <= d.a[n - 1].length; i++) { if (!(await safe(A.playWord(S.reciter, k, i, 0.85, w => mark(n, w))))) return; await new Promise(r => setTimeout(r, 1100)); } };
  recordButtons(k, 'rr', 'rc', () => play());
}

function recordButtons(id, recBtn, cmpBtn, playRef) {
  $(recBtn).onclick = async () => {
    const b = $(recBtn);
    if (recorder) { recs[id] = await recorder.stop(); recorder = null; b.classList.remove('recording'); b.textContent = '⏺ سجّل من جديد'; $(cmpBtn).disabled = false; toast('اضغط «قارن»: القارئ أولاً ثم صوتك'); return; }
    try { A.stop(); recorder = await A.startRecording(); b.classList.add('recording'); b.textContent = '■ أوقف'; } catch (e) { toast('اسمح للتطبيق باستخدام الميكروفون'); }
  };
  $(cmpBtn).onclick = async () => { if (recs[id] && await playRef()) await A.playBlob(recs[id]); };
}

/* ---------- بطاقة الكلمة ---------- */
async function openWord(s, n, i) {
  const d = await surah(s); const [t, syl] = d.a[n - 1][i - 1]; const k = `${s}:${n}`, loc = `${s}:${n}:${i}`;
  const hard = [...new Set(plain(t))].filter(c => HARD[c]);
  const inBook = book.some(b => b.k === loc);
  openSheet(`<div class="bigword">${esc(t)}</div>
    <div class="syl">${syl.split(/\s*-\s*/).map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${d.reviewed ? '' : '<p class="draft">النطق المقطّعي مسودة، ويُكتب بحسب الوصل بما قبله وبعده</p>'}
    <div class="row"><button class="btn" id="wn">▶ استمع</button><button class="btn ghost" id="ws">ببطء</button></div>
    ${hard.map(c => `<div class="kv"><b>انتبه للحرف</b>${esc(HARD[c])} <a href="#letters" data-l="${c}" class="ltr">مخرجه ←</a></div>`).join('')}
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="wr">⏺ ردّد</button><button class="btn ghost" id="wc" ${recs[loc] ? '' : 'disabled'}>⇆ قارن</button></div>
    <div class="row" style="margin-top:10px"><button class="btn ${inBook ? 'ghost' : 'gold'}" id="wb">${inBook ? '✓ في كراستي' : '⭐ كلمة صعبة'}</button></div>`,
    { onClose: () => { A.stop(); mark(0, 0); } });
  const once = (r = 1) => safe(A.playWord(S.reciter, k, i, r, w => mark(n, w)));
  $('wn').onclick = () => once(); $('ws').onclick = () => once(S.slow);
  recordButtons(loc, 'wr', 'wc', () => once());
  $('wb').onclick = () => {
    if (book.some(b => b.k === loc)) book = book.filter(b => b.k !== loc); else book.unshift({ k: loc, t, s: d.n });
    store.set('book', book); const on = book.some(b => b.k === loc);
    $('wb').className = 'btn ' + (on ? 'ghost' : 'gold'); $('wb').textContent = on ? '✓ في كراستي' : '⭐ كلمة صعبة';
  };
  document.querySelectorAll('.ltr').forEach(a => a.onclick = e => { e.preventDefault(); closeSheet(); setTimeout(() => { go('letters'); setTimeout(() => openLetter(a.dataset.l), 150); }, 220); });
  once();
}

/* ---------- الحروف ---------- */
let amma = null;   // كلمات جزء عمّ لاختيار الأمثلة والتدريب
async function loadAmma() {
  if (amma) return amma; amma = [];
  for (let s = 78; s <= 114; s++) { const d = await surah(s); d.a.forEach((ay, ai) => ay.forEach((w, wi) => amma.push({ s, a: ai + 1, w: wi + 1, t: w[0] }))); }
  return amma;
}
function renderLetters() {
  view.innerHTML = `<div class="stack">
    <p class="muted" style="margin:0">اضغط أي حرف لترى مخرجه وصفاته وتسمع مثالاً له.</p>
    <div class="grid28">${ALL_LETTERS.map(L => `<button data-l="${L}">${L}</button>`).join('')}</div>
    <div class="card sec"><h3>ميّز بالسمع</h3><p class="muted" style="margin:0 0 10px">تسمع كلمة، وتختار الحرف الذي سمعته. ستّ كلمات لكل تدريب.</p>
      <div class="chips" id="pairs">${CONFUSABLE.map((p, i) => `<button class="btn ghost" style="min-height:44px;padding:8px 14px" data-i="${i}">${p.join(' / ')}</button>`).join('')}</div></div>
  </div>`;
  view.querySelectorAll('.grid28 button').forEach(b => b.onclick = () => openLetter(b.dataset.l));
  view.querySelectorAll('#pairs button').forEach(b => b.onclick = () => pairDrill(CONFUSABLE[+b.dataset.i]));
}
async function openLetter(L) {
  const mk = makhrajOf(L), sf = sifatOf(L);
  const sh = openSheet(`<div class="big-letter">${L}</div>
    <div class="kv"><b>المخرج</b>${mk.map(m => esc(m.n)).join('، ') || '—'}</div>
    <div class="kv"><b>الصفات</b><div class="chips">${sf.map(x => `<span>${esc(x)}</span>`).join('')}</div></div>
    ${HARD[L] ? `<div class="kv"><b>انتبه</b>${esc(HARD[L])}</div>` : ''}
    <div class="kv" id="ex"><b>مثال من جزء عمّ</b>…</div>
    <p class="ref">المرجع: المنير في أحكام التجويد</p>`, { onClose: () => A.stop() });
  const words = await loadAmma();
  const re = new RegExp(L === 'ا' ? 'َا' : `${L}ْ`); const ex = words.find(w => re.test(w.t) && plain(w.t).length <= 6) || words.find(w => w.t.includes(L));
  if (!sh.isConnected || !$('ex')) return;
  $('ex').innerHTML = ex ? `<b>مثال من جزء عمّ</b><div class="row" style="align-items:center"><span class="bigword" style="font-size:44px;flex:1">${esc(ex.t)}</span><button class="btn" id="exp">▶</button></div>` : '<b>مثال</b>—';
  if (ex) $('exp').onclick = () => safe(A.playWord(S.reciter, `${ex.s}:${ex.a}`, ex.w));
}
async function pairDrill(pair) {
  const words = await loadAmma();
  const pools = pair.map(L => words.filter(w => { const p = plain(w.t).replace(/[أإآٱ]/g, 'ء'); return p.length >= 3 && p.length <= 7 && p.includes(L) && pair.filter(x => p.includes(x)).length === 1; }));
  const qs = []; for (let i = 0; i < 6; i++) { const li = i % pair.length, pool = pools[li]; if (pool.length) qs.push({ li, w: pool[Math.floor(Math.random() * pool.length)] }); }
  qs.sort(() => Math.random() - .5);
  let i = 0, right = 0;
  const sh = openSheet(`<h2>ميّز: ${pair.join(' / ')}</h2><div id="dr"></div>`, { onClose: () => A.stop() });
  const step = () => {
    if (!sh.isConnected) return;
    if (i >= qs.length) { $('dr').innerHTML = `<div class="celebrate"><div class="big">${right >= 5 ? '🌟' : '👂'}</div><h2>${arNum(right)} من ${arNum(qs.length)}</h2><button class="btn" id="again">تدريب جديد</button></div>`; $('again').onclick = () => pairDrill(pair); return; }
    const q = qs[i];
    $('dr').innerHTML = `<p class="muted">${arNum(i + 1)} من ${arNum(qs.length)} · استمع ثم اختر الحرف الذي سمعته</p>
      <div class="row" style="margin-bottom:12px"><button class="btn" id="hear">🔊 استمع</button></div>
      <div class="drill-opts">${pair.map((L, li) => `<button class="btn ghost" data-li="${li}">${L}</button>`).join('')}</div><div id="rv" style="text-align:center;margin-top:10px"></div>`;
    const hear = () => safe(A.playWord(S.reciter, `${q.w.s}:${q.w.a}`, q.w.w)); $('hear').onclick = hear; hear();
    $('dr').querySelectorAll('.drill-opts button').forEach(b => b.onclick = () => {
      const ok = +b.dataset.li === q.li; if (ok) right++;
      b.classList.add(ok ? 'right' : 'wrong'); $('dr').querySelector(`[data-li="${q.li}"]`).classList.add('right');
      $('rv').innerHTML = `<span class="bigword" style="font-size:44px">${esc(q.w.t)}</span>`;
      $('dr').querySelectorAll('.drill-opts button').forEach(x => x.disabled = true);
      setTimeout(() => { i++; step(); }, 1600);
    });
  };
  step();
}

/* ---------- كراستي ---------- */
function renderBook() {
  if (!book.length) { view.innerHTML = `<div class="card sec" style="text-align:center"><div style="font-size:44px">⭐</div><h3>كراستك فارغة</h3><p class="muted">عند قراءتك اضغط أي كلمة تتعثّر فيها، ثم «كلمة صعبة»، فتجدها هنا لتتدرّب عليها.</p></div>`; return; }
  view.innerHTML = `<div class="stack"><button class="btn" id="train">تدرّب عليها الآن (${arNum(book.length)})</button>
    ${book.map(b => { const [s, a] = b.k.split(':'); return `<button class="card list-item" data-k="${b.k}"><span class="q">${esc(b.t)}</span><span class="muted">${esc(b.s)} ${arNum(a)}</span></button>`; }).join('')}</div>`;
  view.querySelectorAll('.list-item').forEach(x => x.onclick = () => { const [s, a, w] = x.dataset.k.split(':').map(Number); openWord(s, a, w); });
  $('train').onclick = async () => {
    for (const b of book) { const [s, a, w] = b.k.split(':').map(Number); toast(b.t); if (!(await safe(A.playWord(S.reciter, `${s}:${a}`, w)))) return; await new Promise(r => setTimeout(r, 1800)); }
  };
}

/* ---------- الإعدادات ---------- */
function openSettings() {
  const seg = (name, opts) => `<div class="seg" data-k="${name}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(S[name]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const sh = openSheet(`<h2>الإعدادات</h2>
    <div class="set"><span>القارئ</span>${seg('reciter', RECITERS)}</div>
    <div class="set"><span>السرعة البطيئة</span>${seg('slow', [[0.5, '٠٫٥'], [0.6, '٠٫٦'], [0.75, '٠٫٧٥']])}</div>
    <div class="set"><span>سطر النطق</span>${seg('phon', [['always', 'دائماً'], ['tap', 'عند الضغط']])}</div>
    <div class="set"><span>حجم الخط</span>${seg('size', [[28, 'صغير'], [34, 'متوسط'], [44, 'كبير']])}</div>
    <div class="set"><span>المظهر</span>${seg('theme', [['auto', 'تلقائي'], ['light', 'فاتح'], ['paper', 'ورقي'], ['dark', 'داكن']])}</div>
    <div class="set"><span>نسخة احتياطية</span><div class="row"><button class="btn ghost" id="ex" style="min-height:40px;padding:8px 12px">حفظ</button><button class="btn ghost" id="im" style="min-height:40px;padding:8px 12px">استعادة</button></div></div>
    <h3 style="margin:18px 0 4px">تطبيقات رتّلها الأخرى</h3>
    <div class="family">${FAMILY.map(f => `<a href="${f.url}" target="_blank" rel="noopener"><div><b>${f.name}</b><div class="muted" style="font-size:14px">${f.d}</div></div></a>`).join('')}</div>
    <p class="ref" style="margin-top:14px">المرجع في النطق: المنير في أحكام التجويد. الصوت من quran.com. الإصدار ${APP_VERSION}</p>`);
  sh.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = g.dataset.k; let v = b.dataset.v; v = isNaN(+v) ? v : +v;
    S[k] = v; applySettings(); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (k === 'phon') render();
  }));
  $('ex').onclick = () => { const blob = new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bayan-backup.json'; a.click(); };
  $('im').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { if (store.importAll(JSON.parse(await i.files[0].text()))) { toast('تمت الاستعادة'); setTimeout(() => location.reload(), 600); } else toast('هذا الملف ليس نسخة من بيان'); } catch (e) { toast('تعذّرت قراءة الملف'); } }; i.click(); };
}

/* ---------- التشغيل ---------- */
applySettings();
fetch('data/index.json').then(r => r.json()).then(d => { INDEX = d.surahs; render(); })
  .catch(() => { view.innerHTML = '<p class="muted" style="text-align:center">تعذّر فتح البيانات. أعد فتح التطبيق.</p>'; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
