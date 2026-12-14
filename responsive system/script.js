const loginForm = document.getElementById('loginForm');

if (loginForm) {
  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();

    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;

    const encodedUser = btoa(user);
    const encodedPass = btoa(pass);

    if (encodedUser === 'YWRtaW4=' && encodedPass === 'MTIzNDU=') {
      window.location.href = 'main.html';
    } else {
      document.getElementById('errorMsg').style.display = 'block';
    }
  });
}

const urlInput = document.getElementById('urlInput');
const previewFrame = document.getElementById('previewFrame');

if (urlInput && previewFrame) {
  urlInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') loadLink();
  });

  window.onload = function () {
    loadLink();
    updateSizeLabel();
  };
}

function loadLink() {
  const input = document.getElementById('urlInput');
  const frame = document.getElementById('previewFrame');
  if (!input || !frame) return;

  const inputVal = input.value.trim();

  if (inputVal) {
    if (inputVal.startsWith('file:///')) {
      console.warn('Direct file:/// loading inside iframes is often blocked by browser security (CORS).');
      frame.src = inputVal;
    } else if (!inputVal.startsWith('http://') && !inputVal.startsWith('https://')) {
      frame.src = 'https://' + inputVal;
    } else {
      frame.src = inputVal;
    }
  }
}

function changeSize(w, h, btn) {
  const frame = document.getElementById('previewFrame');
  if (!frame) return;

  frame.style.width = w;
  frame.style.height = h;

  document.querySelectorAll('.btn-device[data-device]').forEach(function (b) {
    b.classList.remove('active');
  });
  if (btn) btn.classList.add('active');

  updateSizeLabel();
}

function rotateFrame() {
  const frame = document.getElementById('previewFrame');
  if (!frame) return;

  // Read the current rendered size so this also works from the default 100% width
  const w = Math.round(frame.getBoundingClientRect().width);
  const h = Math.round(frame.getBoundingClientRect().height);

  frame.style.width = h + 'px';
  frame.style.height = w + 'px';

  updateSizeLabel(h, w);
}

function updateSizeLabel(w, h) {
  const label = document.getElementById('sizeLabel');
  const frame = document.getElementById('previewFrame');
  if (!label || !frame) return;

  const width = w || parseInt(frame.style.width, 10) || null;
  const height = h || parseInt(frame.style.height, 10) || null;

  label.textContent = (width && height) ? width + ' × ' + height + ' px' : '';
}