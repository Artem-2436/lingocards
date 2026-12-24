// Прохождение теста: вопросы всех 10 типов, таймер для «Диктанта на время», разбор ошибок.
const screenTestRun = {
  render(root, route) {
    const test = extras.getTest(route.params.id);
    if (!test || !test.blocks.length) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Тест не найден</div><a class="btn btn-primary" href="#/tests">К тестам</a></div>';
      return;
    }
    const assignmentId = (route && route.query && route.query.a) || '';
    const pool = app.allWordsPool();
    const questions = [];
    test.blocks.forEach((b, bi) => {
      testTypes.build(b, pool).forEach(q => {
        q.blockIndex = bi;
        q.sourceSetId = b.sourceSetId || test.sourceSetId || '';
        q.timeLimit = b.type === 'timed' ? (b.timeLimit || 60) : 0;
        questions.push(q);
      });
    });
    if (!questions.length) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">В тесте нет вопросов</div>' +
        '<p class="small">Проверьте блоки: в них должны быть слова.</p><a class="btn btn-primary" href="#/tests">К тестам</a></div>';
      return;
    }

    const startedAt = Date.now();
    const answers = [];           // {qi, type, term, translation, given, correct, expected}
    const deadliners = {};        // blockIndex -> timestamp
    const blockTimeUp = {};
    let idx = 0;
    let finished = false;
    const vs = { answered: false, feedback: null, letterPick: [], orderPick: [], matchState: null, wrongFlash: null, isLast: false };
    let autoTimer = null;
    let clockTimer = null;
    const startedBlocks = {};

    function cur() { return questions[idx]; }

    function expectedOf(q) {
      if (q.type === 'choice4' || q.type === 'listening') return q.answer;
      if (q.type === 'typing' || q.type === 'timed') return q.word.translation;
      if (q.type === 'listenwrite') return q.word.term;
      if (q.type === 'transcription') return q.answer;
      if (q.type === 'truefalse') return q.isTrue ? 'Верно' : 'Неверно';
      if (q.type === 'gap' || q.type === 'letters') return q.word.term;
      if (q.type === 'order') return q.answerTokens.join(' ');
      if (q.type === 'match') return 'Все пары верно';
      return '';
    }

    function timedBlock(bi) {
      const q = questions.find(x => x.blockIndex === bi);
      return q && q.timeLimit > 0;
    }
    function ensureDeadline(bi) {
      if (!timedBlock(bi)) return;
      if (!deadliners[bi]) deadliners[bi] = Date.now() + questions.find(x => x.blockIndex === bi).timeLimit * 1000;
    }
    function clockLeft() {
      const q = cur();
      if (!q) return 0;
      if (!timedBlock(q.blockIndex)) return 0;
      ensureDeadline(q.blockIndex);
      return Math.max(0, deadliners[q.blockIndex] - Date.now());
    }
    function clockText() {
      const q = cur();
      if (!q || !timedBlock(q.blockIndex)) return '';
      return '⏱ ' + app.fmtClock(clockLeft());
    }

    /* ---------- Запись ответа ---------- */
    function recordSrs(q, term, correct) {
      const setId = q.sourceSetId;
      if (setId && app.getSet(setId)) {
        srs.answer(state.progress, setId, term, correct, Date.now());
        storage.saveProgress(state.progress);
      }
      extras.addDaily('answers', 1);
      if (correct) extras.addDaily('correct', 1);
      if (!correct && setId && app.getSet(setId)) extras.setCard(setId, term, 'difficult', true);
    }

    function pushAnswer(q, given, correct) {
      answers.push({
        qi: idx, type: q.type, term: q.word ? q.word.term : '', translation: q.word ? q.word.translation : '',
        given: given == null ? '' : String(given), correct: !!correct, expected: expectedOf(q)
      });
      recordSrs(q, q.word.term, correct);
    }

    function submit(given, correct) {
      if (vs.answered || finished) return;
      const q = cur();
      if (!q) return;
      if (q.type === 'match') return;
      vs.answered = true;
      pushAnswer(q, given, correct);
      vs.feedback = { correct: !!correct, expected: expectedOf(q) };
      if (q.type === 'timed') {
        autoTimer = setTimeout(() => { autoTimer = null; next(); }, 550);
      }
      paint();
    }

    /* ---------- Переходы ---------- */
    function next() {
      if (finished) return;
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      idx += 1;
      vs.answered = false;
      vs.feedback = null;
      vs.letterPick = [];
      vs.orderPick = [];
      vs.matchState = null;
      if (idx >= questions.length) { finish(false); return; }
      ensureDeadline(cur().blockIndex);
      paint();
    }

    function handleTimeUp(bi) {
      if (!timedBlock(bi) || blockTimeUp[bi]) return;
      const q = cur();
      if (!q || q.blockIndex !== bi) return;
      blockTimeUp[bi] = true;
      // Оставшиеся вопросы блока засчитываем как пропущенные
      for (let i = idx; i < questions.length && questions[i].blockIndex === bi; i++) {
        const x = questions[i];
        if (i === idx && vs.answered) continue;
        answers.push({ qi: i, type: x.type, term: x.word ? x.word.term : '', translation: x.word ? x.word.translation : '', given: '—', correct: false, expected: expectedOf(x), timeUp: true });
        extras.addDaily('answers', 1);
      }
      let n = idx + 1;
      while (n < questions.length && questions[n].blockIndex === bi) n++;
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      idx = n;
      vs.answered = false;
      vs.feedback = null;
      vs.letterPick = [];
      vs.orderPick = [];
      vs.matchState = null;
      if (idx >= questions.length) { finish(true); return; }
      ensureDeadline(cur().blockIndex);
      app.toast('Время вышло!', 1800);
      paint();
    }

    function finish(timeUp) {
      if (finished) return;
      finished = true;
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
      speech.cancel();
      const total = questions.length;
      const correct = answers.filter(a => a.correct).length;
      const byBlock = {};
      questions.forEach((q, i) => {
        const bi = q.blockIndex;
        if (!byBlock[bi]) byBlock[bi] = { type: q.type, total: 0, correct: 0, timeUp: false };
        byBlock[bi].total += 1;
      });
      answers.forEach(a => {
        const bi = questions[a.qi] ? questions[a.qi].blockIndex : 0;
        if (byBlock[bi] && a.correct) byBlock[bi].correct += 1;
      });
      const blocks = test.blocks.map((b, bi) => ({
        type: b.type, total: byBlock[bi] ? byBlock[bi].total : 0,
        correct: byBlock[bi] ? byBlock[bi].correct : 0, timeUp: !!blockTimeUp[bi]
      })).filter(b => b.total > 0);
      const errors = answers.filter(a => !a.correct).map(a => ({ type: a.type, term: a.term, translation: a.translation, given: a.given, expected: a.expected }));
      const pct = total ? Math.round(correct / total * 100) : 0;
      const attempt = {
        id: model.uid('att'),
        testId: test.id, testTitle: test.title,
        startedAt, finishedAt: Date.now(),
        total, correct, pct, timeUp: !!timeUp || Object.keys(blockTimeUp).length > 0,
        blocks, errors, answers
      };
      storage.flushProgress();
      extras.addAttempt(attempt);
      extras.addDaily('tests', 1);
      extras.checkAchievements();
      if (assignmentId && typeof classApi !== 'undefined' && classApi.submitTest) classApi.submitTest(assignmentId, attempt);
      router.navigate('/test-result/' + encodeURIComponent(attempt.id));
    }

    /* ---------- Отрисовка вопроса ---------- */
    function paint() {
      const q = cur();
      if (!q) return;
      ensureDeadline(q.blockIndex);
      vs.isLast = idx >= questions.length - 1;
      const top = testRunView.topHtml({
        title: test.title,
        label: (assignmentId ? 'Задание класса · ' : '') + testTypes.icon(q.type) + ' ' + testTypes.title(q.type),
        cur: Math.min(idx + 1, questions.length), total: questions.length,
        pct: Math.round(idx / questions.length * 100), clock: clockText()
      });
      root.innerHTML =
        '<section class="train" aria-label="Прохождение теста">' +
          top +
          '<div id="tr-body" class="card stack">' +
            testRunView.questionHtml(vs, q) +
            testRunView.feedbackHtml(vs) +
          '</div>' +
        '</section>';

      const exit = root.querySelector('#tr-exit');
      if (exit) exit.addEventListener('click', askExit);
      const nextBtn = root.querySelector('#tr-next');
      if (nextBtn) { nextBtn.addEventListener('click', next); try { nextBtn.focus({ preventScroll: true }); } catch (e) { nextBtn.focus(); } }

      const body = root.querySelector('#tr-body');
      if (q.type === 'choice4' || q.type === 'listening' || q.type === 'transcription') {
        body.addEventListener('click', e => {
          const b = e.target.closest('[data-opt]');
          if (!b || vs.answered) return;
          const oi = Number(b.getAttribute('data-opt'));
          const ok = q.options[oi] === q.answer;
          const all = body.querySelectorAll('[data-opt]');
          vs.answered = true;
          pushAnswer(q, q.options[oi], ok);
          vs.feedback = { correct: ok, expected: expectedOf(q) };
          all.forEach((x, j) => {
            x.disabled = true;
            if (q.options[j] === q.answer) x.classList.add('is-correct');
            else if (j === oi) x.classList.add('is-wrong');
            else x.classList.add('is-dim');
          });
          // Заменяем блок обратной связи, не перерисовывая отмеченные варианты
          const oldFb = body.querySelector('#tr-feedback');
          if (oldFb) oldFb.remove();
          body.insertAdjacentHTML('beforeend', testRunView.feedbackHtml(vs));
          const nb = body.querySelector('#tr-next');
          if (nb) { nb.addEventListener('click', next); try { nb.focus({ preventScroll: true }); } catch (e) { nb.focus(); } }
        });
        if (q.type === 'listening' && state.settings.autoSpeak && state.settings.speechEnabled) app.speak(q.word.term);
      }
      const form = root.querySelector('#tr-form');
      if (form) {
        form.addEventListener('submit', e => {
          e.preventDefault();
          if (vs.answered) return;
          const input = form.querySelector('#tr-input');
          if (!input) return;
          const given = input.value.trim();
          if (!given) { input.focus(); return; }
          input.disabled = true;
          const ok = testTypes.norm(given) === testTypes.norm(q.word.term);
          vs.answered = true;
          pushAnswer(q, given, ok);
          vs.feedback = { correct: ok, expected: expectedOf(q) };
          const btn = form.querySelector('button[type="submit"]');
          if (btn) btn.disabled = true;
          form.insertAdjacentHTML('afterend', testRunView.feedbackHtml(vs));
          const nb = root.querySelector('#tr-next');
          if (nb) { nb.addEventListener('click', next); try { nb.focus({ preventScroll: true }); } catch (e2) { nb.focus(); } }
        });
        const input = form.querySelector('#tr-input');
        if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
        if (q.type === 'listenwrite' && state.settings.autoSpeak && state.settings.speechEnabled) app.speak(q.word.term);
      }
      if (q.type === 'listenwrite') {
        body.addEventListener('click', e => {
          const sp = e.target.closest('[data-speak]');
          if (sp) app.speak(sp.getAttribute('data-speak'), true);
        });
      }
      if (q.type === 'truefalse') {
        body.addEventListener('click', e => {
          const b = e.target.closest('[data-tf]');
          if (!b || vs.answered) return;
          submit(b.getAttribute('data-tf') === '1' ? 'Верно' : 'Неверно', (b.getAttribute('data-tf') === '1') === q.isTrue);
        });
      }
      if (q.type === 'letters') {
        body.addEventListener('click', e => {
          if (vs.answered) return;
          const l = e.target.closest('[data-letter]');
          if (l && !l.disabled) {
            vs.letterPick.push(Number(l.getAttribute('data-letter')));
            if (vs.feedback) { vs.feedback = null; }
            paint();
            return;
          }
          const u = e.target.closest('[data-unletter]');
          if (u) { vs.letterPick.splice(Number(u.getAttribute('data-unletter')), 1); paint(); return; }
          if (e.target.closest('#tr-letters-clear')) { vs.letterPick = []; paint(); return; }
          if (e.target.closest('#tr-letters-ok') && vs.letterPick.length === q.letters.length) {
            const given = vs.letterPick.map(i => q.letters[i]).join('');
            const ok = testTypes.norm(given).replace(/\s+/g, '') === testTypes.norm(q.word.term).replace(/\s+/g, '');
            submit(given, ok);
          }
        });
      }
      if (q.type === 'order') {
        body.addEventListener('click', e => {
          if (vs.answered) return;
          const l = e.target.closest('[data-order]');
          if (l && !l.disabled) { vs.orderPick.push(Number(l.getAttribute('data-order'))); paint(); return; }
          const u = e.target.closest('[data-unorder]');
          if (u) { vs.orderPick.splice(Number(u.getAttribute('data-unorder')), 1); paint(); return; }
          if (e.target.closest('#tr-order-clear')) { vs.orderPick = []; paint(); return; }
          if (e.target.closest('#tr-order-ok') && vs.orderPick.length) {
            const picked = vs.orderPick.map(i => q.tokens[i]);
            const ok = picked.join(' ').toLowerCase() === q.answerTokens.join(' ').toLowerCase();
            submit(picked.join(' '), ok);
          }
        });
      }
      if (q.type === 'match') {
        if (!vs.matchState) {
          vs.matchState = {
            pairs: q.pairs.slice(),
            rights: srs.shuffle(q.pairs.map(p => ({ term: p.term, translation: p.translation }))),
            matched: new Set(), selected: null, wrong: []
          };
        }
        body.addEventListener('click', e => {
          if (vs.answered) return;
          const st = vs.matchState;
          const l = e.target.closest('[data-mleft]');
          if (l && !l.disabled) {
            const p = st.pairs[Number(l.getAttribute('data-mleft'))];
            st.selected = (st.selected === p.term) ? null : p.term;
            paint();
            return;
          }
          const r = e.target.closest('[data-mright]');
          if (r && !r.disabled) {
            if (!st.selected) { app.toast('Сначала выберите английское слово'); return; }
            const ri = Number(r.getAttribute('data-mright'));
            const right = st.rights[ri];
            const pair = st.pairs.find(p => p.term === st.selected);
            if (right.term === st.selected) {
              st.matched.add(st.selected);
              st.selected = null;
              recordSrs(q, pair.term, true);
              if (st.matched.size === st.pairs.length) {
                vs.answered = true;
                answers.push({
                  qi: idx, type: q.type, term: q.pairs.map(p => p.term).join(', '), translation: '',
                  given: st.wrong.length ? st.wrong.join('; ') : 'все пары верно', correct: st.wrong.length === 0, expected: 'Все пары верно'
                });
                vs.feedback = { correct: st.wrong.length === 0, expected: expectedOf(q) };
                if (vs.feedback.correct) extras.addDaily('correct', 1); else {}
                paint();
              } else paint();
            } else {
              st.wrong.push(pair.term + ' → ' + right.translation);
              recordSrs(q, pair.term, false);
              st.selected = null;
              vs.wrongFlash = ri;
              paint();
              setTimeout(() => { vs.wrongFlash = null; if (cur() === q && vs.matchState) paint(); }, 450);
            }
          }
        });
      }
    }

    function askExit() {
      if (finished) return;
      app.confirm({ title: 'Выйти из теста?', text: 'Ответы не сохранятся, результат не попадёт в историю.', okText: 'Выйти', cancelText: 'Остаться', danger: true }).then(ok => {
        if (!ok) return;
        finished = true;
        if (autoTimer) clearTimeout(autoTimer);
        if (clockTimer) clearInterval(clockTimer);
        speech.cancel();
        router.navigate('/tests');
      });
    }

    function onKey(e) {
      if (finished) return;
      if (document.getElementById('modal-root').firstChild) return;
      const t = e.target;
      const inField = t && t.closest && t.closest('input, textarea, select');
      const q = cur();
      if (!q || !q.options || vs.answered || inField) return;
      if (e.key >= '1' && e.key <= '4' && (q.type === 'choice4' || q.type === 'listening' || q.type === 'transcription')) {
        const oi = Number(e.key) - 1;
        if (oi >= q.options.length) return;
        const b = root.querySelector('[data-opt="' + oi + '"]');
        if (b) { e.preventDefault(); b.click(); }
      }
    }

    clockTimer = setInterval(() => {
      if (finished) return;
      const q = cur();
      if (!q) return;
      if (timedBlock(q.blockIndex)) {
        const left = clockLeft();
        const el = root.querySelector('#tr-clock');
        if (el) el.textContent = '⏱ ' + app.fmtClock(left);
        if (left <= 0) handleTimeUp(q.blockIndex);
      }
    }, 250);
    document.addEventListener('keydown', onKey);

    ensureDeadline(cur().blockIndex);
    paint();

    return () => {
      finished = true;
      if (autoTimer) clearTimeout(autoTimer);
      if (clockTimer) clearInterval(clockTimer);
      speech.cancel();
      document.removeEventListener('keydown', onKey);
    };
  }
};
