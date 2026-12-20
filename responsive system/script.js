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

const previewFrame = document.getElementById('previewFrame');

if (previewFrame) {
  if (ssGet(AUTH_KEY) !== '1') window.location.replace('index.html');

  const urlInput = document.getElementById('urlInput');
  const wrap = document.getElementById('frameWrap');
  const stage = document.getElementById('previewStage');
  const loading = document.getElementById('frameLoading');
  const zoomSel = document.getElementById('zoomSel');
  const customW = document.getElementById('customW');
  const customH = document.getElementById('customH');
  const label = document.getElementById('sizeLabel');
  let size = { w: 1366, h: 768 };
  let currentUrl = '';

  document.getElementById('logoutBtn').addEventListener('click', function () { ssDel(AUTH_KEY); });

  function normalize(v) {
    if (/^(https?:|file:)\/\//i.test(v)) return v;
    return 'https://' + v;
  }

  function getHistory() {
    try { return JSON.parse(lsGet(HIST_KEY)) || []; } catch (e) { return []; }
  }

  function renderHistory() {
    const box = document.getElementById('historyChips');
    const list = getHistory();
    box.innerHTML = '';
    document.getElementById('historyBar').style.display = list.length ? '' : 'none';
    list.forEach(function (u) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = u.replace(/^https?:\/\//, '').slice(0, 32);
      b.title = u;
      b.addEventListener('click', function () { urlInput.value = u; loadLink(); });
      box.appendChild(b);
    });
  }

  function saveHistory(u) {
    const list = getHistory().filter(function (x) { return x !== u; });
    list.unshift(u);
    lsSet(HIST_KEY, JSON.stringify(list.slice(0, 6)));
    renderHistory();
  }

  function loadLink() {
    const v = urlInput.value.trim();
    if (!v) return;
    currentUrl = normalize(v);
    loading.hidden = false;
    previewFrame.src = currentUrl;
    saveHistory(currentUrl);
    logCheck();
    if (typeof compareOn !== 'undefined' && compareOn) buildCompare();
  }

  function breakpoint(w) {
    return w < 576 ? 'xs' : w < 768 ? 'sm' : w < 992 ? 'md' : w < 1200 ? 'lg' : w < 1400 ? 'xl' : 'xxl';
  }

  function applySize() {
    const z = zoomSel.value === 'fit'
      ? Math.min(1, (stage.clientWidth - 8) / size.w)
      : parseFloat(zoomSel.value);

    previewFrame.style.width = size.w + 'px';
    previewFrame.style.height = size.h + 'px';
    previewFrame.style.transform = 'scale(' + z + ')';
    wrap.style.width = Math.round(size.w * z) + 'px';
    wrap.style.height = Math.round(size.h * z) + 'px';
    label.textContent = size.w + ' × ' + size.h + ' px · ' + Math.round(z * 100) + '% · ' + breakpoint(size.w);
    customW.value = size.w;
    customH.value = size.h;
    lsSet('rs_size', JSON.stringify({ w: size.w, h: size.h, z: zoomSel.value }));
  }

  function setActive(btn) {
    document.querySelectorAll('.btn-device[data-w]').forEach(function (b) { b.classList.remove('active'); });
    if (btn) btn.classList.add('active');
  }

  document.querySelectorAll('.btn-device[data-w]').forEach(function (b) {
    b.addEventListener('click', function () {
      size = { w: +b.dataset.w, h: +b.dataset.h };
      setActive(b);
      applySize();
    });
  });

  document.getElementById('rotateBtn').addEventListener('click', function () {
    size = { w: size.h, h: size.w };
    applySize();
  });

  function onCustom() {
    const w = parseInt(customW.value, 10), h = parseInt(customH.value, 10);
    if (w >= 200 && h >= 200) { size = { w: w, h: h }; setActive(null); applySize(); }
  }
  customW.addEventListener('change', onCustom);
  customH.addEventListener('change', onCustom);
  zoomSel.addEventListener('change', applySize);
  window.addEventListener('resize', applySize);

  previewFrame.addEventListener('load', function () { loading.hidden = true; });
  document.getElementById('loadBtn').addEventListener('click', loadLink);
  urlInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') loadLink(); });
  document.getElementById('newTabBtn').addEventListener('click', function () {
    if (currentUrl) window.open(currentUrl, '_blank', 'noopener');
  });
  document.getElementById('clearHistory').addEventListener('click', function () {
    lsSet(HIST_KEY, '[]');
    renderHistory();
  });

  const compareBtn = document.getElementById('compareBtn');
  const compareSec = document.getElementById('compareSection');
  const compareStage = document.getElementById('compareStage');
  const previewSec = document.getElementById('previewSection');
  const toast = document.getElementById('toast');
  const devices = [
    { n: 'Phone', w: 360, h: 800 },
    { n: 'Tablet', w: 800, h: 1280 },
    { n: 'Laptop', w: 1366, h: 768 }
  ];
  let compareOn = false;
  let toastTimer;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }

  function fitCompare() {
    const items = compareStage.querySelectorAll('.compare-item');
    if (!items.length) return;
    const total = devices.reduce(function (a, d) { return a + d.w; }, 0);
    const gaps = 24 * (devices.length - 1);
    const z = Math.min(1, (compareStage.clientWidth - gaps - 8) / total);
    items.forEach(function (item, i) {
      const d = devices[i];
      item.querySelector('.compare-wrap').style.width = Math.round(d.w * z) + 'px';
      item.querySelector('.compare-wrap').style.height = Math.round(d.h * z) + 'px';
      item.querySelector('iframe').style.transform = 'scale(' + z + ')';
    });
  }

  function buildCompare() {
    compareStage.innerHTML = '';
    devices.forEach(function (d) {
      const item = document.createElement('div');
      item.className = 'compare-item';
      const cap = document.createElement('div');
      cap.className = 'compare-cap';
      cap.textContent = d.n + ' · ' + d.w + ' × ' + d.h;
      const box = document.createElement('div');
      box.className = 'compare-wrap';
      const f = document.createElement('iframe');
      f.title = d.n + ' preview';
      f.style.width = d.w + 'px';
      f.style.height = d.h + 'px';
      if (currentUrl) f.src = currentUrl;
      box.appendChild(f);
      item.appendChild(cap);
      item.appendChild(box);
      compareStage.appendChild(item);
    });
    fitCompare();
  }

  function toggleCompare() {
    compareOn = !compareOn;
    compareBtn.classList.toggle('active', compareOn);
    compareSec.hidden = !compareOn;
    previewSec.hidden = compareOn;
    if (compareOn) buildCompare(); else { compareStage.innerHTML = ''; applySize(); }
  }

  compareBtn.addEventListener('click', toggleCompare);
  window.addEventListener('resize', fitCompare);

  document.getElementById('copyLinkBtn').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    const link = location.href.split('?')[0].split('#')[0] + '?url=' + encodeURIComponent(currentUrl);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(function () { showToast('Link copied'); }, function () { window.prompt('Copy this link:', link); });
    } else {
      window.prompt('Copy this link:', link);
    }
  });

  document.addEventListener('keydown', function (e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const presets = document.querySelectorAll('.btn-device[data-w]');
    if (k >= '1' && k <= '5' && presets[+k - 1]) presets[+k - 1].click();
    else if (k === 'r') document.getElementById('rotateBtn').click();
    else if (k === 'c') toggleCompare();
    else if (k === 'd') document.getElementById('themeBtn').click();
    else if (k === '/') { e.preventDefault(); urlInput.focus(); }
  });

  const BM_KEY = 'rs_bookmarks';
  const stageEl = document.getElementById('previewStage');
  let autoTimer = null;

  function getBookmarks() {
    try { return JSON.parse(lsGet(BM_KEY)) || []; } catch (e) { return []; }
  }

  function renderBookmarks() {
    const box = document.getElementById('bookmarkChips');
    const list = getBookmarks();
    box.innerHTML = '';
    document.getElementById('exportBookmarks').style.display = list.length ? '' : 'none';
    list.forEach(function (b, i) {
      const g = document.createElement('span');
      g.className = 'chip-group';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'chip chip-main';
      open.textContent = '⭐ ' + b.name;
      open.title = b.url;
      open.addEventListener('click', function () { urlInput.value = b.url; loadLink(); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'chip chip-x';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Remove ' + b.name);
      del.addEventListener('click', function () {
        const l = getBookmarks();
        l.splice(i, 1);
        lsSet(BM_KEY, JSON.stringify(l));
        renderBookmarks();
        showToast('Bookmark removed');
      });
      g.appendChild(open);
      g.appendChild(del);
      box.appendChild(g);
    });
  }

  document.getElementById('saveBookmark').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    let host = currentUrl;
    try { host = new URL(currentUrl).hostname || currentUrl; } catch (e) {}
    const name = window.prompt('Name for this site:', host);
    if (!name || !name.trim()) return;
    const list = getBookmarks().filter(function (b) { return b.url !== currentUrl; });
    list.push({ name: name.trim().slice(0, 24), url: currentUrl });
    lsSet(BM_KEY, JSON.stringify(list));
    renderBookmarks();
    showToast('Site saved');
  });

  document.getElementById('exportBookmarks').addEventListener('click', function () {
    const rows = [['Name', 'URL']].concat(getBookmarks().map(function (b) { return [b.name, b.url]; }));
    const csv = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'bookmarks.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Exported bookmarks.csv');
  });

  function reloadPreview() {
    if (!currentUrl) return;
    if (compareOn) { buildCompare(); return; }
    loading.hidden = false;
    previewFrame.src = currentUrl;
  }

  document.getElementById('reloadBtn').addEventListener('click', function () {
    if (!currentUrl) { showToast('Load a site first'); return; }
    reloadPreview();
    showToast('Reloaded');
  });

  document.getElementById('autoSel').addEventListener('change', function () {
    clearInterval(autoTimer);
    const sec = parseInt(this.value, 10);
    if (sec > 0) {
      autoTimer = setInterval(reloadPreview, sec * 1000);
      showToast('Auto-refresh every ' + sec + 's');
    } else {
      showToast('Auto-refresh off');
    }
  });

  document.getElementById('bezelChk').addEventListener('change', function () {
    stageEl.classList.toggle('bezel-on', this.checked);
    lsSet('rs_bezel', this.checked ? '1' : '0');
  });
  if (lsGet('rs_bezel') === '1') {
    document.getElementById('bezelChk').checked = true;
    stageEl.classList.add('bezel-on');
  }

  const LOG_KEY = 'rs_report';

  function getLog() {
    try { return JSON.parse(lsGet(LOG_KEY)) || []; } catch (e) { return []; }
  }

  function logCheck() {
    const list = getLog();
    list.unshift({ t: Date.now(), url: currentUrl, w: size.w, h: size.h });
    lsSet(LOG_KEY, JSON.stringify(list.slice(0, 50)));
    renderReport();
  }

  function renderReport() {
    const body = document.getElementById('reportBody');
    const list = getLog();
    body.innerHTML = '';
    document.getElementById('reportEmpty').style.display = list.length ? 'none' : '';
    list.slice(0, 10).forEach(function (r) {
      const tr = document.createElement('tr');
      const d = new Date(r.t);
      [d.toLocaleDateString() + ' ' + d.toLocaleTimeString(), r.url, r.w + ' × ' + r.h, breakpoint(r.w)].forEach(function (v, i) {
        const td = document.createElement('td');
        td.textContent = v;
        if (i === 1) td.className = 'report-url';
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  document.getElementById('exportReport').addEventListener('click', function () {
    const rows = [['Time', 'URL', 'Width', 'Height', 'Breakpoint']].concat(getLog().map(function (r) {
      return [new Date(r.t).toLocaleString(), r.url, r.w, r.h, breakpoint(r.w)];
    }));
    const csv = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'check-report.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Exported check-report.csv');
  });

  document.getElementById('clearReport').addEventListener('click', function () {
    lsSet(LOG_KEY, '[]');
    renderReport();
    showToast('Report cleared');
  });

  document.getElementById('fullBtn').addEventListener('click', function () {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (stage.requestFullscreen) stage.requestFullscreen();
    else showToast('Fullscreen not supported');
  });
  document.addEventListener('fullscreenchange', applySize);

  try {
    const saved = JSON.parse(lsGet('rs_size'));
    if (saved && saved.w >= 200 && saved.h >= 200) {
      size = { w: saved.w, h: saved.h };
      if (saved.z) zoomSel.value = saved.z;
      document.querySelectorAll('.btn-device[data-w]').forEach(function (b) {
        if (+b.dataset.w === size.w && +b.dataset.h === size.h) b.classList.add('active');
      });
    }
  } catch (e) {}

  renderReport();
  renderBookmarks();
  const shared = new URLSearchParams(location.search).get('url');
  renderHistory();
  applySize();
  const last = shared || getHistory()[0];
  if (last) { urlInput.value = last; loadLink(); }
}