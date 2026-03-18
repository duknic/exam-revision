// ═══════════════════════════════════════════════════════════════
//  AWS SAA-C03 Revision App
// ═══════════════════════════════════════════════════════════════

// ─── State ────────────────────────────────────────────────────
let DATA = null;

const defaultState = () => ({
  screen: 'home',
  topicId: null,
  examMode: false,
  questionIndex: 0,
  questions: [],
  score: { correct: 0, total: 0 },
  // flashcard
  revealed: false,
  // mcq
  answeredOption: undefined,
  // tf
  answeredTF: undefined,
  // fill
  fillRevealed: false,
  fillCorrect: false,
});

let state = defaultState();

// ─── Keyboard cleanup ─────────────────────────────────────────
let _kbCleanup = null;
function setKeyboard(fn) {
  if (_kbCleanup) { _kbCleanup(); _kbCleanup = null; }
  if (!fn) return;
  document.addEventListener('keydown', fn);
  _kbCleanup = () => document.removeEventListener('keydown', fn);
}

// ─── Progress (localStorage) ──────────────────────────────────
function getProgress() {
  try { return JSON.parse(localStorage.getItem('aws-rev-progress') || '{}'); }
  catch { return {}; }
}
function saveProgress(topicId, mode, correct, total) {
  if (total === 0) return;
  const p = getProgress();
  if (!p[topicId]) p[topicId] = {};
  if (!p[topicId][mode]) p[topicId][mode] = { correct: 0, total: 0 };
  p[topicId][mode].correct += correct;
  p[topicId][mode].total += total;
  p[topicId].lastStudied = Date.now();
  localStorage.setItem('aws-rev-progress', JSON.stringify(p));
}
function getTopicPct(topicId) {
  const p = getProgress();
  const t = p[topicId];
  if (!t) return 0;
  let c = 0, tot = 0;
  for (const m of ['mcq', 'tf', 'fill']) {
    if (t[m]) { c += t[m].correct; tot += t[m].total; }
  }
  return tot > 0 ? Math.round((c / tot) * 100) : 0;
}

// ─── Utilities ────────────────────────────────────────────────
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuestions(topicId, mode, examMode) {
  const topics = examMode ? DATA.topics : DATA.topics.filter(t => t.id === topicId);
  const key = { flashcards: 'flashcards', mcq: 'multipleChoice', tf: 'trueFalse', fill: 'fillBlank' }[mode];
  let qs = [];
  for (const t of topics) {
    const src = t[key] || [];
    qs.push(...src.map(q => ({ ...q, _topicId: t.id, _topicName: t.name })));
  }
  return shuffle(qs);
}

function escape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Navigation ───────────────────────────────────────────────
function navigate(screen, patch = {}) {
  const fresh = defaultState();
  Object.assign(state, fresh, { screen }, patch);
  render();
}

// ─── Render entry ─────────────────────────────────────────────
const app = document.getElementById('app');
function render() {
  setKeyboard(null);
  switch (state.screen) {
    case 'home':       renderHome(); break;
    case 'topic':      renderTopic(); break;
    case 'flashcards': renderFlashcards(); break;
    case 'mcq':        renderMCQ(); break;
    case 'tf':         renderTF(); break;
    case 'fill':       renderFill(); break;
    case 'end':        renderEnd(); break;
  }
}

// ─── HOME ─────────────────────────────────────────────────────
function renderHome() {
  const totalQ = DATA.topics.reduce((n, t) =>
    n + t.multipleChoice.length + t.trueFalse.length + t.fillBlank.length, 0);
  const totalCards = DATA.topics.reduce((n, t) => n + t.flashcards.length, 0);

  const topicCards = DATA.topics.map(t => {
    const pct = getTopicPct(t.id);
    const total = t.multipleChoice.length + t.trueFalse.length + t.fillBlank.length;
    return `
      <div class="topic-card${pct > 0 ? ' has-progress' : ''}" data-topic="${t.id}">
        <div class="topic-card-name">${escape(t.name)}</div>
        <div class="topic-card-stats">${total} Q &middot; ${t.flashcards.length} CARDS</div>
        <div class="topic-progress-bar"><div class="topic-progress-fill" style="width:${pct}%"></div></div>
        ${pct > 0 ? `<div class="topic-pct">${pct}%</div>` : ''}
      </div>`;
  }).join('');

  app.innerHTML = `
    <div class="home fade-up">
      <div class="home-hero">
        <div class="home-hero-tag">// CERTIFICATION PREP</div>
        <h1>AWS SAA-C03<br>REVISION SYSTEM</h1>
        <div class="home-hero-stats">
          <span>${DATA.topics.length}</span> TOPICS &nbsp;·&nbsp;
          <span>${totalQ}</span> QUESTIONS &nbsp;·&nbsp;
          <span>${totalCards}</span> FLASHCARDS
        </div>
      </div>

      <div class="exam-mode-card" id="exam-btn">
        <div class="exam-mode-icon">⚡</div>
        <div class="exam-mode-text">
          <div class="exam-mode-title">EXAM MODE</div>
          <div class="exam-mode-sub">RANDOM QUESTIONS · ALL TOPICS</div>
        </div>
      </div>

      <div class="section-label">// SELECT TOPIC</div>
      <div class="topic-grid">${topicCards}</div>
    </div>`;

  document.getElementById('exam-btn').onclick = () =>
    navigate('topic', { topicId: null, examMode: true });

  document.querySelectorAll('.topic-card').forEach(el =>
    el.addEventListener('click', () =>
      navigate('topic', { topicId: el.dataset.topic, examMode: false })));
}

// ─── TOPIC ────────────────────────────────────────────────────
function renderTopic() {
  const topic = state.examMode ? null : DATA.topics.find(t => t.id === state.topicId);
  const name = state.examMode ? 'EXAM MODE' : topic.name;

  const count = (key) => state.examMode
    ? DATA.topics.reduce((n, t) => n + (t[key]?.length || 0), 0)
    : (topic[key]?.length || 0);

  const modes = [
    { id: 'flashcards', icon: '🃏', label: 'FLASHCARDS', count: `${count('flashcards')} CARDS` },
    { id: 'mcq', icon: '📝', label: 'MULTIPLE CHOICE', count: `${count('multipleChoice')} Q` },
    { id: 'tf', icon: '⚖️', label: 'TRUE / FALSE', count: `${count('trueFalse')} Q` },
    { id: 'fill', icon: '✏️', label: 'FILL THE BLANK', count: `${count('fillBlank')} Q` },
  ];

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="back-btn">←</button>
      <div class="header-title"><span>${escape(name)}</span></div>
    </div>
    <div class="topic-screen fade-up">
      <div class="topic-header-block">
        <div class="topic-header-tag">// SELECT MODE</div>
        <div class="topic-header-name">${escape(name)}</div>
      </div>
      <div class="mode-grid">
        ${modes.map(m => `
          <div class="mode-card" data-mode="${m.id}">
            <div class="mode-icon">${m.icon}</div>
            <div class="mode-name">${m.label}</div>
            <div class="mode-count">${m.count}</div>
          </div>`).join('')}
      </div>
    </div>`;

  document.getElementById('back-btn').onclick = () => navigate('home');
  document.querySelectorAll('.mode-card').forEach(el =>
    el.addEventListener('click', () => {
      const mode = el.dataset.mode;
      const questions = buildQuestions(state.topicId, mode, state.examMode);
      navigate(mode, { questions });
    }));
}

// ─── FLASHCARDS ───────────────────────────────────────────────
function renderFlashcards() {
  const qs = state.questions;
  if (!qs.length) {
    app.innerHTML = `<div class="app-header"><button class="back-btn" id="back-btn">←</button><div class="header-title">FLASHCARDS</div></div>
      <div class="state-msg"><div>NO FLASHCARDS FOR THIS TOPIC</div><div class="state-code">Run: node bake-questions.mjs</div></div>`;
    document.getElementById('back-btn').onclick = () => navigate('topic', { topicId: state.topicId });
    return;
  }

  const i = state.questionIndex;
  const card = qs[i];
  const atEnd = i >= qs.length - 1;

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="back-btn">←</button>
      <div class="header-title">FLASHCARDS</div>
      <div class="score-badge">${i + 1} / ${qs.length}</div>
    </div>
    <div class="flashcard-screen">
      <div class="fc-counter">
        ${state.examMode ? `<span class="fc-topic-name">${escape(card._topicName)}</span>` : ''}
        ${state.revealed ? 'TAP CARD TO HIDE · ARROWS TO NAVIGATE' : 'TAP CARD TO REVEAL ANSWER'}
      </div>
      <div class="fc-wrapper" id="fc-wrapper">
        <div class="fc-card${state.revealed ? ' is-flipped' : ''}" id="fc-card">
          <div class="fc-face fc-face-front">
            <div class="fc-face-label">// CONCEPT</div>
            <div class="fc-text">${escape(card.front)}</div>
            <div class="fc-tap-hint">tap to flip</div>
          </div>
          <div class="fc-face fc-face-back">
            <div class="fc-face-label">// ANSWER</div>
            <div class="fc-text">${escape(card.back)}</div>
          </div>
        </div>
      </div>

      ${state.revealed ? `
        <div class="fc-actions">
          <button class="btn btn-got-it" id="got-it-btn">✓ GOT IT</button>
          <button class="btn btn-learning" id="learning-btn">↻ REVIEW LATER</button>
        </div>` : ''}

      <div class="fc-nav">
        <button class="btn btn-icon" id="prev-btn" ${i === 0 ? 'disabled' : ''}>←</button>
        <button class="btn" id="flip-btn">${state.revealed ? '[ HIDE ]' : '[ REVEAL ]'}</button>
        <button class="btn btn-icon" id="next-btn" ${atEnd ? 'disabled' : ''}>→</button>
      </div>
    </div>`;

  const flip = () => { state.revealed = !state.revealed; render(); };
  const goNext = () => { if (i < qs.length - 1) { state.questionIndex++; state.revealed = false; render(); } };
  const goPrev = () => { if (i > 0) { state.questionIndex--; state.revealed = false; render(); } };

  document.getElementById('back-btn').onclick = () => navigate('topic', { topicId: state.topicId });
  document.getElementById('fc-card').onclick = flip;
  document.getElementById('flip-btn').onclick = flip;
  document.getElementById('prev-btn').onclick = goPrev;
  document.getElementById('next-btn').onclick = goNext;

  const gotItBtn = document.getElementById('got-it-btn');
  const learningBtn = document.getElementById('learning-btn');
  if (gotItBtn) gotItBtn.onclick = () => {
    if (!atEnd) { state.questionIndex++; state.revealed = false; render(); }
    else navigate('end');
  };
  if (learningBtn) learningBtn.onclick = () => {
    const [current] = state.questions.splice(i, 1);
    state.questions.push(current);
    state.revealed = false;
    if (state.questionIndex >= state.questions.length) state.questionIndex = 0;
    render();
  };

  // Touch swipe
  const wrapper = document.getElementById('fc-wrapper');
  let touchX = 0;
  wrapper.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  wrapper.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 60) {
      if (dx < 0) goNext(); else goPrev();
    }
  }, { passive: true });

  // Keyboard
  setKeyboard(e => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowRight') goNext();
    else if (e.key === 'ArrowLeft') goPrev();
    else if ((e.key === '1' || e.key === 'y') && state.revealed && gotItBtn) gotItBtn.click();
    else if ((e.key === '2' || e.key === 'n') && state.revealed && learningBtn) learningBtn.click();
  });
}

// ─── MCQ ──────────────────────────────────────────────────────
function renderMCQ() {
  const qs = state.questions;
  if (!qs.length) {
    app.innerHTML = `<div class="state-msg">NO MCQ QUESTIONS FOR THIS TOPIC.</div>`;
    return;
  }
  const i = state.questionIndex;
  const card = qs[i];
  const answered = state.answeredOption !== undefined;
  const pct = Math.round((i / qs.length) * 100);

  const optionHTML = card.options.map((opt, idx) => {
    let cls = 'option-btn';
    if (answered) {
      if (idx === card.correct) cls += ' is-correct';
      else if (idx === state.answeredOption) cls += ' is-wrong';
    }
    return `<button class="${cls}" data-idx="${idx}" ${answered ? 'disabled' : ''}>${escape(opt)}</button>`;
  }).join('');

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="back-btn">←</button>
      <div class="header-title">MULTIPLE CHOICE</div>
      <div class="score-badge">${state.score.correct}/${state.score.total}</div>
    </div>
    <div class="quiz-progress"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
    <div class="quiz-screen">
      <div class="q-meta">
        <div class="q-num">Q${i + 1} OF ${qs.length}</div>
        ${state.examMode ? `<div class="q-topic-tag">${escape(card._topicName)}</div>` : ''}
      </div>
      <div class="q-text">${escape(card.question)}</div>
      <div class="options">${optionHTML}</div>
      ${answered ? `
        <div class="explanation">${escape(card.explanation)}</div>
        <div class="next-row">
          <button class="btn btn-primary btn-full" id="next-btn">
            ${i < qs.length - 1 ? 'NEXT QUESTION →' : 'SEE RESULTS'}
          </button>
        </div>` : ''}
    </div>`;

  document.getElementById('back-btn').onclick = () => navigate('topic', { topicId: state.topicId });

  if (!answered) {
    document.querySelectorAll('.option-btn').forEach(btn =>
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx);
        state.answeredOption = idx;
        if (idx === card.correct) state.score.correct++;
        state.score.total++;
        render();
      }));

    setKeyboard(e => {
      const map = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
      if (e.key.toLowerCase() in map) {
        const btn = document.querySelectorAll('.option-btn')[map[e.key.toLowerCase()]];
        if (btn && !btn.disabled) btn.click();
      }
    });
  }

  const nextBtn = document.getElementById('next-btn');
  if (nextBtn) nextBtn.onclick = () => {
    state.answeredOption = undefined;
    if (i < qs.length - 1) { state.questionIndex++; render(); }
    else {
      saveProgress(state.topicId || 'exam', 'mcq', state.score.correct, state.score.total);
      navigate('end');
    }
  };
}

// ─── TRUE / FALSE ─────────────────────────────────────────────
function renderTF() {
  const qs = state.questions;
  if (!qs.length) {
    app.innerHTML = `<div class="state-msg">NO TRUE/FALSE QUESTIONS FOR THIS TOPIC.</div>`;
    return;
  }
  const i = state.questionIndex;
  const card = qs[i];
  const answered = state.answeredTF !== undefined;
  const pct = Math.round((i / qs.length) * 100);

  const trueCorrect = card.answer === true;
  const falseCorrect = card.answer === false;

  let trueCls = 'tf-btn tf-true';
  let falseCls = 'tf-btn tf-false';
  if (answered) {
    if (trueCorrect) trueCls += ' is-correct';
    else if (state.answeredTF === true) trueCls += ' selected-wrong';
    if (falseCorrect) falseCls += ' is-correct';
    else if (state.answeredTF === false) falseCls += ' selected-wrong';
  }

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="back-btn">←</button>
      <div class="header-title">TRUE / FALSE</div>
      <div class="score-badge">${state.score.correct}/${state.score.total}</div>
    </div>
    <div class="quiz-progress"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
    <div class="tf-screen">
      <div class="q-meta" style="padding:10px 0 0">
        <div class="q-num">Q${i + 1} OF ${qs.length}</div>
        ${state.examMode ? `<div class="q-topic-tag">${escape(card._topicName)}</div>` : ''}
      </div>
      <div class="tf-statement">${escape(card.statement)}</div>
      <div class="tf-buttons">
        <button class="${trueCls}" id="true-btn" ${answered ? 'disabled' : ''}>TRUE</button>
        <button class="${falseCls}" id="false-btn" ${answered ? 'disabled' : ''}>FALSE</button>
      </div>
      ${answered ? `
        <div class="explanation" style="margin-top:14px">${escape(card.explanation)}</div>
        <div class="next-row" style="margin-top:12px">
          <button class="btn btn-primary btn-full" id="next-btn">
            ${i < qs.length - 1 ? 'NEXT →' : 'SEE RESULTS'}
          </button>
        </div>` : ''}
    </div>`;

  document.getElementById('back-btn').onclick = () => navigate('topic', { topicId: state.topicId });

  if (!answered) {
    const answer = (val) => {
      state.answeredTF = val;
      if (val === card.answer) state.score.correct++;
      state.score.total++;
      render();
    };
    document.getElementById('true-btn').onclick = () => answer(true);
    document.getElementById('false-btn').onclick = () => answer(false);

    setKeyboard(e => {
      if (e.key === 't' || e.key === 'T' || e.key === '1') answer(true);
      else if (e.key === 'f' || e.key === 'F' || e.key === '2') answer(false);
    });
  }

  const nextBtn = document.getElementById('next-btn');
  if (nextBtn) nextBtn.onclick = () => {
    state.answeredTF = undefined;
    if (i < qs.length - 1) { state.questionIndex++; render(); }
    else {
      saveProgress(state.topicId || 'exam', 'tf', state.score.correct, state.score.total);
      navigate('end');
    }
  };
}

// ─── FILL IN THE BLANK ────────────────────────────────────────
function renderFill() {
  const qs = state.questions;
  if (!qs.length) {
    app.innerHTML = `<div class="state-msg">NO FILL-IN-THE-BLANK QUESTIONS FOR THIS TOPIC.</div>`;
    return;
  }
  const i = state.questionIndex;
  const card = qs[i];
  const answered = state.fillRevealed;
  const pct = Math.round((i / qs.length) * 100);

  const sentence = escape(card.sentence).replace(/___/g,
    answered
      ? `<span class="blank">${escape(card.answer)}</span>`
      : `<span class="blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`
  );

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="back-btn">←</button>
      <div class="header-title">FILL THE BLANK</div>
      <div class="score-badge">${state.score.correct}/${state.score.total}</div>
    </div>
    <div class="quiz-progress"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
    <div class="fill-screen">
      <div class="q-meta" style="padding:10px 0 0">
        <div class="q-num">Q${i + 1} OF ${qs.length}</div>
        ${state.examMode ? `<div class="q-topic-tag">${escape(card._topicName)}</div>` : ''}
      </div>
      <div class="fill-sentence">${sentence}</div>
      <div class="fill-hint">HINT: <strong>${escape(card.hint)}</strong></div>
      ${!answered ? `
        <div class="fill-input-row">
          <input class="fill-input" id="fill-input" type="text"
            placeholder="Type your answer..."
            autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
          <button class="btn btn-primary" id="check-btn">CHECK</button>
        </div>
        <button class="btn btn-full" id="reveal-btn">REVEAL ANSWER</button>
      ` : `
        <div class="explanation">
          ${state.fillCorrect
            ? '✓ CORRECT'
            : `✗ ANSWER: <strong>${escape(card.answer)}</strong>`}
        </div>
        <div class="next-row" style="margin-top:12px">
          <button class="btn btn-primary btn-full" id="next-btn">
            ${i < qs.length - 1 ? 'NEXT →' : 'SEE RESULTS'}
          </button>
        </div>`}
    </div>`;

  document.getElementById('back-btn').onclick = () => navigate('topic', { topicId: state.topicId });

  if (!answered) {
    const input = document.getElementById('fill-input');
    setTimeout(() => input?.focus(), 60);

    const check = () => {
      const val = (input.value || '').trim().toLowerCase();
      const ans = card.answer.toLowerCase();
      const correct = val === ans
        || ans.includes(val) && val.length >= 3
        || val.includes(ans);
      state.fillCorrect = correct;
      state.fillRevealed = true;
      if (correct) state.score.correct++;
      state.score.total++;
      render();
    };
    document.getElementById('check-btn').onclick = check;
    input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });

    document.getElementById('reveal-btn').onclick = () => {
      state.fillRevealed = true;
      state.fillCorrect = false;
      state.score.total++;
      render();
    };
  }

  const nextBtn = document.getElementById('next-btn');
  if (nextBtn) nextBtn.onclick = () => {
    state.fillRevealed = false;
    state.fillCorrect = false;
    if (i < qs.length - 1) { state.questionIndex++; render(); }
    else {
      saveProgress(state.topicId || 'exam', 'fill', state.score.correct, state.score.total);
      navigate('end');
    }
  };
}

// ─── END ──────────────────────────────────────────────────────
function renderEnd() {
  const { correct, total } = state.score;
  const pct = total > 0 ? Math.round((correct / total) * 100) : null;
  const isCards = state.questions.length > 0 && state.questions[0].front !== undefined;

  let emoji, message;
  if (isCards || pct === null) { emoji = '🃏'; message = 'SESSION COMPLETE'; }
  else if (pct >= 80) { emoji = '🎯'; message = 'EXCELLENT WORK'; }
  else if (pct >= 60) { emoji = '📈'; message = 'GOOD PROGRESS'; }
  else { emoji = '📚'; message = 'KEEP STUDYING'; }

  app.innerHTML = `
    <div class="app-header">
      <button class="back-btn" id="home-btn">⌂</button>
      <div class="header-title">RESULTS</div>
    </div>
    <div class="end-screen fade-up">
      <div class="end-emoji">${emoji}</div>
      ${pct !== null && !isCards ? `
        <div class="end-pct">${pct}%</div>
        <div class="end-score-label">${correct} OF ${total} CORRECT</div>` : ''}
      <div class="end-message">${message}</div>
      <div class="end-btns">
        <button class="btn btn-primary btn-full" id="retry-btn">TRY AGAIN</button>
        <button class="btn btn-full" id="topics-btn">BACK TO TOPICS</button>
        <button class="btn btn-full" id="home2-btn">HOME</button>
      </div>
    </div>`;

  document.getElementById('home-btn').onclick = () => navigate('home');
  document.getElementById('home2-btn').onclick = () => navigate('home');
  document.getElementById('topics-btn').onclick = () =>
    navigate('topic', { topicId: state.topicId, examMode: state.examMode });
  document.getElementById('retry-btn').onclick = () =>
    navigate('topic', { topicId: state.topicId, examMode: state.examMode });
}

// ─── Init ─────────────────────────────────────────────────────
async function init() {
  try {
    const res = await fetch('./data/questions.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    DATA = await res.json();
    if (!DATA.topics?.length) throw new Error('No topics found in data');
    render();
  } catch (err) {
    app.innerHTML = `
      <div class="state-msg">
        <div>FAILED TO LOAD REVISION DATA</div>
        <div class="state-code">${escape(err.message)}</div>
        <div class="state-code">Run: node bake-questions.mjs</div>
      </div>`;
  }
}

init();
