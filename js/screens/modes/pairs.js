// Режим «Подбор пар»: раунды по 6 пар (12–16 плиток), верная пара исчезает, неверная краснеет.
const modePairs = {
  mount(ctx) {
    const { root, words, session } = ctx;
    const ROUND = 6;
    const rounds = [];
    for (let i = 0; i < words.length; i += ROUND) rounds.push(words.slice(i, i + ROUND));
    // Раунд из одного слова присоединяем к предыдущему (7 пар = 14 плиток)
    if (rounds.length > 1 && rounds[rounds.length - 1].length === 1) {
      const last = rounds.pop();
      rounds[rounds.length - 1] = rounds[rounds.length - 1].concat(last);
    }
    if (!session.data.pairs) session.data.pairs = { roundIndex: 0 };
    if (session.data.pairs.roundIndex >= rounds.length) session.data.pairs.roundIndex = 0;

    let roundWrong = {};      // term -> число неверных попыток в текущем раунде
    let selected = [];        // выбранные плитки (DOM-элементы)
    let lock = false;
    let finished = false;
    const timers = [];

    function round() { return rounds[session.data.pairs.roundIndex] || []; }

    function updateBar() {
      ctx.counter(session.answers.length, words.length);
      ctx.progress(words.length ? session.answers.length / words.length : 0);
    }

    function render() {
      const list = round();
      const tiles = [];
      list.forEach((w, i) => {
        tiles.push({ tid: 'en_' + i, term: w.term, side: 'en', text: w.term });
        tiles.push({ tid: 'ru_' + i, term: w.term, side: 'ru', text: w.translation });
      });
      const mixed = srs.shuffle(tiles);
      updateBar();
      root.innerHTML =
        '<div class="stack">' +
          '<p class="muted center small">Раунд ' + (session.data.pairs.roundIndex + 1) + ' из ' + rounds.length +
            ' · найдите пары «слово — перевод»</p>' +
          '<div class="pairs-grid" id="pairs-grid" role="group" aria-label="Плитки для подбора пар">' +
            mixed.map(t =>
              '<button type="button" class="pair-tile is-' + t.side + '" data-term="' + app.esc(t.term) +
                '" data-side="' + t.side + '">' + app.esc(t.text) + '</button>'
            ).join('') +
          '</div>' +
        '</div>';
    }

    function nextRound() {
      if (finished) return;
      const next = session.data.pairs.roundIndex + 1;
      if (next >= rounds.length) {
        finished = true;
        ctx.finish();
        return;
      }
      session.data.pairs.roundIndex = next;
      roundWrong = {};
      selected = [];
      lock = false;
      ctx.save();
      render();
    }

    function recordMismatch(a, b) {
      const wrongTerms = [];
      if (a.dataset.side === 'en') wrongTerms.push(a.dataset.term);
      if (b.dataset.side === 'en') wrongTerms.push(b.dataset.term);
      if (!wrongTerms.length) wrongTerms.push(a.dataset.term, b.dataset.term);
      wrongTerms.forEach(term => {
        roundWrong[term] = (roundWrong[term] || 0) + 1;
        // Ошибка сразу идёт в прогресс и статистику, но без отдельного ответа сессии
        ctx.record(term, 'ошибка в паре', false, { session: false });
      });
    }

    function checkPair() {
      const a = selected[0], b = selected[1];
      const match = a.dataset.term === b.dataset.term && a.dataset.side !== b.dataset.side;
      if (match) {
        selected = [];
        [a, b].forEach(t => {
          t.classList.remove('is-selected');
          t.classList.add('is-matched');
          t.disabled = true;
        });
        const term = a.dataset.term;
        if (!roundWrong[term]) {
          ctx.record(term, 'пара найдена', true);
        } else {
          // Прогресс уже получил ошибку — пишем только итог сессии
          ctx.record(term, 'пара найдена после ошибки', false, { progress: false });
        }
        updateBar();
        if (round().every(w => session.answers.some(ans => ans.term === w.term))) {
          lock = true;
          timers.push(setTimeout(nextRound, 450));
        }
        return;
      }
      lock = true;
      a.classList.add('is-wrong');
      b.classList.add('is-wrong');
      recordMismatch(a, b);
      timers.push(setTimeout(() => {
        a.classList.remove('is-wrong', 'is-selected');
        b.classList.remove('is-wrong', 'is-selected');
        selected = [];
        lock = false;
      }, 600));
    }

    function onTileClick(btn) {
      if (lock || finished || btn.disabled || btn.classList.contains('is-matched')) return;
      if (btn.classList.contains('is-selected')) {
        btn.classList.remove('is-selected');
        selected = selected.filter(x => x !== btn);
        return;
      }
      if (selected.length >= 2) return;
      btn.classList.add('is-selected');
      selected.push(btn);
      if (selected.length === 2) checkPair();
    }

    function onClick(e) {
      const tile = e.target.closest('.pair-tile');
      if (tile) onTileClick(tile);
    }

    root.addEventListener('click', onClick);
    ctx.save();
    render();

    return {
      destroy() {
        timers.forEach(t => clearTimeout(t));
      }
    };
  }
};
