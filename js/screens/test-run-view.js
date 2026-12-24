// Отрисовка вопроса теста (используется экраном прохождения js/screens/test-run.js).
const testRunView = (() => {
    function topHtml(info) {
      return '<div class="train-top">' +
        '<button type="button" class="btn btn-ghost btn-sm train-exit" id="tr-exit">← Выйти</button>' +
        '<div class="train-mode wrap-anywhere">' + app.esc(info.title) + '</div>' +
        '<div class="train-count">' + info.cur + ' / ' + info.total + '</div>' +
        '<div class="train-bar progress" aria-hidden="true"><div class="progress-bar" style="width:' + info.pct + '%"></div></div>' +
        '<div class="row-between" style="grid-column:1/-1">' +
          '<span class="chip chip-accent wrap-anywhere">' + app.esc(info.label) + '</span>' +
          '<span class="timer" id="tr-clock" aria-live="off">' + info.clock + '</span>' +
        '</div>' +
      '</div>';
    }

    function feedbackHtml(vs) {
      const fb = vs.feedback;
      if (!fb) return '';
      return '<div id="tr-feedback" aria-live="polite">' +
        '<div class="feedback ' + (fb.correct ? 'is-correct' : 'is-wrong') + '">' +
          '<div class="feedback-title">' + (fb.correct ? '✓ Верно!' : '✗ Неверно') + '</div>' +
          (fb.correct ? '' : '<div class="feedback-answer wrap-anywhere">Правильный ответ: <b>' + app.esc(fb.expected) + '</b></div>') +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-big btn-block" id="tr-next" style="margin-top:10px">' + (vs.isLast ? 'Показать результат' : 'Дальше →') + '</button>' +
      '</div>';
    }

    function speakBtn(term) {
      return '<button type="button" class="speak-btn speak-btn-sm" data-speak="' + app.esc(term) + '" aria-label="Произнести ' + app.esc(term) + '">🔊</button>';
    }

    function questionHtml(vs, q) {
      const dis = vs.answered ? ' disabled' : '';
      if (q.type === 'choice4') {
        return '<div class="choice-word"><span class="choice-term wrap-anywhere">' + app.esc(q.word.term) + '</span>' + speakBtn(q.word.term) + '</div>' +
          '<div class="choice-opts">' + q.options.map((o, i) => '<button type="button" class="opt-btn" data-opt="' + i + '"' + dis + '><span class="opt-num" aria-hidden="true">' + (i + 1) + '</span><span class="wrap-anywhere">' + app.esc(o) + '</span></button>').join('') + '</div>';
      }
      if (q.type === 'listening') {
        return '<div class="choice-word"><span class="muted">Прослушайте слово и выберите перевод</span>' + speakBtn(q.word.term) + '</div>' +
          '<div class="row" style="justify-content:center;margin-bottom:6px"><button type="button" class="btn btn-secondary btn-sm" data-speak="' + app.esc(q.word.term) + '">🔊 Повторить</button></div>' +
          '<div class="choice-opts">' + q.options.map((o, i) => '<button type="button" class="opt-btn" data-opt="' + i + '"' + dis + '><span class="opt-num" aria-hidden="true">' + (i + 1) + '</span><span class="wrap-anywhere">' + app.esc(o) + '</span></button>').join('') + '</div>';
      }
      if (q.type === 'transcription') {
        return '<div class="dict-prompt"><span class="dict-label">' + (q.useTranslation ? 'Узнайте слово по переводу' : 'Узнайте слово по транскрипции') + '</span>' +
          '<span class="dict-translation wrap-anywhere">' + (q.useTranslation ? '«' + app.esc(q.prompt) + '»' : '[' + app.esc(q.prompt) + ']') + '</span></div>' +
          '<div class="choice-opts">' + q.options.map((o, i) => '<button type="button" class="opt-btn" data-opt="' + i + '"' + dis + '><span class="opt-num" aria-hidden="true">' + (i + 1) + '</span><span class="wrap-anywhere">' + app.esc(o) + '</span></button>').join('') + '</div>';
      }
      if (q.type === 'listenwrite') {
        return '<div class="dict-prompt"><span class="dict-label">Прослушайте и напишите слово или фразу</span>' + speakBtn(q.word.term) + '</div>' +
          '<div class="row" style="justify-content:center;margin-bottom:6px"><button type="button" class="btn btn-secondary btn-sm" data-speak="' + app.esc(q.word.term) + '">🔊 Повторить</button></div>' +
          '<form class="dict-form" id="tr-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="tr-input">Ответ на изучаемом языке</label>' +
            '<input class="input dict-input" id="tr-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Напишите, что слышите"' + dis + '>' +
            '<button type="submit" class="btn btn-primary btn-big btn-block"' + dis + '>Проверить</button>' +
          '</form>';
      }
      if (q.type === 'typing' || q.type === 'timed') {
        return '<div class="dict-prompt"><span class="dict-label">Напишите слово на изучаемом языке</span><span class="dict-translation wrap-anywhere">' + app.esc(q.word.translation) + '</span></div>' +
          '<form class="dict-form" id="tr-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="tr-input">Ответ на изучаемом языке</label>' +
            '<input class="input dict-input" id="tr-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Слово на изучаемом языке"' + dis + '>' +
            '<button type="submit" class="btn btn-primary btn-big btn-block"' + dis + '>Проверить</button>' +
          '</form>';
      }
      if (q.type === 'gap') {
        return '<div class="dict-prompt"><span class="dict-label">Вставьте пропущенное слово</span></div>' +
          '<p class="gap-sentence wrap-anywhere">' + app.esc(q.pre) + ' <span class="gap-blank">______</span> ' + app.esc(q.post) + '</p>' +
          '<p class="hint">Подсказка: <b>' + app.esc(q.word.translation) + '</b></p>' +
          '<form class="dict-form" id="tr-form" autocomplete="off" novalidate>' +
            '<label class="sr-only" for="tr-input">Пропущенное слово</label>' +
            '<input class="input dict-input" id="tr-input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Слово на изучаемом языке"' + dis + '>' +
            '<button type="submit" class="btn btn-primary btn-big btn-block"' + dis + '>Проверить</button>' +
          '</form>';
      }
      if (q.type === 'letters') {
        const answer = vs.letterPick.map(i => q.letters[i]).join('');
        return '<div class="dict-prompt"><span class="dict-label">Соберите слово по переводу</span><span class="dict-translation wrap-anywhere">' + app.esc(q.prompt) + '</span></div>' +
          '<div class="tiles-answer" aria-label="Собранное слово">' + (answer ? answer.split('').map((ch, k) => '<button type="button" class="tile tile-on" data-unletter="' + k + '"' + dis + ' aria-label="Убрать букву ' + app.esc(ch) + '">' + app.esc(ch) + '</button>').join('') : '<span class="muted small">Нажимайте буквы ниже</span>') + '</div>' +
          '<div class="tiles-pool">' + q.letters.map((ch, i) => '<button type="button" class="tile" data-letter="' + i + '"' + (vs.letterPick.indexOf(i) !== -1 || vs.answered ? ' disabled' : '') + '>' + app.esc(ch) + '</button>').join('') + '</div>' +
          '<div class="row" style="margin-top:10px">' +
            '<button type="button" class="btn btn-secondary" id="tr-letters-clear"' + dis + '>Стереть</button>' +
            '<button type="button" class="btn btn-primary grow" id="tr-letters-ok"' + (vs.answered || vs.letterPick.length !== q.letters.length ? ' disabled' : '') + '>Проверить</button>' +
          '</div>';
      }
      if (q.type === 'truefalse') {
        return '<div class="choice-word"><span class="choice-term wrap-anywhere">' + app.esc(q.word.term) + '</span>' + speakBtn(q.word.term) + '</div>' +
          '<p class="tf-line center wrap-anywhere">Перевод: <b>' + app.esc(q.shown) + '</b></p>' +
          '<div class="row" style="justify-content:center">' +
            '<button type="button" class="btn btn-primary btn-big" data-tf="1"' + dis + '>✓ Верно</button>' +
            '<button type="button" class="btn btn-secondary btn-big" data-tf="0"' + dis + '>✗ Неверно</button>' +
          '</div>';
      }
      if (q.type === 'match') {
        const st = vs.matchState;
        const left = st.pairs.map((p, i) => {
          const done = st.matched.has(p.term);
          const sel = st.selected === p.term;
          return '<button type="button" class="pair-tile' + (done ? ' is-matched' : '') + (sel ? ' is-selected' : '') + '" data-mleft="' + i + '"' + (done || vs.answered ? ' disabled' : '') + '>' + app.esc(p.term) + '</button>';
        }).join('');
        const right = st.rights.map((r, i) => {
          const done = st.matched.has(r.term);
          const flash = vs.wrongFlash === i ? ' is-wrong-flash' : '';
          return '<button type="button" class="pair-tile' + (done ? ' is-matched' : '') + flash + '" data-mright="' + i + '"' + (done || vs.answered ? ' disabled' : '') + '>' + app.esc(r.translation) + '</button>';
        }).join('');
        return '<p class="hint">Нажмите слово, затем его перевод. Совпавшие пары: ' + st.matched.size + ' из ' + st.pairs.length + '</p>' +
          '<div class="pairs-grid">' +
            '<div class="stack" style="gap:8px">' + left + '</div>' +
            '<div class="stack" style="gap:8px">' + right + '</div>' +
          '</div>';
      }
      if (q.type === 'order') {
        const picked = vs.orderPick.map(i => q.tokens[i]).join(' ');
        return '<div class="dict-prompt"><span class="dict-label">Расставьте слова по порядку</span><span class="dict-translation wrap-anywhere">' + app.esc(q.prompt) + '</span></div>' +
          '<div class="tiles-answer tiles-sentence" aria-label="Собранное предложение">' + (picked ? vs.orderPick.map((ti, k) => '<button type="button" class="tile tile-on" data-unorder="' + k + '"' + dis + '>' + app.esc(q.tokens[ti]) + '</button>').join(' ') : '<span class="muted small">Нажимайте слова ниже по порядку</span>') + '</div>' +
          '<div class="tiles-pool">' + q.tokens.map((tk, i) => '<button type="button" class="tile" data-order="' + i + '"' + (vs.orderPick.indexOf(i) !== -1 || vs.answered ? ' disabled' : '') + '>' + app.esc(tk) + '</button>').join('') + '</div>' +
          '<div class="row" style="margin-top:10px">' +
            '<button type="button" class="btn btn-secondary" id="tr-order-clear"' + dis + '>Стереть</button>' +
            '<button type="button" class="btn btn-primary grow" id="tr-order-ok"' + (vs.answered || !vs.orderPick.length ? ' disabled' : '') + '>Проверить</button>' +
          '</div>';
      }
      return '';
    }


  return { topHtml, feedbackHtml, questionHtml };
})();
