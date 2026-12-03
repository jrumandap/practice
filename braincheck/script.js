const quizForm = document.getElementById('quizForm');
const setupForm = document.getElementById('setupForm');
const loadingText = document.getElementById('loadingText');
const resultBox = document.getElementById('resultBox');
const studyFile = document.getElementById('studyFile');
const filePreview = document.getElementById('filePreview');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const displayType = document.getElementById('displayType');
const displayItems = document.getElementById('displayItems');
const displayFile = document.getElementById('displayFile');
const startBtn = document.getElementById('startBtn');
const changeBtn = document.getElementById('changeBtn');
const startMessage = document.getElementById('startMessage');

function formatBytes(bytes) {
  if (!bytes) return '';
  const kb = bytes / 1024;
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

studyFile.addEventListener('change', function () {
  const file = studyFile.files && studyFile.files[0];
  if (!file) {
    filePreview.classList.remove('is-visible');
    return;
  }
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  filePreview.classList.add('is-visible');
});

quizForm.addEventListener('submit', function (e) {
  e.preventDefault();

  const type = document.getElementById('examType').value;
  const items = document.getElementById('itemCount').value;
  const file = studyFile.files && studyFile.files[0];

  startMessage.classList.remove('is-visible');
  startMessage.textContent = '';

  setupForm.style.display = 'none';
  loadingText.style.display = 'block';

  setTimeout(function () {
    loadingText.style.display = 'none';
    displayType.textContent = type;
    displayItems.textContent = `${items} Items`;
    displayFile.textContent = file ? file.name : 'Uploaded file';
    resultBox.style.display = 'block';
  }, 1100);
});

startBtn.addEventListener('click', function () {
  startMessage.textContent = `Starting ${displayType.textContent} exam (${displayItems.textContent}) using "${displayFile.textContent}".`;
  startMessage.classList.add('is-visible');
});

changeBtn.addEventListener('click', function () {
  startMessage.classList.remove('is-visible');
  startMessage.textContent = '';
  resultBox.style.display = 'none';
  setupForm.style.display = 'block';
});