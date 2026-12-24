// Письменный диктант (и «Повторить ошибки»): ввод слова, проверка, разбор ошибок по буквам.
const modeDictation = {
  mount(ctx) {
    const { root, words, session } = ctx;
    const canSpeak = speech.canSpeak();
    let phase = 'answer';      // answer | correct | wrong
    let recorded = false;      // ответ по текущему слову уже записан в прогресс
    let builtFor = -1;
    let lastGiven = '';
    let timer = null;

    // Сравнение без учёта регистра, крайних пробелов и вида апострофа
    function normalize(s) {
      return String(s || '').trim().toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ');
    }

    function currentWord() { return words[session.index]; }

    function diffHtml(answer, given) {
      let out = '';
      const g = String(given || '');
      for (let i = 0; i < answer.length; i++) {
        const ch = answer.charAt(i);
        const same = g.charAt(i).toLowerCase() === ch.toLowerCase();
        out += '<span class="diff-char ' + (same ? 'ok' : 'bad') + '">' + app.esc(ch) + '</span>';
      }
      return out;
    }

    function render(focusInput) {
      const w = currentWord();
      if (!w) return;
      if (builtFor !== session.index) {
        builtFor = session.index;
        phase = 'answer';
        recorded = false;
        lastGiven = '';
        if (timer) { clearTimeout(timer); timer = null; }
      }
      ctx.counter(session.index + 1, words.length);
      ctx.progress(session.index / words.length);
      const listenOnly = !!session.listenOnly;
      let body = '';

      if (phase === 'answer') {
        body =
          '<form class="dict-form" id="dict-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="dict-input">Введите слово на изучаемом языке</label>' +
            '<input class="input dict-input" id="dict-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Напишите слово на изучаемом языке" value="">' +
            '<button type="submit" class="btn btn-primary btn-big btn-block">Проверить</button>' +
          '</form>' +
          '<div id="dict-feedback" aria-live="polite"></div>';
      } else if (phase === 'correct') {
        body =
          '<div class="feedback is-correct" role="status" aria-live="polite">' +
            '<div class="feedback-title">✓ Верно!</div>' +
            '<div class="feedback-answer">' + app.esc(w.term) +
              (w.transcription ? ' <span class="muted small">' + app.esc(w.transcription) + '</span>' : '') +
            '</div>' +
            (listenOnly ? '<div class="diff-line">Перевод: ' + app.esc(w.translation) + '</div>' : '') +
            (w.example ? '<div class="diff-line">' + app.esc(w.example) + '</div>' : '') +
          '</div>' +
          '<div class="dict-actions">' +
            '<button type="button" class="speak-btn speak-btn-sm" data-speak aria-label="Произнести слово">🔊</button>' +
            '<button type="button" class="btn btn-primary btn-big" data-act="next" data-autofocus>Дальше</button>' +
          '</div>';
      } else {
        body =
          '<div class="feedback is-wrong" role="status" aria-live="polite">' +
            '<div class="feedback-title">✗ Неверно</div>' +
            '<div class="diff-line">Правильный ответ:</div>' +
            '<div class="feedback-answer">' + diffHtml(w.term, lastGiven) + '</div>' +
            '<div class="diff-line">Вы написали: <span class="diff-typed">' + (lastGiven ? app.esc(lastGiven) : '—') + '</span></div>' +
            (w.transcription ? '<div class="diff-line">Транскрипция: ' + app.esc(w.transcription) + '</div>' : '') +
          '</div>' +
          '<div class="dict-actions">' +
            '<button type="button" class="speak-btn speak-btn-sm" data-speak aria-label="Произнести слово">🔊</button>' +
            '<button type="button" class="btn btn-secondary btn-big" data-act="retry">Ещё раз</button>' +
            '<button type="button" class="btn btn-primary btn-big" data-act="next" data-autofocus>Дальше</button>' +
          '</div>';
      }

      root.innerHTML =
        '<div class="stack">' +
          '<div class="listen-toggle">' +
            '<label class="switch">' +
              '<input type="checkbox" id="dict-listen"' + (listenOnly ? ' checked' : '') + (canSpeak ? '' : ' disabled') + '>' +
              '<span class="switch-track"></span>' +
              '<span class="switch-label">Только на слух</span>' +
            '</label>' +
            (!canSpeak ? '<span class="hint">' + app.esc(i18n.t('msg.noSpeech')) + '</span>' : '') +
          '</div>' +
          '<div class="dict-prompt">' +
            '<span class="dict-label">' + (listenOnly ? 'Напишите слово, которое слышите' : 'Перевод') + '</span>' +
            (listenOnly ? '' : '<span class="dict-translation wrap-anywhere">' + app.esc(w.translation) + '</span>') +
            '<button type="button" class="speak-btn" data-speak aria-label="Произнести слово">🔊</button>' +
          '</div>' +
          body +
        '</div>';

      if (focusInput && phase === 'answer') {
        const input = root.querySelector('#dict-input');
        if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
      }
    }

    function goNext() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (session.index >= words.length - 1) { ctx.finish(); return; }
      session.index += 1;
      ctx.save();
      render(true);
    }

    function submit() {
      if (phase !== 'answer') return;
      const input = root.querySelector('#dict-input');
      if (!input) return;
      const given = input.value.trim();
      if (!given) { input.focus(); return; }
      const w = currentWord();
      const ok = normalize(given) === normalize(w.term);
      lastGiven = given;
      if (!recorded) {
        recorded = true;
        ctx.record(w.term, given, ok);
        if (ok) speakAnswer(w.term);
      } else if (ok) {
        speakAnswer(w.term);
      }
      phase = ok ? 'correct' : 'wrong';
      render(false);
      const acts = root.querySelector('.dict-actions');
      const autoBtn = acts ? acts.querySelector('[data-act="next"]') : null;
      if (ok && state.settings.autoNext) {
        timer = setTimeout(goNext, 900);
        if (autoBtn) autoBtn.focus();
      } else if (autoBtn) {
        autoBtn.focus();
      }
    }

    function speakAnswer(term) {
      if (state.settings.autoSpeak && state.settings.speechEnabled && speech.canSpeak()) speech.speak(term);
    }

    function retry() {
      if (phase !== 'wrong') return;
      phase = 'answer';
      render(true);
    }

    function onClick(e) {
      const sp = e.target.closest('[data-speak]');
      if (sp) {
        const w = currentWord();
        if (w) ctx.speak(w.term);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.getAttribute('data-act');
      if (a === 'next') goNext();
      else if (a === 'retry') retry();
    }

    function onSubmit(e) {
      if (e.target && e.target.id === 'dict-form') {
        e.preventDefault();
        submit();
      }
    }

    function onChange(e) {
      if (e.target && e.target.id === 'dict-listen') {
        session.listenOnly = !!e.target.checked;
        ctx.save();
        const w = currentWord();
        if (session.listenOnly && w && speech.canSpeak()) speech.speak(w.term);
        render(phase === 'answer');
      }
    }

    function onKey(e) {
      if (document.getElementById('modal-root').firstChild) return;
      if (e.key !== 'Enter') return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, button, a')) return;
      if (phase === 'correct' || phase === 'wrong') {
        e.preventDefault();
        goNext();
      }
    }

    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    ctx.save();
    render(true);

    return {
      destroy() {
        if (timer) clearTimeout(timer);
        document.removeEventListener('keydown', onKey);
      }
    };
  }
};
