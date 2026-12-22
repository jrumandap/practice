const THEME_KEY = 'rs_theme', HIST_KEY = 'rs_history', AUTH_KEY = 'rs_auth';

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

function applyTheme(t) {
  document.documentElement.setAttribute('data-bs-theme', t);
  const b = document.getElementById('themeBtn');
  if (b) b.textContent = t === 'dark' ? '☀️' : '🌙';
}
applyTheme(lsGet(THEME_KEY) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

const themeBtn = document.getElementById('themeBtn');
if (themeBtn) themeBtn.addEventListener('click', function () {
  const next = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
  lsSet(THEME_KEY, next);
  applyTheme(next);
});

const loginForm = document.getElementById('loginForm');

if (loginForm) {
  if (ssGet(AUTH_KEY) === '1') window.location.replace('main.html');

  const passInput = document.getElementById('password');
  const savedUser = lsGet('rs_user');
  if (savedUser) {
    document.getElementById('username').value = savedUser;
    document.getElementById('rememberMe').checked = true;
  }

  const MAX_TRIES = 5, LOCK_SEC = 30;
  const submitBtn = loginForm.querySelector('button[type="submit"]');

  function lockRemaining() {
    const t = parseInt(ssGet('rs_lock') || '0', 10);
    return Math.max(0, Math.ceil((t - Date.now()) / 1000));
  }

  function tickLock() {
    const r = lockRemaining();
    if (r > 0) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Try again in ' + r + 's';
      setTimeout(tickLock, 1000);
    } else {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign in';
      document.getElementById('errorMsg').style.display = 'none';
    }
  }

  function registerFail(err) {
    const tries = parseInt(ssGet('rs_tries') || '0', 10) + 1;
    if (tries >= MAX_TRIES) {
      ssSet('rs_tries', '0');
      ssSet('rs_lock', String(Date.now() + LOCK_SEC * 1000));
      err.textContent = 'Too many attempts. Please wait.';
      tickLock();
    } else {
      ssSet('rs_tries', String(tries));
      err.textContent = 'Incorrect username or password! (' + (MAX_TRIES - tries) + ' tries left)';
    }
  }

  tickLock();
  document.getElementById('showPass').addEventListener('change', function () {
    passInput.type = this.checked ? 'text' : 'password';
  });

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (lockRemaining() > 0) return;
    const user = document.getElementById('username').value;
    const pass = passInput.value;

    if (btoa(user) === 'YWRtaW4=' && btoa(pass) === 'MTIzNDU=') {
      lsSet('rs_user', document.getElementById('rememberMe').checked ? user : '');
      ssSet(AUTH_KEY, '1');
      window.location.href = 'main.html';
    } else {
      const err = document.getElementById('errorMsg');
      err.style.display = 'block';
      registerFail(err);
      loginForm.classList.remove('shake');
      void loginForm.offsetWidth;
      loginForm.classList.add('shake');
    }
  });
}

const deviceRow = document.getElementById('deviceRow');

if (deviceRow) {
  if (ssGet(AUTH_KEY) !== '1') window.location.replace('index.html');

  const DEVICES = [
    { id: 'phone', name: 'Phone', icon: '📱', w: 360, h: 800 },
    { id: 'tablet', name: 'Tablet', icon: '📱', w: 800, h: 1280 },
    { id: 'laptop', name: 'Laptop', icon: '💻', w: 1366, h: 768 },
    { id: 'desktop', name: 'Desktop', icon: '🖥️', w: 1920, h: 1080 },
    { id: 'custom', name: 'Custom', icon: '✏️', w: 1024, h: 768 }
  ];
  const BM_KEY = 'rs_bookmarks', LOG_KEY = 'rs_report';

  const urlInput = document.getElementById('urlInput');
  const stage = document.getElementById('previewStage');
  const loading = document.getElementById('frameLoading');
  const label = document.getElementById('sizeLabel');
  const fab = document.getElementById('fab');
  const fabIcon = document.getElementById('fabIcon');
  const fabBadge = document.getElementById('fabBadge');
  const panel = document.getElementById('devicePanel');
  const moreBtn = document.getElementById('moreBtn');
  const toast = document.getElementById('toast');
  const checks = document.querySelectorAll('[data-dev]');

  let selected = ['laptop'];
  let rotated = false;
  let fitOn = false;
  let sideOn = false;
  let currentUrl = '';
  let items = [];
  let pending = 0;
  let loadTimer, toastTimer, autoTimer;

  try {
    const sv = JSON.parse(lsGet('rs_devices'));
    if (sv && Array.isArray(sv.sel)) {
      const ok = sv.sel.filter(function (id) { return DEVICES.some(function (d) { return d.id === id; }); });
      if (ok.length) selected = ok;
      rotated = !!sv.rot;
    }
  } catch (e) {}

  try {
    const vw = JSON.parse(lsGet('rs_view'));
    if (vw) { fitOn = !!vw.fit; sideOn = !!vw.side; }
  } catch (e) {}

  function saveState() { lsSet('rs_devices', JSON.stringify({ sel: selected, rot: rotated })); }

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }

  function syncChecks() {
    checks.forEach(function (c) { c.checked = selected.indexOf(c.dataset.dev) !== -1; });
    const list = DEVICES.filter(function (d) { return selected.indexOf(d.id) !== -1; });
    fabIcon.textContent = list.length === 1 ? list[0].icon : '📱';
    fabBadge.hidden = list.length < 2;
    fabBadge.textContent = list.length;
  }

  function layout() {
    const n = items.length;
    if (!n) return;
    const dm = items.map(function (it) {
      return rotated ? { w: it.d.h, h: it.d.w } : { w: it.d.w, h: it.d.h };
    });
    const maxW = Math.max.apply(null, dm.map(function (x) { return x.w; }));
    const total = dm.reduce(function (a, x) { return a + x.w; }, 0);
    const pad = stage.classList.contains('bezel-on') ? 48 : 12;
    let z = 1;
    if (fitOn) {
      z = sideOn ? (stage.clientWidth - pad - 24 * (n - 1)) / total : (stage.clientWidth - pad) / maxW;
      z = Math.min(1, Math.max(0.1, z));
    }
    deviceRow.classList.toggle('side', sideOn);
    items.forEach(function (it, i) {
      it.f.style.width = dm[i].w + 'px';
      it.f.style.height = dm[i].h + 'px';
      it.f.style.transform = 'scale(' + z + ')';
      it.box.style.width = Math.round(dm[i].w * z) + 'px';
      it.box.style.height = Math.round(dm[i].h * z) + 'px';
      it.cap.textContent = it.d.name + ' · ' + dm[i].w + ' × ' + dm[i].h;
      it.cap.hidden = n === 1;
    });
    label.textContent = (n === 1 ? dm[0].w + ' × ' + dm[0].h + ' px' : n + ' devices') + ' · ' + Math.round(z * 100) + '%';
  }

  function startLoading() {
    pending = items.length;
    loading.hidden = false;
    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () { loading.hidden = true; pending = 0; }, 10000);
  }

  function onFrameLoad() {
    if (pending > 0) pending--;
    if (pending === 0) { loading.hidden = true; clearTimeout(loadTimer); }
  }

  function applySrc() {
    if (!currentUrl || !items.length) return;
    startLoading();
    items.forEach(function (it) { it.f.src = currentUrl; });
  }

  function build() {
    deviceRow.innerHTML = '';
    items = DEVICES.filter(function (d) { return selected.indexOf(d.id) !== -1; }).map(function (d) {
      const item = document.createElement('div');
      item.className = 'compare-item';
      const cap = document.createElement('div');
      cap.className = 'compare-cap';
      const box = document.createElement('div');
      box.className = 'compare-wrap';
      const f = document.createElement('iframe');
      f.title = d.name + ' preview';
      f.addEventListener('load', onFrameLoad);
      box.appendChild(f);
      item.appendChild(cap);
      item.appendChild(box);
      deviceRow.appendChild(item);
      return { d: d, cap: cap, box: box, f: f };
    });
    layout();
    applySrc();
  }

  checks.forEach(function (c) {
    c.addEventListener('change', function () {
      const ids = Array.prototype.filter.call(checks, function (x) { return x.checked; }).map(function (x) { return x.dataset.dev; });
      if (!ids.length) { c.checked = true; return; }
      selected = DEVICES.filter(function (d) { return ids.indexOf(d.id) !== -1; }).map(function (d) { return d.id; });
      saveState();
      syncChecks();
      build();
    });
  });

  function normalize(v) {
    if (/^(https?:|file:)\/\//i.test(v)) return v;
    return 'https://' + v;
  }

  function getHistory() {
    try { return JSON.parse(lsGet(HIST_KEY)) || []; } catch (e) { return []; }
  }

  function getBookmarks() {
    try { return JSON.parse(lsGet(BM_KEY)) || []; } catch (e) { return []; }
  }

  function isSaved() {
    return getBookmarks().some(function (b) { return b.url === currentUrl; });
  }

  function updateSaveLabel() {
    document.getElementById('saveBookmark').textContent = isSaved() ? '⭐ Remove from saved' : '⭐ Save site';
  }

  function renderList() {
    const dl = document.getElementById('urlList');
    dl.innerHTML = '';
    const seen = {};
    getBookmarks().forEach(function (b) {
      const o = document.createElement('option');
      o.value = b.url;
      o.label = '⭐ ' + b.name;
      dl.appendChild(o);
      seen[b.url] = true;
    });
    getHistory().forEach(function (u) {
      if (seen[u]) return;
      const o = document.createElement('option');
      o.value = u;
      dl.appendChild(o);
    });
  }

  function saveHistory(u) {
    const list = getHistory().filter(function (x) { return x !== u; });
    list.unshift(u);
    lsSet(HIST_KEY, JSON.stringify(list.slice(0, 8)));
    renderList();
  }

  function getLog() {
    try { return JSON.parse(lsGet(LOG_KEY)) || []; } catch (e) { return []; }
  }

  function deviceNames() {
    return DEVICES.filter(function (d) { return selected.indexOf(d.id) !== -1; }).map(function (d) { return d.name; }).join(', ');
  }

  function renderReport() {
    const body = document.getElementById('reportBody');
    const list = getLog();
    body.innerHTML = '';
    document.getElementById('reportEmpty').style.display = list.length ? 'none' : '';
    list.slice(0, 10).forEach(function (r) {
      const tr = document.createElement('tr');
      const d = new Date(r.t);
      [d.toLocaleDateString() + ' ' + d.toLocaleTimeString(), r.url, r.devices].forEach(function (v, i) {
        const td = document.createElement('td');
        td.textContent = v;
        if (i === 1) td.className = 'report-url';
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  function logCheck() {
    const list = getLog();
    list.unshift({ t: Date.now(), url: currentUrl, devices: deviceNames() });
    lsSet(LOG_KEY, JSON.stringify(list.slice(0, 50)));
    renderReport();
  }

  function download(name, rows) {
    const csv = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function loadLink() {
    const v = urlInput.value.trim();
    if (!v) return;
    currentUrl = normalize(v);
    saveHistory(currentUrl);
    logCheck();
    updateSaveLabel();
    applySrc();
  }

  document.getElementById('logoutBtn').addEventListener('click', function () { ssDel(AUTH_KEY); });
  document.getElementById('loadBtn').addEventListener('click', loadLink);
  urlInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') loadLink(); });
  urlInput.addEventListener('change', function () { if (urlInput.value.trim()) loadLink(); });

  document.querySelectorAll('#moreMenu .menu-action').forEach(function (b) {
    b.addEventListener('click', function () { bootstrap.Dropdown.getOrCreateInstance(moreBtn).hide(); });
  });

  document.getElementById('reloadBtn').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    applySrc();
    showToast('Reloaded');
  });

  document.getElementById('rotateBtn').addEventListener('click', function () {
    rotated = !rotated;
    saveState();
    layout();
  });

  document.getElementById('fullBtn').addEventListener('click', function () {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (stage.requestFullscreen) stage.requestFullscreen();
    else showToast('Fullscreen not supported');
  });

  document.getElementById('newTabBtn').addEventListener('click', function () {
    if (currentUrl) window.open(currentUrl, '_blank', 'noopener'); else showToast('Load a site first');
  });

  document.getElementById('copyLinkBtn').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    const link = location.href.split('?')[0].split('#')[0] + '?url=' + encodeURIComponent(currentUrl);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(function () { showToast('Link copied'); }, function () { window.prompt('Copy this link:', link); });
    } else {
      window.prompt('Copy this link:', link);
    }
  });

  document.getElementById('saveBookmark').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    if (isSaved()) {
      lsSet(BM_KEY, JSON.stringify(getBookmarks().filter(function (b) { return b.url !== currentUrl; })));
      showToast('Removed from saved');
    } else {
      let host = currentUrl;
      try { host = new URL(currentUrl).hostname || currentUrl; } catch (e) {}
      const name = window.prompt('Name for this site:', host);
      if (!name || !name.trim()) return;
      const list = getBookmarks();
      list.push({ name: name.trim().slice(0, 24), url: currentUrl });
      lsSet(BM_KEY, JSON.stringify(list));
      showToast('Site saved');
    }
    updateSaveLabel();
    renderList();
  });

  document.getElementById('autoSel').addEventListener('change', function () {
    clearInterval(autoTimer);
    const sec = parseInt(this.value, 10);
    if (sec > 0) {
      autoTimer = setInterval(applySrc, sec * 1000);
      showToast('Auto-refresh every ' + sec + 's');
    } else {
      showToast('Auto-refresh off');
    }
  });

  const bezelChk = document.getElementById('bezelChk');
  bezelChk.addEventListener('change', function () {
    stage.classList.toggle('bezel-on', this.checked);
    lsSet('rs_bezel', this.checked ? '1' : '0');
    layout();
  });
  if (lsGet('rs_bezel') === '1') {
    bezelChk.checked = true;
    stage.classList.add('bezel-on');
  }

  const fitChk = document.getElementById('fitChk');
  const sideChk = document.getElementById('sideChk');
  fitChk.checked = fitOn;
  sideChk.checked = sideOn;
  [fitChk, sideChk].forEach(function (c) {
    c.addEventListener('change', function () {
      fitOn = fitChk.checked;
      sideOn = sideChk.checked;
      lsSet('rs_view', JSON.stringify({ fit: fitOn, side: sideOn }));
      layout();
    });
  });

  document.getElementById('exportReport').addEventListener('click', function () {
    download('check-report.csv', [['Time', 'URL', 'Devices']].concat(getLog().map(function (r) {
      return [new Date(r.t).toLocaleString(), r.url, r.devices];
    })));
    showToast('Exported check-report.csv');
  });

  document.getElementById('clearReport').addEventListener('click', function () {
    lsSet(LOG_KEY, '[]');
    renderReport();
    showToast('Report cleared');
  });

  window.addEventListener('resize', layout);
  document.addEventListener('fullscreenchange', layout);

  document.addEventListener('keydown', function (e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '4') {
      selected = [DEVICES[+k - 1].id];
      saveState();
      syncChecks();
      build();
    } else if (k === 'r') document.getElementById('rotateBtn').click();
    else if (k === 'd') document.getElementById('themeBtn').click();
    else if (k === '/') { e.preventDefault(); urlInput.focus(); }
  });

  const customDev = DEVICES[DEVICES.length - 1];
  try {
    const c = JSON.parse(lsGet('rs_custom'));
    if (c && c.w >= 200 && c.h >= 200) { customDev.w = c.w; customDev.h = c.h; }
  } catch (e) {}
  const customW = document.getElementById('customW');
  const customH = document.getElementById('customH');
  const customChk = document.querySelector('[data-dev="custom"]');
  customW.value = customDev.w;
  customH.value = customDev.h;

  function onCustom() {
    const w = parseInt(customW.value, 10), h = parseInt(customH.value, 10);
    if (w >= 200 && w <= 4000 && h >= 200 && h <= 4000) {
      customDev.w = w;
      customDev.h = h;
      lsSet('rs_custom', JSON.stringify({ w: w, h: h }));
      layout();
    }
  }
  [customW, customH].forEach(function (inp) {
    inp.addEventListener('input', onCustom);
    inp.addEventListener('focus', function () {
      if (!customChk.checked) { customChk.checked = true; customChk.dispatchEvent(new Event('change')); }
    });
  });

  document.getElementById('selAll').addEventListener('click', function () {
    selected = DEVICES.map(function (d) { return d.id; });
    saveState();
    syncChecks();
    build();
  });

  const FS = 56, FAB_KEY = 'rs_fab';
  let pos = null;
  let drag = null;
  try { pos = JSON.parse(lsGet(FAB_KEY)); } catch (e) {}
  if (!pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') {
    pos = { x: window.innerWidth - FS - 24, y: window.innerHeight - FS - 24 };
  }

  function clamp(v, lo, hi) { return Math.min(Math.max(v, lo), Math.max(lo, hi)); }

  function positionPanel() {
    if (panel.hidden) return;
    const pw = panel.offsetWidth, ph = panel.offsetHeight;
    const x = pos.x + FS / 2 > window.innerWidth / 2 ? pos.x - pw - 12 : pos.x + FS + 12;
    const y = pos.y + FS / 2 > window.innerHeight / 2 ? pos.y + FS - ph : pos.y;
    panel.style.left = clamp(x, 8, window.innerWidth - pw - 8) + 'px';
    panel.style.top = clamp(y, 8, window.innerHeight - ph - 8) + 'px';
  }

  function placeFab() {
    pos = { x: clamp(pos.x, 8, window.innerWidth - FS - 8), y: clamp(pos.y, 8, window.innerHeight - FS - 8) };
    fab.style.left = pos.x + 'px';
    fab.style.top = pos.y + 'px';
    positionPanel();
  }

  function setPanel(open) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.classList.toggle('open', open);
    if (open) positionPanel();
  }

  fab.addEventListener('pointerdown', function (e) {
    drag = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
    fab.setPointerCapture(e.pointerId);
  });

  fab.addEventListener('pointermove', function (e) {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    fab.classList.add('dragging');
    pos = { x: drag.ox + dx, y: drag.oy + dy };
    placeFab();
  });

  fab.addEventListener('pointerup', function () {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    fab.classList.remove('dragging');
    if (moved) lsSet(FAB_KEY, JSON.stringify(pos)); else setPanel(panel.hidden);
  });

  fab.addEventListener('pointercancel', function () { drag = null; fab.classList.remove('dragging'); });

  fab.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPanel(panel.hidden); }
  });

  document.getElementById('panelClose').addEventListener('click', function () { setPanel(false); });

  document.addEventListener('pointerdown', function (e) {
    if (!panel.hidden && !panel.contains(e.target) && !fab.contains(e.target)) setPanel(false);
  });

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setPanel(false); });
  window.addEventListener('resize', placeFab);
  placeFab();

  syncChecks();
  build();
  renderList();
  renderReport();
  const shared = new URLSearchParams(location.search).get('url');
  const last = shared || getHistory()[0];
  if (last) { urlInput.value = last; loadLink(); }
}