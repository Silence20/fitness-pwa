// 健身动作库 PWA
const CDN = 'https://static.exercisedb.dev/media/';
const gifUrl = m => m ? CDN + m + '.gif' : '';

let EX = [], CATS = [], EQ = [];
const $ = id => document.getElementById(id);

// ---------- 启动 ----------
init();
async function init() {
  const [ex, cats, eq] = await Promise.all([
    fetch('data/exercises.json').then(r => r.json()),
    fetch('data/categories.json').then(r => r.json()),
    fetch('data/equipment.json').then(r => r.json())
  ]);
  EX = ex; CATS = cats; EQ = eq;

  renderCategories();
  renderEquipmentOptions();
  updateCacheCount();
  bindEvents();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// ---------- 首页分类 ----------
function renderCategories() {
  $('catGrid').innerHTML = CATS.map(c => `
    <div class="cat-card" data-cat="${c.id}">
      <div class="cat-icon">${c.icon}</div>
      <div class="cat-name">${c.nameCn}</div>
      <div class="cat-count">${c.count} 个动作</div>
    </div>`).join('');
}

// ---------- 搜索 ----------
function onSearch(kw) {
  kw = kw.trim().toLowerCase();
  const results = $('searchResults'), grid = $('catGrid'), cacheBar = document.querySelector('.cache-bar');
  if (!kw) {
    results.hidden = true; grid.hidden = false; cacheBar.hidden = false; return;
  }
  grid.hidden = true; cacheBar.hidden = true; results.hidden = false;
  const list = EX.filter(e =>
    e.name.toLowerCase().includes(kw) || e.en.toLowerCase().includes(kw) ||
    e.eq.toLowerCase().includes(kw) || e.target.toLowerCase().includes(kw)
  ).slice(0, 80);
  results.innerHTML = list.length
    ? list.map(itemHTML).join('')
    : '<div class="empty">未找到匹配的动作</div>';
}

// ---------- 列表项模板 ----------
function itemHTML(e) {
  return `<div class="item" data-id="${e.id}">
    <img class="item-img" loading="lazy" src="${gifUrl(e.media)}" onerror="this.style.opacity=.2" />
    <div class="item-info">
      <div class="item-name">${e.name}</div>
      <div class="item-meta">${e.eqCn} · ${e.target}</div>
      <div class="item-sub">${e.catCn}</div>
    </div>
  </div>`;
}

// ---------- 分类列表页 ----------
function openList(catId) {
  const cat = CATS.find(c => c.id === catId);
  const list = EX.filter(e => e.cat.replace(/\s+/g, '-') === catId);
  $('topTitle').textContent = cat ? cat.nameCn : '动作列表';
  $('listContainer').innerHTML = list.map(itemHTML).join('');
  showPage('pageList');
}

// ---------- 详情页 ----------
async function openDetail(id) {
  const e = EX.find(x => x.id === id);
  if (!e) return;
  $('topTitle').textContent = e.name;
  const cached = await isCached(e.media);
  const stepsHTML = e.steps.length
    ? `<div class="card"><h3>动作步骤</h3>${e.steps.map((s, i) => `<div class="step"><span class="n">${i+1}</span><span class="t">${s}</span></div>`).join('')}</div>`
    : (e.zh ? `<div class="card"><h3>动作说明</h3><div class="desc">${e.zh}</div></div>` : '');
  const sec = e.secondary && e.secondary.length ? `<div class="row"><span class="k">次要肌群</span><span class="v">${e.secondary.join('、')}</span></div>` : '';

  $('detailContainer').innerHTML = `
    <div class="detail-gif">
      <img src="${gifUrl(e.media)}" onerror="this.style.opacity=.2" />
      <span class="badge ${cached ? 'ok' : ''}" id="detailBadge">${cached ? '已存本地' : '在线'}</span>
    </div>
    <div class="card">
      <h2>${e.name}</h2>
      <div class="row"><span class="k">部位</span><span class="v">${e.catCn}</span></div>
      <div class="row"><span class="k">器材</span><span class="v">${e.eqCn}</span></div>
      <div class="row"><span class="k">目标肌肉</span><span class="v">${e.target}</span></div>
      <div class="row"><span class="k">主要肌群</span><span class="v">${e.muscle}</span></div>
      ${sec}
    </div>
    ${stepsHTML}`;
  showPage('pageDetail');

  // 后台缓存这一条
  if (!cached) {
    cacheOne(e.media).then(ok => {
      if (ok) { const b = $('detailBadge'); if (b) { b.textContent = '已存本地'; b.classList.add('ok'); } updateCacheCount(); }
    });
  }
}

// ---------- 筛选页 ----------
function renderEquipmentOptions() {
  $('eqSelect').innerHTML = '<option value="">全部器材</option>' +
    EQ.map(e => `<option value="${e.name}">${e.nameCn}</option>`).join('');
  applyFilter('');
}
function applyFilter(eqName) {
  const list = (eqName ? EX.filter(e => e.eq === eqName) : EX);
  $('filterTotal').textContent = `共 ${list.length} 个`;
  $('filterList').innerHTML = list.slice(0, 300).map(itemHTML).join('') +
    (list.length > 300 ? '<div class="empty">仅显示前 300 个，请用搜索精确查找</div>' : '');
}

// ---------- 页面切换 ----------
const PAGES = ['pageHome', 'pageList', 'pageDetail', 'pageFilter'];
const stack = ['pageHome'];
function showPage(id, isBack) {
  PAGES.forEach(p => $(p).hidden = (p !== id));
  if (!isBack && stack[stack.length - 1] !== id) stack.push(id);
  $('backBtn').style.visibility = stack.length > 1 ? 'visible' : 'hidden';
  document.querySelector('.tabbar').style.display = (id === 'pageHome' || id === 'pageFilter') ? 'flex' : 'none';
  window.scrollTo(0, 0);
}
function goBack() {
  if (stack.length <= 1) return;
  stack.pop();
  const prev = stack[stack.length - 1];
  if (prev === 'pageHome') $('topTitle').textContent = '健身动作库';
  showPage(prev, true);
}

// ---------- 事件 ----------
function bindEvents() {
  $('searchInput').addEventListener('input', e => onSearch(e.target.value));
  $('backBtn').addEventListener('click', goBack);
  $('cacheAllBtn').addEventListener('click', cacheAll);
  $('eqSelect').addEventListener('change', e => applyFilter(e.target.value));

  document.body.addEventListener('click', e => {
    const card = e.target.closest('.cat-card');
    if (card) return openList(card.dataset.cat);
    const item = e.target.closest('.item');
    if (item) return openDetail(item.dataset.id);
    const tab = e.target.closest('.tab');
    if (tab) {
      document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
      if (tab.dataset.tab === 'home') { stack.length = 0; stack.push('pageHome'); $('topTitle').textContent = '健身动作库'; showPage('pageHome', true); }
      else { stack.length = 0; stack.push('pageFilter'); $('topTitle').textContent = '筛选'; showPage('pageFilter', true); }
    }
  });
}

// ---------- GIF 缓存（Cache Storage）----------
const GIF_CACHE = 'gif-cache-v1';
async function isCached(media) {
  if (!('caches' in window) || !media) return false;
  const c = await caches.open(GIF_CACHE);
  const r = await c.match(gifUrl(media));
  return !!r;
}
async function cacheOne(media) {
  if (!('caches' in window) || !media) return false;
  try {
    const c = await caches.open(GIF_CACHE);
    const url = gifUrl(media);
    if (await c.match(url)) return true;
    const res = await fetch(url, { mode: 'no-cors' });  // 不透明响应，CDN 无 CORS 也能缓存
    await c.put(url, res.clone());
    return true;
  } catch (e) {}
  return false;
}
async function updateCacheCount() {
  if (!('caches' in window)) { $('cacheSub').textContent = '当前浏览器不支持离线缓存'; return; }
  const c = await caches.open(GIF_CACHE);
  const keys = await c.keys();
  $('cacheSub').textContent = `已缓存 ${keys.length} / ${EX.length} 个动画`;
}
async function cacheAll() {
  if (!('caches' in window)) { alert('当前浏览器不支持离线缓存'); return; }
  if (!confirm(`将下载全部 ${EX.length} 个动画到本地（约 130MB），建议 WiFi，需几分钟。下载后可离线观看。`)) return;
  const btn = $('cacheAllBtn');
  btn.classList.add('busy'); btn.disabled = true;
  const medias = [...new Set(EX.map(e => e.media).filter(Boolean))];
  let done = 0;
  const CONC = 6;
  let idx = 0;
  await new Promise(resolve => {
    const next = () => {
      if (idx >= medias.length) return;
      const m = medias[idx++];
      cacheOne(m).then(() => {
        done++;
        btn.textContent = Math.floor(done / medias.length * 100) + '%';
        if (done % 10 === 0) updateCacheCount();
        if (done >= medias.length) resolve();
        else next();
      });
    };
    for (let i = 0; i < CONC; i++) next();
  });
  btn.classList.remove('busy'); btn.disabled = false; btn.textContent = '缓存全部';
  updateCacheCount();
  showToast('全部缓存完成');
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2000);
}
