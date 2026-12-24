// Режим «Диктант на слух»: сайт читает слово или фразу вслух на языке обучения, слово не показывается.
const modeListen = {
  mount(ctx) {
    const { root, words, session } = ctx;
    const canSpeak = speech.canSpeak();
    let phase = 'answer';      // answer | correct | wrong
    let recorded = false;
    let builtFor = -1;
    let lastGiven = '';
    let timer = null;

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

    function say(force) {
      const w = currentWord();
      if (!w) return;
      if (!canSpeak) { ctx.speak(w.term); return; }
      if (force) state.settings.speechEnabled = true;
      if (!state.settings.speechEnabled) {
        app.toast('Озвучка выключена в настройках');
        return;
      }
      speech.speak(w.term);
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
      let body = '';

      if (phase === 'answer') {
        body =
          '<form class="dict-form" id="listen-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="listen-input">Напишите слово или фразу на изучаемом языке</label>' +
            '<input class="input dict-input" id="listen-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Напишите, что слышите" value="">' +
            '<button type="submit" class="btn btn-primary btn-big btn-block">Проверить</button>' +
          '</form>' +
          '<div id="listen-feedback" aria-live="polite"></div>';
      } else if (phase === 'correct') {
        body =
          '<div class="feedback is-correct" role="status" aria-live="polite">' +
            '<div class="feedback-title">✓ Верно!</div>' +
            '<div class="feedback-answer wrap-anywhere">' + app.esc(w.term) +
              (w.transcription ? ' <span class="muted small">' + app.esc(w.transcription) + '</span>' : '') +
            '</div>' +
            '<div class="diff-line">Перевод: ' + app.esc(w.translation) + '</div>' +
            (w.example ? '<div class="diff-line">' + app.esc(w.example) + '</div>' : '') +
          '</div>' +
          '<div class="dict-actions">' +
            '<button type="button" class="speak-btn speak-btn-sm" data-speak aria-label="Произнести ещё раз">🔊</button>' +
            '<button type="button" class="btn btn-primary btn-big" data-act="next" data-autofocus>Дальше</button>' +
          '</div>';
      } else {
        body =
          '<div class="feedback is-wrong" role="status" aria-live="polite">' +
            '<div class="feedback-title">✗ Неверно</div>' +
            '<div class="diff-line">Правильный ответ:</div>' +
            '<div class="feedback-answer">' + diffHtml(w.term, lastGiven) + '</div>' +
            '<div class="diff-line">Вы написали: <span class="diff-typed">' + (lastGiven ? app.esc(lastGiven) : '—') + '</span></div>' +
            '<div class="diff-line">Перевод: ' + app.esc(w.translation) + '</div>' +
          '</div>' +
          '<div class="dict-actions">' +
            '<button type="button" class="speak-btn speak-btn-sm" data-speak aria-label="Произнести ещё раз">🔊</button>' +
            '<button type="button" class="btn btn-secondary btn-big" data-act="retry">Ещё раз</button>' +
            '<button type="button" class="btn btn-primary btn-big" data-act="next" data-autofocus>Дальше</button>' +
          '</div>';
      }

      root.innerHTML =
        '<div class="stack">' +
          '<div class="dict-prompt listen-prompt">' +
            '<span class="dict-label">Диктант на слух</span>' +
            '<button type="button" class="speak-btn listen-big" data-speak aria-label="Прослушать слово или фразу">🔊</button>' +
            '<span class="muted small">' + (canSpeak ? 'Нажмите 🔊, чтобы услышать слово или фразу. Слово не показывается.' : app.esc(i18n.t('msg.noSpeech')) + ' Ответ можно проверить без озвучки.') + '</span>' +
          '</div>' +
          body +
        '</div>';

      if (focusInput && phase === 'answer') {
        const input = root.querySelector('#listen-input');
        if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
      }
    }

    function goNext() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (session.index >= words.length - 1) { ctx.finish(); return; }
      session.index += 1;
      ctx.save();
      render(true);
      if (state.settings.autoSpeak && state.settings.speechEnabled) say(false);
    }

    function submit() {
      if (phase !== 'answer') return;
      const input = root.querySelector('#listen-input');
      if (!input) return;
      const given = input.value.trim();
      if (!given) { input.focus(); return; }
      const w = currentWord();
      const ok = normalize(given) === normalize(w.term);
      lastGiven = given;
      if (!recorded) {
        recorded = true;
        ctx.record(w.term, given, ok);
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

    function retry() {
      if (phase !== 'wrong') return;
      phase = 'answer';
      render(true);
    }

    function onClick(e) {
      if (e.target.closest('[data-speak]')) { say(true); return; }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.getAttribute('data-act');
      if (a === 'next') goNext();
      else if (a === 'retry') retry();
    }
    function onSubmit(e) {
      if (e.target && e.target.id === 'listen-form') {
        e.preventDefault();
        submit();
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
    document.addEventListener('keydown', onKey);
    ctx.save();
    render(true);
    if (state.settings.autoSpeak && state.settings.speechEnabled) say(false);

    return {
      destroy() {
        if (timer) clearTimeout(timer);
        document.removeEventListener('keydown', onKey);
      }
    };
  }
};
