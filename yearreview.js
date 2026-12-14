// 共同帳本 — 年度回顧：精靈和小狐狸一起看完這一年（像限時動態一樣一頁一頁）
// 依賴 app.js 的全域：apiCall、getVersions、loadYearExpenses、categorize、CAT_EMOJI、JOINT_OWNER、esc、fmt、currentSheet、annualLastData
// 依賴 office.js：officeCharSvg

function syrDefaultYear() {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}
function syrChar(id, cls = '') {
  if (typeof officeCharSvg !== 'function') return '';
  return `<svg class="syr-char ${cls}" viewBox="0 0 80 90" aria-hidden="true"><ellipse cx="40" cy="86" rx="20" ry="4" fill="rgba(90,70,50,0.18)"/>${officeCharSvg(id)}</svg>`;
}
const syrNum = (v, pre = '', suf = '') => `<b class="syr-num" data-to="${Math.round(v)}" data-pre="${esc(pre)}" data-suf="${esc(suf)}">${pre}0${suf}</b>`;
const syrMoney = v => syrNum(Math.abs(v), (v < 0 ? '−' : '') + '$');

function syrStats(year, cur, prev, summary) {
  const now = new Date();
  const partial = year === now.getFullYear();
  const exps = [];
  cur.forEach(({ month, exp }) => exp.forEach(r => exps.push({ ...r, month, cat: categorize(r.item) })));
  const total = exps.reduce((s, r) => s + r.expense, 0);
  const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, exp: 0, n: 0 }));
  exps.forEach(r => { months[r.month - 1].exp += r.expense; months[r.month - 1].n++; });
  const active = months.filter(m => m.n > 0);
  // 還沒過完的月份不比「最省」
  const done = m => !partial || m.m < now.getMonth() + 1;
  const spendMax = active.slice().sort((a, b) => b.exp - a.exp)[0] || null;
  const spendMin = active.filter(done).sort((a, b) => a.exp - b.exp)[0] || null;
  const sumBy = (key) => { const o = {}; exps.forEach(r => { const k = key(r); o[k] = (o[k] || 0) + r.expense; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const cats = sumBy(r => r.cat);
  const owners = {}; exps.forEach(r => { owners[r.owner] = owners[r.owner] || { sum: 0, n: 0, drinks: 0 }; owners[r.owner].sum += r.expense; owners[r.owner].n++; if (r.cat === '飲料') owners[r.owner].drinks++; });
  // 房租、水電這類固定開銷不算「年度之最」和「最愛」，比較有趣
  const FIXED = new Set(['房租', '房貸', '電費', '水費', '瓦斯費', '網路與第四台', '社區管理費', '水電雜支', '固定轉帳']);
  const fun = exps.filter(r => !FIXED.has(r.cat));
  const biggest = fun.slice().sort((a, b) => b.expense - a.expense)[0] || null;
  const funCat = cats.find(([c]) => !FIXED.has(c)) || null;
  const items = new Map();
  exps.forEach(r => { const k = (r.item || '').trim(); if (!k || /房貸|房租|每月的愛|管理費/.test(k)) return; const v = items.get(k) || { n: 0, sum: 0 }; v.n++; v.sum += r.expense; items.set(k, v); });
  const favItem = [...items.entries()].filter(([k]) => !FIXED.has(categorize(k))).sort((a, b) => b[1].n - a[1].n || b[1].sum - a[1].sum)[0] || null;
  const countCat = c => exps.filter(r => r.cat === c).length;
  const sumCat = c => exps.filter(r => r.cat === c).reduce((s, r) => s + r.expense, 0);
  // 去年同期
  const lastM = active.length ? Math.max(...active.map(m => m.m)) : 12;
  const curSame = exps.filter(r => r.month <= lastM).reduce((s, r) => s + r.expense, 0);
  const prevSame = prev.reduce((s, c) => s + (c.month <= lastM ? c.exp.reduce((a, r) => a + r.expense, 0) : 0), 0);
  // 帳戶：年度收入（存進共同帳戶的錢）和最後一個月的期末餘額
  let income = 0, endBal = null, startBal = null;
  if (summary && Array.isArray(summary.summary)) {
    const ms = summary.summary.filter(v => v.hasData).sort((a, b) => a.month - b.month);
    income = ms.reduce((s, v) => s + (Number(v.income) || 0), 0);
    if (ms.length) { startBal = Number(ms[0].startingBalance) || 0; endBal = Number(ms[ms.length - 1].endingBalance) || 0; }
  }
  return {
    year, partial, lastM, count: exps.length, total, months, active, spendMax, spendMin, cats, funCat, owners, biggest, favItem,
    drinks: countCat('飲料'), drinkSum: sumCat('飲料'), market: countCat('超市採購'), trips: countCat('住宿旅遊'), tripSum: sumCat('住宿旅遊'),
    shows: countCat('表演展覽') + countCat('景點'), eatSum: sumCat('餐飲'),
    yoy: prevSame > 0 ? (curSame - prevSame) / prevSame : null, prevSame, curSame, income, startBal, endBal,
  };
}

function syrSlides(s) {
  const Y = s.year, until = s.partial ? `（到 ${s.lastM} 月為止）` : '';
  const elf = s.owners['精靈'] || { sum: 0, n: 0, drinks: 0 }, fox = s.owners['小狐狸'] || { sum: 0, n: 0, drinks: 0 }, joint = s.owners[JOINT_OWNER] || { sum: 0, n: 0 };
  const slides = [];
  slides.push({ bg: 'a', html: `<div class="syr-kicker">💞 精靈 & 小狐狸</div><h2 class="syr-big">${Y}<br>年度回顧</h2><p>這一年，我們一起把錢花在哪裡？${until}</p>
    <div class="syr-duo">${syrChar('elf')}${syrChar('fox', 'flip')}</div><p class="syr-tap">點右邊看下一頁 ▶</p>` });
  slides.push({ bg: 'b', html: `<div class="syr-kicker">📒 一起記帳</div><p>今年一起記了</p>${syrNum(s.count, '', ' 筆支出')}
    <p>有記帳的月份 <b>${s.active.length}</b> 個月<br>平均每個月 <b>${fmt(s.active.length ? s.total / s.active.length : 0)}</b></p>
    <p class="syr-say">「每一筆都記好了，帳本整整齊齊 ✨」</p>` });
  slides.push({ bg: 'c', html: `<div class="syr-kicker">🧾 年度成績單</div>
    <div class="syr-rows"><div><span>🧾 一起花掉</span>${syrMoney(s.total)}</div>${s.income ? `<div><span>💰 存進共同帳戶</span>${syrMoney(s.income)}</div>` : ''}${s.endBal != null ? `<div class="syr-hl"><span>🏦 帳戶餘額</span>${syrMoney(s.endBal)}</div>` : ''}</div>
    ${s.yoy != null ? `<p>跟去年同期比 <b class="syr-pill">${s.yoy > 0 ? '▲' : '▼'} ${Math.abs(Math.round(s.yoy * 100))}%</b></p>` : ''}
    <p class="syr-say">${s.yoy == null ? '「這是我們一起記帳的第一年 🎉」' : s.yoy <= 0 ? '「比去年更會過日子了 👏」' : '「今年生活更豐富了一點 🌈」'}</p>` });
  if (elf.sum || fox.sum) {
    const both = elf.sum + fox.sum || 1, pe = Math.round(elf.sum / both * 100);
    slides.push({ bg: 'd', html: `<div class="syr-kicker">🤝 誰先付比較多？</div>
      <div class="syr-vs"><div>${syrChar('elf')}<b>精靈</b>${syrMoney(elf.sum)}<small>${elf.n} 筆</small></div><div>${syrChar('fox', 'flip')}<b>小狐狸</b>${syrMoney(fox.sum)}<small>${fox.n} 筆</small></div></div>
      <div class="syr-split"><i style="width:${pe}%"></i></div><p>精靈 ${pe}% · 小狐狸 ${100 - pe}%</p>
      ${joint.sum ? `<p>共同帳戶直接付了 <b>${fmt(joint.sum)}</b>（${joint.n} 筆）</p>` : ''}
      <p class="syr-say">${Math.abs(pe - 50) <= 10 ? '「幾乎一人一半，默契滿分 💯」' : pe > 50 ? '「精靈今年辛苦了，小狐狸請吃飯 🍰」' : '「小狐狸今年辛苦了，精靈請吃飯 🍰」'}</p>` });
  }
  if (s.cats.length) {
    const top = s.cats.slice(0, 3), emo = c => (CAT_EMOJI[c] || '💸');
    slides.push({ bg: 'e', html: `<div class="syr-kicker">📊 花最多的地方</div><p>今年第一名是</p>
      <h3 class="syr-mid">${emo(top[0][0])} ${esc(top[0][0])}</h3>${syrMoney(top[0][1])}<p>占全年 <b>${Math.round(top[0][1] / (s.total || 1) * 100)}%</b></p>
      <div class="syr-bars">${top.map(([n, v], i) => `<div><span>${i + 1}. ${emo(n)} ${esc(n)}</span><i><em style="width:${(v / top[0][1] * 100).toFixed(1)}%"></em></i><small>${fmt(v)}</small></div>`).join('')}</div>` });
  }
  if (s.active.length > 1) {
    const mx = Math.max(...s.months.map(m => m.exp), 1);
    slides.push({ bg: 'f', html: `<div class="syr-kicker">📅 每個月花了多少</div>
      <div class="syr-chart">${s.months.map(m => `<div class="${s.spendMax && m.m === s.spendMax.m ? 'hi' : ''}"><i style="height:${(m.exp / mx * 100).toFixed(1)}%"></i><span>${m.m}</span></div>`).join('')}</div>
      ${s.spendMax ? `<p>花最多的是 <b>${s.spendMax.m} 月</b>：${fmt(s.spendMax.exp)}</p>` : ''}
      ${s.spendMin && s.spendMin.m !== (s.spendMax || {}).m ? `<p>最省的是 <b>${s.spendMin.m} 月</b>：${fmt(s.spendMin.exp)} ✂️</p>` : ''}` });
  }
  const life = [];
  if (s.drinks) life.push(['🧋', `喝了 <b>${s.drinks}</b> 杯飲料`, fmt(s.drinkSum)]);
  if (s.market) life.push(['🛒', `去超市 <b>${s.market}</b> 次`, '']);
  if (s.trips) life.push(['🏨', `出去玩住了 <b>${s.trips}</b> 次`, fmt(s.tripSum)]);
  if (s.shows) life.push(['🎭', `看表演、逛景點 <b>${s.shows}</b> 次`, '']);
  if (s.eatSum) life.push(['🍽️', '一起吃飯花了', fmt(s.eatSum)]);
  if (life.length) {
    slides.push({ bg: 'g', html: `<div class="syr-kicker">🌈 我們的生活小統計</div>
      <div class="syr-life">${life.map(([ic, t, v]) => `<div><span>${ic}</span><p>${t}</p>${v ? `<small>${v}</small>` : ''}</div>`).join('')}</div>
      <div class="syr-duo small">${syrChar('elf')}${syrChar('fox', 'flip')}</div>` });
  }
  if (s.biggest || s.favItem) {
    const b = s.biggest, f = s.favItem;
    slides.push({ bg: 'h', html: `<div class="syr-kicker">🏅 年度之最</div>
      ${b ? `<div class="syr-card"><small>最大一筆（不含房租水電）</small><h3 class="syr-mid">${esc(b.item || '（未命名）')}</h3>${syrMoney(b.expense)}<small>${b.month} 月 · ${esc(b.owner)}</small></div>` : ''}
      ${f ? `<div class="syr-card"><small>最常出現</small><h3 class="syr-mid">${esc(f[0])}</h3><p><b>${f[1].n}</b> 次，共 ${fmt(f[1].sum)}</p></div>` : ''}` });
  }
  const awards = [];
  if (s.funCat) awards.push(['❤️ 年度最愛', `${CAT_EMOJI[s.funCat[0]] || ''} ${s.funCat[0]}`]);
  if (elf.drinks || fox.drinks) awards.push(['🧋 飲料王', elf.drinks >= fox.drinks ? `精靈（${elf.drinks} 杯）` : `小狐狸（${fox.drinks} 杯）`]);
  if (s.spendMin && s.active.length > 2) awards.push(['✂️ 最省月份', `${s.spendMin.m} 月`]);
  if (elf.n || fox.n) awards.push(['✍️ 記帳小幫手', elf.n >= fox.n ? `精靈（${elf.n} 筆）` : `小狐狸（${fox.n} 筆）`]);
  slides.push({ bg: 'a', html: `<div class="syr-kicker">🎉 ${Y} 頒獎典禮</div>
    <div class="syr-awards">${awards.map(([t, v]) => `<div><small>${t}</small><b>${esc(v)}</b></div>`).join('')}</div>
    <div class="syr-duo">${syrChar('elf')}${syrChar('fox', 'flip')}</div>
    <p class="syr-say">「${Y + 1} 年也要一起好好過日子 💕」</p><button type="button" class="syr-done">完成</button>` });
  return slides;
}

let syrState = null;
async function syrOpen(year) {
  year = Number(year) || syrDefaultYear();
  const btn = document.getElementById('syrBtn');
  if (btn) { btn.disabled = true; btn.textContent = '準備中…'; }
  try {
    const listRes = await apiCall({ action: 'getSheets' });
    const [cur, prev] = await Promise.all([loadYearExpenses(year, listRes), loadYearExpenses(year - 1, listRes)]);
    let summary = (annualLastData.get(year) || {}).summary;
    if (!summary) { try { summary = await apiCall({ action: 'getAnnualSummary', year }); } catch (e) { summary = null; } }
    const s = syrStats(year, cur, prev, summary);
    if (!s.count) { alert(`${year} 年還沒有支出紀錄`); return; }
    syrShow(syrSlides(s), year);
  } catch (e) {
    alert('年度回顧載入失敗：' + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🎁 年度回顧'; }
  }
}
function syrShow(slides, year) {
  document.querySelector('.syr-wrap')?.remove();
  const el = document.createElement('div');
  el.className = 'syr-wrap';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `${year} 年度回顧`);
  el.innerHTML = `<div class="syr-prog">${slides.map(() => '<i><em></em></i>').join('')}</div>
    <button type="button" class="syr-x" aria-label="關閉">✕</button><div class="syr-stage"></div>
    <button type="button" class="syr-nav prev" aria-label="上一頁"></button><button type="button" class="syr-nav next" aria-label="下一頁"></button>`;
  document.body.appendChild(el);
  document.body.classList.add('syr-lock');
  syrState = { el, slides, i: -1 };
  el.querySelector('.syr-x').addEventListener('click', syrClose);
  el.querySelector('.syr-nav.prev').addEventListener('click', () => syrGo(syrState.i - 1));
  el.querySelector('.syr-nav.next').addEventListener('click', () => syrGo(syrState.i + 1));
  el.addEventListener('keydown', e => { if (e.key === 'ArrowRight') syrGo(syrState.i + 1); else if (e.key === 'ArrowLeft') syrGo(syrState.i - 1); else if (e.key === 'Escape') syrClose(); });
  let x0 = null;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) syrGo(syrState.i + (dx < 0 ? 1 : -1)); x0 = null; });
  el.tabIndex = -1; el.focus();
  syrGo(0);
}
function syrGo(i) {
  const st = syrState; if (!st) return;
  if (i >= st.slides.length) return syrClose();
  i = Math.max(0, i);
  const dir = i >= st.i ? 1 : -1;
  st.i = i;
  const sl = st.slides[i];
  const stage = st.el.querySelector('.syr-stage');
  stage.className = `syr-stage bg-${sl.bg}`;
  stage.innerHTML = `<div class="syr-slide ${dir > 0 ? 'in-r' : 'in-l'}">${sl.html}</div>`;
  st.el.querySelectorAll('.syr-prog em').forEach((e, k) => { e.style.width = k <= i ? '100%' : '0'; });
  stage.querySelector('.syr-done')?.addEventListener('click', e => { e.stopPropagation(); syrClose(); });
  stage.querySelectorAll('.syr-num').forEach(n => {
    const to = Number(n.dataset.to) || 0, pre = n.dataset.pre || '', suf = n.dataset.suf || '';
    const t0 = performance.now(), dur = 900;
    const step = now => { const k = Math.min(1, (now - t0) / dur); n.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString() + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function syrClose() { syrState?.el.remove(); syrState = null; document.body.classList.remove('syr-lock'); }

// 入口：年度頁的按鈕（看目前選的年份）；12 月和 1 月在辦公室頁顯示橫幅
function syrRenderEntry() {
  const title = document.getElementById('annual-title');
  if (title && !document.getElementById('syrBtn')) {
    const b = document.createElement('button');
    b.id = 'syrBtn'; b.type = 'button'; b.className = 'syr-btn'; b.textContent = '🎁 年度回顧';
    b.addEventListener('click', () => { const m = (currentSheet() || '').match(/(\d{4})\//); syrOpen(m ? Number(m[1]) : syrDefaultYear()); });
    title.insertAdjacentElement('afterend', b);
  }
  const m = new Date().getMonth() + 1;
  const office = document.querySelector('#tab-office .office-wrap');
  if (office && (m === 12 || m === 1) && !document.getElementById('syrBanner')) {
    const y = syrDefaultYear();
    const b = document.createElement('button');
    b.id = 'syrBanner'; b.type = 'button'; b.className = 'syr-banner';
    b.innerHTML = `🎁 <b>${y} 年度回顧</b>出爐了！<span>精靈和小狐狸的這一年 ›</span>`;
    b.addEventListener('click', () => syrOpen(y));
    office.insertAdjacentElement('beforebegin', b);
  }
}
syrRenderEntry();
