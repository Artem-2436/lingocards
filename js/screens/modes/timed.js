// Режим «Диктант на время»: 20 случайных слов, таймер 5:00, оценка 2–5, ответы без подсказок до конца.
const modeTimed = {
  mount(ctx) {
    const { root, words, session } = ctx;
    if (!session.deadline) {
      session.timeLimit = 5 * 60 * 1000;
      session.deadline = (session.startedAt || Date.now()) + session.timeLimit;
    }
    let tick = null;
    let finished = false;
    let builtFor = -1;

    function normalize(s) {
      return String(s || '').trim().toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ');
    }
    function remaining() { return Math.max(0, session.deadline - Date.now()); }
    function currentWord() { return words[session.index]; }

    function updateTimer() {
      const ms = remaining();
      const el = root.querySelector('#timer-value');
      const box = root.querySelector('#timer');
      if (el) el.textContent = app.fmtClock(ms);
      if (box) box.classList.toggle('is-danger', ms < 30000);
      if (ms <= 0) finish(true);
    }

    function render(focusInput) {
      const w = currentWord();
      if (!w) return;
      builtFor = session.index;
      ctx.counter(session.index + 1, words.length);
      ctx.progress(session.index / words.length);
      root.innerHTML =
        '<div class="stack">' +
          '<div class="timer" id="timer" role="timer" aria-label="Осталось времени">' +
            '<span aria-hidden="true">⏱</span><span id="timer-value">' + app.fmtClock(remaining()) + '</span>' +
          '</div>' +
          '<div class="dict-prompt">' +
            '<span class="dict-label">Перевод</span>' +
            '<span class="dict-translation wrap-anywhere">' + app.esc(w.translation) + '</span>' +
            '<button type="button" class="speak-btn" data-speak aria-label="Произнести слово">🔊</button>' +
          '</div>' +
          '<form class="dict-form" id="timed-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="timed-input">Введите слово и нажмите Enter</label>' +
            '<input class="input dict-input" id="timed-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Слово и Enter" value="">' +
            '<button type="submit" class="btn btn-primary btn-big btn-block">Дальше →</button>' +
          '</form>' +
          '<p class="muted center small">Enter записывает ответ и открывает следующее слово. Правильные ответы будут видны в конце.</p>' +
        '</div>';
      updateTimer();
      if (focusInput) {
        const input = root.querySelector('#timed-input');
        if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
      }
    }

    function submitWord() {
      if (finished) return;
      const input = root.querySelector('#timed-input');
      if (!input) return;
      const w = currentWord();
      if (!w) return;
      const given = input.value.trim();
      const ok = given !== '' && normalize(given) === normalize(w.term);
      ctx.record(w.term, given, ok);
      if (session.index >= words.length - 1) {
        finish(false);
        return;
      }
      session.index += 1;
      ctx.save();
      render(true);
    }

    function finish(timeUp) {
      if (finished) return;
      finished = true;
      if (tick) { clearInterval(tick); tick = null; }
      if (timeUp) {
        // Неотвеченные слова считаются ошибками
        const answered = new Set(session.answers.map(a => a.term));
        words.forEach(w => {
          if (!answered.has(w.term)) {
            ctx.record(w.term, '', false);
            answered.add(w.term);
          }
        });
        storage.flushProgress();
        app.toast(i18n.t('msg.timeUp'), 3000);
      }
      ctx.finish({ timeUp: !!timeUp });
    }

    function onClick(e) {
      if (e.target.closest('[data-speak]')) {
        const w = currentWord();
        if (w) ctx.speak(w.term);
      }
    }
    function onSubmit(e) {
      if (e.target && e.target.id === 'timed-form') {
        e.preventDefault();
        submitWord();
      }
    }

    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    tick = setInterval(updateTimer, 250);
    ctx.save();
    render(true);

    return {
      destroy() {
        if (tick) clearInterval(tick);
      }
    };
  }
};
