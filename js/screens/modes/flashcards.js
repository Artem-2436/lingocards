// Режим «Карточки»: 3D-переворот, «Знаю» / «Не знаю» / «Показать ответ», стрелки, свайп.
const modeFlashcards = {
  mount(ctx) {
    const { root, words, session } = ctx;
    let flipped = false;
    let released = false;   // текущая карточка уже оценена
    let touchX = 0, touchY = 0;

    function currentWord() { return words[session.index]; }
    function curSetId() { return ctx.setId || session.setId; }

    function actionsHtml() {
      if (released) {
        return '<button type="button" class="btn btn-primary btn-big" style="grid-column: 1 / -1" data-act="next">Дальше</button>';
      }
      return '<button type="button" class="btn btn-secondary" data-act="dont">Не знаю</button>' +
        '<button type="button" class="btn btn-secondary" data-act="show">Показать ответ</button>' +
        '<button type="button" class="btn btn-primary" data-act="know">Знаю</button>';
    }

    function render() {
      const w = currentWord();
      if (!w) return;
      ctx.counter(session.index + 1, words.length);
      ctx.progress(session.index / words.length);
      const mark = extras.getCard(curSetId(), w.term);
      const box = app.getProgress(curSetId(), w.term).box || 0;
      root.innerHTML =
        '<div class="stack">' +
          '<div class="fc-card' + (flipped ? ' is-flipped' : '') + '" id="fc-card" role="button" tabindex="0" aria-label="Карточка слова. Нажмите, чтобы перевернуть">' +
            '<div class="fc-inner">' +
              '<div class="fc-face fc-front">' +
                '<span class="fc-term wrap-anywhere">' + app.esc(w.term) + '</span>' +
                '<button type="button" class="speak-btn" data-speak aria-label="Произнести слово ' + app.esc(w.term) + '">🔊</button>' +
                '<div class="fc-marks">' +
                  '<button type="button" class="fc-mark' + (mark.favorite ? ' is-on' : '') + '" data-mark="favorite" aria-pressed="' + (mark.favorite ? 'true' : 'false') + '" aria-label="В избранное" title="В избранное">' + (mark.favorite ? '★' : '☆') + '</button>' +
                  '<button type="button" class="fc-mark' + (mark.difficult ? ' is-on' : '') + '" data-mark="difficult" aria-pressed="' + (mark.difficult ? 'true' : 'false') + '" aria-label="Сложное слово" title="Сложное слово">🔥</button>' +
                '</div>' +
                '<span class="fc-hint">Нажмите на карточку, чтобы увидеть перевод</span>' +
                '<span class="fc-box">' + (session.mode === 'review' ? '🔁 Повторение по коробкам · ' : '') + 'Коробка ' + box + ' из 5</span>' +
              '</div>' +
              '<div class="fc-face fc-back">' +
                '<span class="fc-trans wrap-anywhere">' + app.esc(w.translation) + '</span>' +
                (w.transcription ? '<span class="fc-tr">' + app.esc(w.transcription) + '</span>' : '') +
                (w.example ? '<span class="fc-ex">' + app.esc(w.example) + '</span>' : '') +
                '<button type="button" class="speak-btn" data-speak aria-label="Произнести слово ' + app.esc(w.term) + '">🔊</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="fc-actions" id="fc-actions">' + actionsHtml() + '</div>' +
          '<p class="muted center small">← → листают карточки, пробел или Enter переворачивают</p>' +
        '</div>';
    }

    function toggleFlip() {
      flipped = !flipped;
      const card = root.querySelector('#fc-card');
      if (card) card.classList.toggle('is-flipped', flipped);
    }

    function goNext() {
      if (session.index >= words.length - 1) { ctx.finish(); return; }
      session.index += 1;
      flipped = false;
      released = false;
      ctx.save();
      render();
    }

    function goPrev() {
      if (session.index <= 0) return;
      session.index -= 1;
      flipped = false;
      released = false;
      ctx.save();
      render();
    }

    function onClick(e) {
      const mk = e.target.closest('[data-mark]');
      if (mk) {
        e.stopPropagation();
        const w = currentWord();
        if (!w) return;
        const kind = mk.getAttribute('data-mark');
        const c = extras.setCard(curSetId(), w.term, kind);
        const on = kind === 'favorite' ? c.favorite : c.difficult;
        mk.classList.toggle('is-on', !!on);
        mk.setAttribute('aria-pressed', on ? 'true' : 'false');
        mk.textContent = kind === 'favorite' ? (on ? '★' : '☆') : '🔥';
        app.toast(kind === 'favorite' ? (on ? 'Добавлено в избранное' : 'Убрано из избранного') : (on ? 'Добавлено в сложные' : 'Убрано из сложных'));
        return;
      }
      const sp = e.target.closest('[data-speak]');
      if (sp) {
        e.stopPropagation();
        const w = currentWord();
        if (w) ctx.speak(w.term);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.getAttribute('data-act');
        const w = currentWord();
        if (!w) return;
        if (a === 'show') {
          if (!flipped) toggleFlip();
        } else if (a === 'know') {
          if (!released) { ctx.record(w.term, 'знаю', true); released = true; }
          goNext();
        } else if (a === 'dont') {
          if (!released) {
            ctx.record(w.term, 'не знаю', false);
            released = true;
            flipped = true;
            render();
            const nextBtn = root.querySelector('[data-act="next"]');
            if (nextBtn) nextBtn.focus();
          }
        } else if (a === 'next') {
          goNext();
        }
        return;
      }
      if (e.target.closest('#fc-card')) toggleFlip();
    }

    function onKey(e) {
      if (document.getElementById('modal-root').firstChild) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); return; }
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
        // Не мешаем кнопкам и ссылкам работать по Enter/Space
        if (t && t.closest && t.closest('button, a, summary')) return;
        e.preventDefault();
        toggleFlip();
      }
    }

    function onTouchStart(e) {
      const touch = e.changedTouches[0];
      touchX = touch.clientX;
      touchY = touch.clientY;
    }
    function onTouchEnd(e) {
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchX;
      const dy = touch.clientY - touchY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) goNext(); else goPrev();
    }

    root.addEventListener('click', onClick);
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('keydown', onKey);
    ctx.save();
    render();

    return {
      destroy() {
        document.removeEventListener('keydown', onKey);
      }
    };
  }
};
