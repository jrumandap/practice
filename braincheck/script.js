const $ = (id) => document.getElementById(id);

const quizForm = $('quizForm');
const setupForm = $('setupForm');
const loadingText = $('loadingText');
const resultBox = $('resultBox');
const quizBox = $('quizBox');
const scoreBox = $('scoreBox');
const studyFile = $('studyFile');
const filePreview = $('filePreview');
const fileName = $('fileName');
const fileSize = $('fileSize');
const errorMsg = $('errorMsg');
const displayType = $('displayType');
const displayItems = $('displayItems');
const displayFile = $('displayFile');
const startBtn = $('startBtn');
const changeBtn = $('changeBtn');
const startMessage = $('startMessage');

const quizProgress = $('quizProgress');
const quizScore = $('quizScore');
const progressBar = $('progressBar');
const qTypeTag = $('qTypeTag');
const qText = $('qText');
const qOptions = $('qOptions');
const qInput = $('qInput');
const answerInput = $('answerInput');
const submitAnswerBtn = $('submitAnswerBtn');
const qFeedback = $('qFeedback');
const nextBtn = $('nextBtn');
const scoreBig = $('scoreBig');
const scoreMsg = $('scoreMsg');
const retakeBtn = $('retakeBtn');
const newSetupBtn = $('newSetupBtn');

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

const state = {
  text: '',
  type: '',
  count: 0,
  fileName: '',
  questions: [],
  idx: 0,
  score: 0,
  answered: false
};

function formatBytes(bytes) {
  if (!bytes) return '';
  const kb = bytes / 1024;
  return kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function show(el) { el.style.display = 'block'; }
function hide(el) { el.style.display = 'none'; }

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.add('is-visible');
}
function clearError() {
  errorMsg.textContent = '';
  errorMsg.classList.remove('is-visible');
}

async function readFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  if (ext === 'txt') return await file.text();

  if (ext === 'pdf') {
    if (!window.pdfjsLib) throw new Error('PDF reader failed to load. Check your internet connection.');
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let out = '';
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      out += content.items.map((i) => i.str).join(' ') + '\n';
    }
    return out;
  }

  if (ext === 'docx') {
    if (!window.mammoth) throw new Error('DOCX reader failed to load. Check your internet connection.');
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return res.value;
  }

  throw new Error('Unsupported file type. Use .pdf, .txt, or .docx');
}

const STOP = new Set((
  'about above after again against also because been before being below between both could does doing down during each ' +
  'from further have having here however into itself just more most much must other over same should since some such ' +
  'than that their theirs them then there these they this those through under until very were what when where which ' +
  'while whom whose will with within would your yours many often usually called known used using based like well ' +
  'among another around either every first second third whether'
).split(' '));

const TOKEN_RE = /\d[\d,.]*\d|\d|[A-Za-z][A-Za-z'-]*/g;

function splitSentences(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const raw = clean.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [];
  const seen = new Set();
  return raw
    .map((s) => s.trim())
    .filter((s) => {
      const words = s.split(' ').length;
      if (words < 8 || words > 35 || s.length > 250) return false;
      if (/https?:|www\./i.test(s)) return false;
      if ((s.match(/\d/g) || []).length > 8) return false;
      if (!/^[A-Z"“(]/.test(s)) return false;
      const key = s.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function tokenize(sentence) {
  const out = [];
  let m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(sentence)) !== null) {
    const text = m[0];
    const lower = text.toLowerCase();
    const isNum = /\d/.test(text);
    if (!isNum && (text.length < 4 || STOP.has(lower))) continue;
    if (m.index === 0) continue;
    const isCap = !isNum && /^[A-Z]/.test(text);
    out.push({
      text,
      lower,
      index: m.index,
      kind: isNum ? 'num' : isCap ? 'cap' : 'word'
    });
  }
  return out;
}

function buildCandidates(text) {
  const sentences = splitSentences(text);

  const freq = {};
  const all = [];
  sentences.forEach((s) => {
    const toks = tokenize(s);
    all.push(toks);
    toks.forEach((t) => { freq[t.lower] = (freq[t.lower] || 0) + 1; });
  });

  const candidates = [];
  sentences.forEach((s, i) => {
    const toks = all[i];
    if (!toks.length) return;
    let best = null;
    let bestScore = -1;
    toks.forEach((t) => {
      const score =
        Math.min(freq[t.lower], 6) +
        t.text.length * 0.25 +
        (t.kind === 'cap' ? 2 : 0) +
        (t.kind === 'num' ? 1.5 : 0) +
        Math.random() * 0.8;
      if (score > bestScore) { bestScore = score; best = t; }
    });
    if (best) candidates.push({ sentence: s, tok: best });
  });

  const pool = { num: [], cap: [], word: [] };
  const seenPool = new Set();
  all.flat().forEach((t) => {
    if (seenPool.has(t.lower)) return;
    seenPool.add(t.lower);
    pool[t.kind].push(t);
  });

  return { candidates, pool };
}

function pickDistractors(tok, pool, n) {
  const pick = (list) =>
    shuffle(list).filter((t) => t.lower !== tok.lower);
  let res = pick(pool[tok.kind]).slice(0, n);
  if (res.length < n) {
    const others = Object.keys(pool)
      .filter((k) => k !== tok.kind)
      .flatMap((k) => pool[k]);
    const extra = pick(others).filter((t) => !res.includes(t));
    res = res.concat(extra.slice(0, n - res.length));
  }
  return res.map((t) => t.text);
}

function replaceAt(s, tok, replacement) {
  return s.slice(0, tok.index) + replacement + s.slice(tok.index + tok.text.length);
}

function makeQuestion(c, type, pool) {
  const { sentence, tok } = c;

  if (type === 'tf') {
    let statement = sentence;
    let answer = 'True';
    if (Math.random() < 0.5) {
      const d = pickDistractors(tok, pool, 1)[0];
      if (d) {
        statement = replaceAt(sentence, tok, d);
        answer = 'False';
      }
    }
    return {
      type: 'tf',
      prompt: statement,
      options: ['True', 'False'],
      answer,
      source: sentence
    };
  }

  const blanked = replaceAt(sentence, tok, '_______');

  if (type === 'mc') {
    const wrong = pickDistractors(tok, pool, 3);
    if (wrong.length === 3) {
      return {
        type: 'mc',
        prompt: blanked,
        options: shuffle([tok.text, ...wrong]),
        answer: tok.text,
        source: sentence
      };
    }
  }

  return { type: 'id', prompt: blanked, answer: tok.text, source: sentence };
}

function generateQuestions(text, examType, count) {
  const { candidates, pool } = buildCandidates(text);
  const chosen = shuffle(candidates).slice(0, count);
  return chosen.map((c) => {
    let t;
    if (examType === 'Multiple Choice') t = 'mc';
    else if (examType === 'Identification') t = 'id';
    else if (examType === 'True or False') t = 'tf';
    else t = ['mc', 'id', 'tf'][Math.floor(Math.random() * 3)];
    return makeQuestion(c, t, pool);
  });
}

studyFile.addEventListener('change', function () {
  const file = studyFile.files && studyFile.files[0];
  clearError();
  if (!file) {
    filePreview.classList.remove('is-visible');
    return;
  }
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  filePreview.classList.add('is-visible');
});

quizForm.addEventListener('submit', async function (e) {
  e.preventDefault();
  clearError();

  const type = $('examType').value;
  const count = parseInt($('itemCount').value, 10);
  const file = studyFile.files && studyFile.files[0];
  if (!file) return;

  hide(setupForm);
  show(loadingText);

  try {
    const text = await readFile(file);
    if (!text || text.trim().length < 80) {
      throw new Error('Could not find enough readable text in this file. Scanned/image-only PDFs are not supported.');
    }

    const questions = generateQuestions(text, type, count);
    if (questions.length < 3) {
      throw new Error('Not enough full sentences in this file to make questions. Try a longer or more detailed file.');
    }

    state.text = text;
    state.type = type;
    state.count = count;
    state.fileName = file.name;
    state.questions = questions;

    displayType.textContent = type;
    displayItems.textContent = `${questions.length} Items`;
    displayFile.textContent = file.name;
    startMessage.textContent = questions.length < count
      ? `Your file only had enough content for ${questions.length} questions.`
      : '';
    startMessage.classList.toggle('is-visible', questions.length < count);

    hide(loadingText);
    show(resultBox);
  } catch (err) {
    hide(loadingText);
    show(setupForm);
    showError(err.message || 'Something went wrong reading the file.');
  }
});

changeBtn.addEventListener('click', function () {
  hide(resultBox);
  show(setupForm);
});

startBtn.addEventListener('click', startQuiz);

function startQuiz() {
  state.idx = 0;
  state.score = 0;
  hide(resultBox);
  hide(scoreBox);
  show(quizBox);
  renderQuestion();
}

const TYPE_LABEL = { mc: 'Multiple Choice', id: 'Identification', tf: 'True or False' };

function renderQuestion() {
  const q = state.questions[state.idx];
  state.answered = false;

  quizProgress.textContent = `Question ${state.idx + 1} / ${state.questions.length}`;
  quizScore.textContent = `Score: ${state.score}`;
  progressBar.style.width = `${(state.idx / state.questions.length) * 100}%`;

  qTypeTag.textContent = TYPE_LABEL[q.type];
  qText.textContent = (q.type === 'tf' ? 'True or False: ' : 'Fill in the blank: ') + q.prompt;

  qFeedback.textContent = '';
  qFeedback.className = 'q-feedback';
  hide(nextBtn);
  nextBtn.textContent = state.idx === state.questions.length - 1 ? 'See Results' : 'Next';

  qOptions.innerHTML = '';
  if (q.type === 'id') {
    hide(qOptions);
    qInput.style.display = 'block';
    answerInput.value = '';
    answerInput.disabled = false;
    submitAnswerBtn.disabled = false;
    answerInput.focus();
  } else {
    qInput.style.display = 'none';
    qOptions.style.display = 'flex';
    q.options.forEach((opt) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.textContent = opt;
      b.addEventListener('click', () => submitAnswer(opt, b));
      qOptions.appendChild(b);
    });
  }
}

function normalize(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function submitAnswer(value, clickedBtn) {
  if (state.answered) return;
  const q = state.questions[state.idx];
  const correct = normalize(value) === normalize(q.answer);
  if (!value.trim()) return;

  state.answered = true;
  if (correct) state.score++;
  quizScore.textContent = `Score: ${state.score}`;

  if (q.type === 'id') {
    answerInput.disabled = true;
    submitAnswerBtn.disabled = true;
  } else {
    qOptions.querySelectorAll('.opt-btn').forEach((b) => {
      b.disabled = true;
      if (normalize(b.textContent) === normalize(q.answer)) b.classList.add('is-correct');
    });
    if (!correct && clickedBtn) clickedBtn.classList.add('is-wrong');
  }

  qFeedback.className = 'q-feedback is-visible ' + (correct ? 'ok' : 'bad');
  qFeedback.textContent = '';
  const head = document.createElement('strong');
  head.textContent = correct ? 'Correct!' : `Incorrect. Answer: ${q.answer}`;
  qFeedback.appendChild(head);
  if (q.type === 'tf' && q.answer === 'False') {
    const p = document.createElement('div');
    p.className = 'q-source';
    p.textContent = 'Original: ' + q.source;
    qFeedback.appendChild(p);
  } else if (!correct) {
    const p = document.createElement('div');
    p.className = 'q-source';
    p.textContent = q.source;
    qFeedback.appendChild(p);
  }

  show(nextBtn);
  nextBtn.focus();
}

submitAnswerBtn.addEventListener('click', () => submitAnswer(answerInput.value));
answerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitAnswer(answerInput.value);
  }
});

nextBtn.addEventListener('click', function () {
  if (state.idx < state.questions.length - 1) {
    state.idx++;
    renderQuestion();
  } else {
    finishQuiz();
  }
});

function finishQuiz() {
  hide(quizBox);
  const total = state.questions.length;
  const pct = Math.round((state.score / total) * 100);
  scoreBig.textContent = `${state.score} / ${total}`;
  scoreMsg.textContent =
    pct >= 90 ? `${pct}% — Excellent!` :
    pct >= 75 ? `${pct}% — Great job!` :
    pct >= 50 ? `${pct}% — Not bad, review a bit more.` :
    `${pct}% — Keep studying, you'll get it.`;
  show(scoreBox);
}

retakeBtn.addEventListener('click', function () {
  const qs = generateQuestions(state.text, state.type, state.count);
  if (qs.length) state.questions = qs;
  startQuiz();
});

newSetupBtn.addEventListener('click', function () {
  hide(scoreBox);
  quizForm.reset();
  filePreview.classList.remove('is-visible');
  show(setupForm);
});