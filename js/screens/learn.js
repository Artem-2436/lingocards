// Раздел «Обучение»: короткие уроки по группам слов (теория порциями + мини-практика).
const screenLearn = {
  render(root, route) {
    if (route.name === 'lesson') return renderLesson(root, route.params.lessonId);
    return renderCourse(root);
  }
};

function renderCourse(root) {
  const defs = extras.lessonDefs();
  const prog = extras.courseProgress();
  const today = extras.today();
  const goal = extras.goal();
  if (!defs.length) {
    root.innerHTML = '<div class="empty"><div class="empty-emoji">🎓</div><div class="empty-title">Курс пока недоступен</div></div>';
    return;
  }

  const lessonsHtml = defs.map((l, i) => {
    const st = extras.lessonState(l.id);
    const status = st.done ? '<span class="chip chip-learned">Пройден</span>' : (st.step > 0 ? '<span class="chip chip-progress">В процессе</span>' : '<span class="chip chip-new">Не начат</span>');
    return '<a class="lesson-card" href="#/learn/' + encodeURIComponent(l.id) + '">' +
      '<span class="lesson-ico" aria-hidden="true">' + l.icon + '</span>' +
      '<span class="lesson-main">' +
        '<span class="lesson-title wrap-anywhere">' + (i + 1) + '. ' + app.esc(l.title) + '</span>' +
        '<span class="muted small">' + app.wordsLabel(l.words.length) + ' · теория и мини-практика</span>' +
      '</span>' + status + '</a>';
  }).join('');

  const next = prog.next;
  root.innerHTML =
    '<div class="page-head">' +
      '<h1>Обучение</h1>' +
      '<p class="page-sub">Короткий курс по словам встроенного набора. Теория маленькими порциями, потом мини-практика.</p>' +
    '</div>' +
    '<div class="stack" style="max-width:760px">' +
      '<section class="card stack">' +
        '<div class="row-between">' +
          '<div><div class="bold">Пройдено уроков: ' + prog.done + ' из ' + prog.total + '</div>' +
          '<div class="muted small">Цель на сегодня: ' + today.answers + ' из ' + goal + ' ответов</div></div>' +
          (next ? '<a class="btn btn-primary" href="#/learn/' + encodeURIComponent(next.id) + '">' + (prog.done || next.step > 0 ? 'Продолжить' : 'Начать') + ' →</a>' : '') +
        '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prog.pct + '"><div class="progress-bar success" style="width:' + prog.pct + '%"></div></div>' +
      '</section>' +

      '<section class="card stack">' +
        '<h2>Как готовиться к диктанту</h2>' +
        '<ol class="plan-list">' +
          '<li>Пройдите урок: 4 слова порциями и короткая практика.</li>' +
          '<li>Повторите слова в разделе «Карточки»: «Не знаю» отправляет слово в сложные.</li>' +
          '<li>Напишите «Диктант на время» в наборе или соберите свой тест во вкладке «Тесты».</li>' +
        '</ol>' +
      '</section>' +

      '<div class="section-head" style="margin-top:6px"><h2>Уроки</h2></div>' +
      '<div class="stack" style="gap:8px">' + lessonsHtml + '</div>' +
    '</div>';
}

function renderLesson(root, lessonId) {
  const def = extras.lessonDefs().find(l => l.id === lessonId);
  if (!def) {
    root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Урок не найден</div>' +
      '<a class="btn btn-primary" href="#/learn">К обучению</a></div>';
    return;
  }
  const set = app.getSet(def.setId);
  const pool = app.allWordsPool();
  const CHUNK = 4;
  const portions = [];
  for (let i = 0; i < def.words.length; i += CHUNK) portions.push(def.words.slice(i, i + CHUNK));

  // Мини-практика: 2 выбора, 1 ввод перевода, 1 на слух/транскрипция
  const practice = [];
  const pw = def.words;
  function makeChoice(w) {
    const seen = new Set([testTypes.norm(w.translation)]);
    const opts = [w.translation];
    const collect = list => list.forEach(x => {
      if (opts.length >= 4) return;
      const k = testTypes.norm(x.translation);
      if (seen.has(k)) return;
      seen.add(k); opts.push(x.translation);
    });
    collect(srs.shuffle(pw.filter(x => x.term !== w.term)));
    if (opts.length < 4) collect(srs.shuffle(pool.filter(x => x.term !== w.term)));
    return opts;
  }
  if (pw[0]) practice.push({ kind: 'choice', word: pw[0], options: srs.shuffle(makeChoice(pw[0])), answer: pw[0].translation });
  if (pw[1]) practice.push({ kind: 'input', word: pw[1], accept: testTypes.translationVariants(pw[1].translation) });
  if (pw[2]) practice.push({ kind: 'listen', word: pw[2], options: srs.shuffle(makeChoice(pw[2])), answer: pw[2].translation, withAudio: speech.canSpeak() });
  if (pw[3]) practice.push({ kind: 'choice', word: pw[3], options: srs.shuffle(makeChoice(pw[3])), answer: pw[3].translation });

  const totalSteps = portions.length + practice.length;
  let st = extras.lessonState(def.id);
  let step = Math.min(st.step || 0, totalSteps);
  let score = 0;
  let scoreTotal = 0;
  let answered = false;
  let finished = st.done && st.step >= totalSteps;

  function record(w, ok) {
    if (set) {
      srs.answer(state.progress, def.setId, w.term, ok, Date.now());
      storage.saveProgress(state.progress);
    }
    extras.addDaily('answers', 1);
    if (ok) { extras.addDaily('correct', 1); score++; }
    scoreTotal++;
  }

  function finishLesson() {
    extras.patchLesson(def.id, { step: totalSteps, done: true, score });
    extras.checkAchievements();
  }

  function speakBtn(term) {
    return '<button type="button" class="speak-btn speak-btn-sm" data-speak="' + app.esc(term) + '" aria-label="Произнести ' + app.esc(term) + '">🔊</button>';
  }

  function render() {
    let body = '';
    const inTheory = step < portions.length;

    if (finished) {
      const defs = extras.lessonDefs();
      const idx = defs.findIndex(l => l.id === def.id);
      const next = defs.slice(idx + 1).find(l => !extras.lessonState(l.id).done) || null;
      body =
        '<section class="card stack center">' +
          '<div class="result-emoji" aria-hidden="true">🎉</div>' +
          '<h2>Урок пройден!</h2>' +
          '<p class="muted">' + app.esc(def.title) + '</p>' +
          '<div class="row" style="justify-content:center">' +
            (next ? '<a class="btn btn-primary" href="#/learn/' + encodeURIComponent(next.id) + '">Следующий урок →</a>' : '<a class="btn btn-primary" href="#/tests">Собрать тест</a>') +
            '<a class="btn btn-secondary" href="#/learn">К курсу</a>' +
          '</div>' +
        '</section>';
    } else if (inTheory) {
      const part = portions[step];
      body =
        '<section class="card stack">' +
          '<div class="row-between"><span class="chip chip-accent">Теория · порция ' + (step + 1) + ' из ' + portions.length + '</span></div>' +
          (step === 0 ? '<p class="muted small">' + app.esc(def.intro) + '</p>' : '') +
          '<div class="stack" style="gap:10px">' +
            part.map(w =>
              '<div class="lesson-word">' +
                '<div class="row-between" style="align-items:flex-start">' +
                  '<div class="grow">' +
                    '<div class="word-term wrap-anywhere">' + app.esc(w.term) + (w.transcription ? ' <span class="word-tr">' + app.esc(w.transcription) + '</span>' : '') + '</div>' +
                    '<div class="word-trans wrap-anywhere">' + app.esc(w.translation) + '</div>' +
                    (w.example ? '<div class="word-ex wrap-anywhere">' + app.esc(w.example) + '</div>' : '') +
                  '</div>' +
                  speakBtn(w.term) +
                '</div>' +
              '</div>'
            ).join('') +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-big btn-block" data-next>Запомнил, дальше →</button>' +
        '</section>';
    } else {
      const q = practice[step - portions.length];
      const qNum = step - portions.length + 1;
      let qBody = '';
      if (q.kind === 'choice' || q.kind === 'listen') {
        const showWord = q.kind === 'choice';
        qBody =
          (showWord
            ? '<div class="choice-word"><span class="choice-term wrap-anywhere">' + app.esc(q.word.term) + '</span>' + speakBtn(q.word.term) + '</div>'
            : '<div class="choice-word"><span class="muted">Прослушайте слово и выберите перевод</span>' + speakBtn(q.word.term) + '</div>') +
          '<div class="choice-opts" role="group" aria-label="Варианты ответа">' +
            q.options.map((o, i) => '<button type="button" class="opt-btn" data-opt="' + i + '"' + (answered ? ' disabled' : '') + '><span class="opt-num" aria-hidden="true">' + (i + 1) + '</span><span class="wrap-anywhere">' + app.esc(o) + '</span></button>').join('') +
          '</div>' +
          '<div id="les-feedback" aria-live="polite"></div>';
      } else if (q.kind === 'input') {
        qBody =
          '<div class="dict-prompt"><span class="dict-label">Напишите перевод слова</span><span class="dict-translation wrap-anywhere">' + app.esc(q.word.term) + '</span>' + speakBtn(q.word.term) + '</div>' +
          '<form class="dict-form" id="les-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="les-input">Перевод по-русски</label>' +
            '<input class="input dict-input" id="les-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Перевод по-русски">' +
            '<button type="submit" class="btn btn-primary btn-big btn-block">Проверить</button>' +
          '</form>' +
          '<div id="les-feedback" aria-live="polite"></div>';
      }
      body =
        '<section class="card stack">' +
          '<div class="row-between"><span class="chip chip-progress">Мини-практика · вопрос ' + qNum + ' из ' + practice.length + '</span></div>' +
          qBody +
        '</section>';
    }

    root.innerHTML =
      '<div class="stack" style="max-width:640px;margin:0 auto">' +
        '<div class="row-between">' +
          '<a class="btn btn-ghost btn-sm" href="#/learn">← К курсу</a>' +
          '<span class="muted small wrap-anywhere">' + app.esc(def.icon + ' ' + def.title) + '</span>' +
        '</div>' +
        '<div class="progress" aria-hidden="true"><div class="progress-bar" style="width:' + (finished ? 100 : Math.round(step / totalSteps * 100)) + '%"></div></div>' +
        body +
      '</div>';

    if (!inTheory && !finished) {
      const input = root.querySelector('#les-input');
      const q = practice[step - portions.length];
      if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
      if (q.kind === 'listen' && q.withAudio && state.settings.autoSpeak && state.settings.speechEnabled) speech.speak(q.word.term);
    }
  }

  function next() {
    if (step >= totalSteps) return;
    step += 1;
    answered = false;
    if (step >= totalSteps) { finished = true; score = Math.min(score, scoreTotal); finishLesson(); }
    else extras.patchLesson(def.id, { step });
    render();
  }

  function answerChoice(idx) {
    if (answered) return;
    const q = practice[step - portions.length];
    const chosen = q.options[idx];
    if (chosen === undefined) return;
    answered = true;
    const ok = chosen === q.answer;
    record(q.word, ok);
    root.querySelectorAll('[data-opt]').forEach((btn, j) => {
      btn.disabled = true;
      if (q.options[j] === q.answer) btn.classList.add('is-correct');
      else if (j === idx) btn.classList.add('is-wrong');
      else btn.classList.add('is-dim');
    });
    const fb = root.querySelector('#les-feedback');
    if (fb) {
      fb.innerHTML = '<p class="bold" style="color:' + (ok ? 'var(--success)' : 'var(--danger)') + '">' + (ok ? '✓ Верно!' : '✗ Правильный перевод: ' + app.esc(q.answer)) + '</p>' +
        '<button type="button" class="btn btn-primary btn-big btn-block" data-next style="margin-top:8px">Дальше</button>';
      const btn = fb.querySelector('[data-next]');
      if (btn) btn.focus();
    }
  }

  function submitInput() {
    if (answered) return;
    const q = practice[step - portions.length];
    const input = root.querySelector('#les-input');
    if (!q || !input) return;
    const given = input.value.trim();
    if (!given) { input.focus(); return; }
    answered = true;
    const ok = q.accept.indexOf(testTypes.norm(given)) !== -1;
    record(q.word, ok);
    input.disabled = true;
    const formBtn = root.querySelector('#les-form button[type="submit"]');
    if (formBtn) formBtn.disabled = true;
    const fb = root.querySelector('#les-feedback');
    if (fb) {
      fb.innerHTML = '<p class="bold" style="color:' + (ok ? 'var(--success)' : 'var(--danger)') + '">' +
        (ok ? '✓ Верно!' : '✗ Правильно: ' + app.esc(q.word.translation)) + '</p>' +
        '<button type="button" class="btn btn-primary btn-big btn-block" data-next style="margin-top:8px">Дальше</button>';
      const btn = fb.querySelector('[data-next]');
      if (btn) btn.focus();
    }
  }

  function onClick(e) {
    const sp = e.target.closest('[data-speak]');
    if (sp) { app.speak(sp.getAttribute('data-speak')); return; }
    if (e.target.closest('[data-next]')) {
      if (!answered && !(step < portions.length)) return;
      next();
      return;
    }
    const opt = e.target.closest('[data-opt]');
    if (opt) answerChoice(Number(opt.getAttribute('data-opt')));
  }
  function onSubmit(e) {
    if (e.target && e.target.id === 'les-form') { e.preventDefault(); submitInput(); }
  }
  function onKey(e) {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, button, a')) return;
    if (e.key >= '1' && e.key <= '4' && step >= portions.length && !finished && !answered) {
      const q = practice[step - portions.length];
      if (q && (q.kind === 'choice' || q.kind === 'listen')) { e.preventDefault(); answerChoice(Number(e.key) - 1); }
    }
  }

  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('keydown', onKey);
  render();
  return () => {
    speech.cancel();
    root.removeEventListener('click', onClick);
    root.removeEventListener('submit', onSubmit);
    root.removeEventListener('keydown', onKey);
  };
}
