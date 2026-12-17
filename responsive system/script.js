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
  document.getElementById('showPass').addEventListener('change', function () {
    passInput.type = this.checked ? 'text' : 'password';
  });

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    const user = document.getElementById('username').value;
    const pass = passInput.value;

    if (btoa(user) === 'YWRtaW4=' && btoa(pass) === 'MTIzNDU=') {
      ssSet(AUTH_KEY, '1');
      window.location.href = 'main.html';
    } else {
      const err = document.getElementById('errorMsg');
      err.style.display = 'block';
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
    label.textContent = size.w + ' × ' + size.h + ' px · ' + Math.round(z * 100) + '%';
    customW.value = size.w;
    customH.value = size.h;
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

  renderHistory();
  applySize();
  const last = getHistory()[0];
  if (last) { urlInput.value = last; loadLink(); }
}