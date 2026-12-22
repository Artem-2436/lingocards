// Мини-игры: «Слово-молния» (60 секунд, выбор перевода) и «Угадай слово» (виселица по переводу).
const screenGames = {
  render(root) {
    let timer = null;
    let stop = null;

    function cleanup() {
      if (timer) { clearInterval(timer); timer = null; }
      if (stop) { try { stop(); } catch (e) { /* игнорируем */ } stop = null; }
      speech.cancel();
    }

    function hub() {
      cleanup();
      const g = extras.data.games || {};
      root.innerHTML =
        '<div class="page-head">' +
          '<h1>Мини-игры</h1>' +
          '<p class="page-sub">Короткая разминка по словам из ваших наборов. Очки идут в достижения.</p>' +
        '</div>' +
        '<div class="stack" style="max-width:760px">' +
          '<div class="grid-sets">' +
            '<article class="card stack">' +
              '<div class="row"><span class="test-ico" aria-hidden="true">⚡</span><h2 style="margin:0">Слово-молния</h2></div>' +
              '<p class="muted small">60 секунд. Выбирайте перевод из 4 вариантов. Одно верное слово — одно очко. Рекорд: <b>' + (g.lightning || 0) + '</b>.</p>' +
              '<button type="button" class="btn btn-primary" data-game="lightning">Играть</button>' +
            '</article>' +
            '<article class="card stack">' +
              '<div class="row"><span class="test-ico" aria-hidden="true">🎯</span><h2 style="margin:0">Угадай слово</h2></div>' +
              '<p class="muted small">Виселица по переводу: 6 жизней, буквы A–Z. Лучший результат: <b>' + (g.hangman || 0) + '</b> жизней.</p>' +
              '<button type="button" class="btn btn-primary" data-game="hangman">Играть</button>' +
            '</article>' +
          '</div>' +
          '<div class="row"><a class="btn btn-ghost btn-sm" href="#/profile">← В аккаунт</a></div>' +
        '</div>';
      root.querySelectorAll('[data-game]').forEach(b => b.addEventListener('click', () => {
        if (b.getAttribute('data-game') === 'lightning') lightning(); else hangman();
      }));
    }

    /* ---------- Слово-молния ---------- */
    function lightning() {
      cleanup();
      const pool = app.allWordsPool().filter(w => w.term && w.translation);
      const seenTr = new Set();
      const words = pool.filter(w => { const k = testTypes.norm(w.translation); if (seenTr.has(k)) return false; seenTr.add(k); return true; });
      if (words.length < 4) {
        root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">Мало слов для игры</div><p class="small">Нужно хотя бы 4 слова с разными переводами.</p><button type="button" class="btn btn-primary" id="g-back">К играм</button></div>';
        const b = root.querySelector('#g-back');
        if (b) b.addEventListener('click', hub);
        return;
      }
      let left = 60;
      let score = 0;
      let asked = 0, correct = 0;
      let finished = false;
      let order = srs.shuffle(words);
      let oi = 0;
      let current = null;
      let locked = false;

      root.innerHTML =
        '<div class="stack" style="max-width:640px;margin:0 auto">' +
          '<div class="row-between">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="g-exit">← К играм</button>' +
            '<span class="chip chip-accent">⚡ Слово-молния</span>' +
          '</div>' +
          '<div class="row-between">' +
            '<span class="bold">Очки: <span id="g-score">0</span></span>' +
            '<span class="timer" id="g-time" aria-live="off">⏱ 1:00</span>' +
          '</div>' +
          '<div class="progress" aria-hidden="true"><div class="progress-bar" id="g-bar" style="width:100%"></div></div>' +
          '<div id="g-area"></div>' +
        '</div>';

      const area = root.querySelector('#g-area');
      function nextQ() {
        if (finished) return;
        if (oi >= order.length) { order = srs.shuffle(words); oi = 0; }
        const w = order[oi++];
        const opts = [w.translation];
        const seen = new Set([testTypes.norm(w.translation)]);
        srs.shuffle(words).forEach(x => {
          if (opts.length >= 4) return;
          const k = testTypes.norm(x.translation);
          if (seen.has(k)) return;
          seen.add(k); opts.push(x.translation);
        });
        current = { w, options: srs.shuffle(opts), answer: w.translation };
        locked = false;
        area.innerHTML =
          '<div class="card stack">' +
            '<div class="choice-word"><span class="choice-term wrap-anywhere">' + app.esc(w.term) + '</span></div>' +
            '<div class="choice-opts" id="g-opts">' +
              current.options.map((o, i) => '<button type="button" class="opt-btn" data-gopt="' + i + '"><span class="opt-num" aria-hidden="true">' + (i + 1) + '</span><span class="wrap-anywhere">' + app.esc(o) + '</span></button>').join('') +
            '</div>' +
          '</div>';
        area.querySelector('#g-opts').addEventListener('click', e => {
          const b = e.target.closest('[data-gopt]');
          if (!b || locked || finished) return;
          locked = true;
          const gi = Number(b.getAttribute('data-gopt'));
          const ok = current.options[gi] === current.answer;
          asked++;
          if (ok) { score++; correct++; }
          const all = area.querySelectorAll('[data-gopt]');
          all.forEach(x => { x.disabled = true; });
          all.forEach((x, j) => {
            if (current.options[j] === current.answer) x.classList.add('is-correct');
            else if (j === gi) x.classList.add('is-wrong');
          });
          const sc = root.querySelector('#g-score');
          if (sc) sc.textContent = String(score);
          if (!ok) { const t = root.querySelector('#g-time'); if (t) t.classList.add('is-bad'); }
          setTimeout(() => { if (!finished) nextQ(); }, ok ? 260 : 520);
        });
      }

      function updateClock() {
        if (finished) return;
        const el = root.querySelector('#g-time');
        if (el) el.textContent = '⏱ ' + app.fmtClock(left * 1000);
        const bar = root.querySelector('#g-bar');
        if (bar) bar.style.width = Math.max(0, Math.min(100, left / 60 * 100)) + '%';
      }

      function end() {
        if (finished) return;
        finished = true;
        if (timer) { clearInterval(timer); timer = null; }
        extras.recordGame('lightning', score);
        extras.addDaily('games', 1);
        if (asked) { extras.addDaily('answers', asked); extras.addDaily('correct', correct); }
        extras.checkAchievements();
        const best = extras.data.games.lightning || score;
        const emoji = score >= 20 ? '🏆' : (score >= 12 ? '🎉' : (score >= 6 ? '👍' : '💪'));
        root.innerHTML =
          '<div class="stack" style="max-width:640px;margin:0 auto">' +
            '<section class="card result-hero">' +
              '<div class="result-emoji" aria-hidden="true">' + emoji + '</div>' +
              '<h1 style="font-size:var(--fs-xl)">Время вышло!</h1>' +
              '<div class="result-score">' + score + '</div>' +
              '<div class="result-meta">очков · верных ' + correct + ' из ' + asked + ' · рекорд: ' + best + '</div>' +
              '<div class="row" style="justify-content:center;margin-top:12px">' +
                '<button type="button" class="btn btn-primary" id="g-again">Ещё раз</button>' +
                '<button type="button" class="btn btn-secondary" id="g-back">К играм</button>' +
              '</div>' +
            '</section>' +
          '</div>';
        const again = root.querySelector('#g-again');
        if (again) again.addEventListener('click', lightning);
        const back = root.querySelector('#g-back');
        if (back) back.addEventListener('click', hub);
      }

      const exitBtn = root.querySelector('#g-exit');
      if (exitBtn) exitBtn.addEventListener('click', () => {
        if (asked) { extras.addDaily('games', 1); extras.addDaily('answers', asked); extras.addDaily('correct', correct); extras.recordGame('lightning', score); extras.checkAchievements(); }
        hub();
      });
      updateClock();
      nextQ();
      timer = setInterval(() => {
        left--;
        updateClock();
        if (left <= 0) end();
      }, 1000);
      stop = () => { if (timer) clearInterval(timer); };
    }

    /* ---------- Угадай слово (виселица) ---------- */
    function hangman() {
      cleanup();
      const pool = app.allWordsPool().filter(w => w.term && w.translation && /^[a-z][a-z -]*$/i.test(w.term) && w.term.replace(/[^a-z]/gi, '').length >= 2);
      if (!pool.length) {
        root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">Нет подходящих слов</div><button type="button" class="btn btn-primary" id="g-back">К играм</button></div>';
        const b = root.querySelector('#g-back');
        if (b) b.addEventListener('click', hub);
        return;
      }
      const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      let word = null;
      let lives = 6;
      let guessed = new Set();
      let finished = false;
      let won = false;
      let last = null;

      function pick() {
        let w = pool[Math.floor(Math.random() * pool.length)];
        if (last && pool.length > 1) { let guard = 0; while (w.term === last && guard++ < 10) w = pool[Math.floor(Math.random() * pool.length)]; }
        last = w.term;
        word = w;
        lives = 6;
        guessed = new Set();
        finished = false;
        won = false;
        render();
      }

      function isWin() {
        const letters = word.term.toLowerCase().replace(/[^a-z]/g, '');
        for (let i = 0; i < letters.length; i++) if (!guessed.has(letters[i])) return false;
        return true;
      }

      function render() {
        const term = word.term;
        const mask = term.split('').map(ch => {
          if (ch === ' ' || ch === '-') return '<span class="hang-gap">' + (ch === '-' ? '–' : '&nbsp;&nbsp;') + '</span>';
          return /[a-z]/i.test(ch) ? '<span class="hang-char">' + (guessed.has(ch.toLowerCase()) || finished ? app.esc(ch) : '_') + '</span>' : app.esc(ch);
        }).join('');
        const alive = '❤️'.repeat(lives) + '🤍'.repeat(Math.max(0, 6 - lives));
        const status = finished
          ? (won
            ? '<p class="bold center" style="color:var(--success)">🎉 Угадали! Слово: ' + app.esc(term) + '</p>'
            : '<p class="bold center" style="color:var(--danger)">Жизни кончились. Слово: ' + app.esc(term) + '</p>')
          : '';
        root.innerHTML =
          '<div class="stack" style="max-width:640px;margin:0 auto">' +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-ghost btn-sm" id="g-exit">← К играм</button>' +
              '<span class="chip chip-accent">🎯 Угадай слово</span>' +
            '</div>' +
            '<section class="card stack">' +
              '<div class="row-between"><span class="small muted">Перевод</span><span aria-label="Жизни">' + alive + '</span></div>' +
              '<div class="dict-prompt"><span class="dict-translation wrap-anywhere">' + app.esc(word.translation) + '</span></div>' +
              '<div class="hang-word" aria-label="Слово по буквам">' + mask + '</div>' +
              (finished ? '<div class="row" style="justify-content:center"><button type="button" class="speak-btn" data-speak="' + app.esc(term) + '" aria-label="Произнести слово">🔊</button></div>' : '') +
              status +
              '<div class="hang-keys">' +
                ALPHA.map(ch =>
                  '<button type="button" class="tile hang-key' + (guessed.has(ch.toLowerCase()) ? (term.toLowerCase().indexOf(ch.toLowerCase()) !== -1 ? ' tile-on' : ' is-miss') : '') + '" data-hkey="' + ch + '"' + (guessed.has(ch.toLowerCase()) || finished ? ' disabled' : '') + '>' + ch + '</button>'
                ).join('') +
              '</div>' +
              '<div class="row" style="justify-content:center">' +
                (finished ? '<button type="button" class="btn btn-primary" id="g-again">Ещё слово</button>' : '') +
              '</div>' +
            '</section>' +
          '</div>';

        const exitBtn = root.querySelector('#g-exit');
        if (exitBtn) exitBtn.addEventListener('click', hub);
        const again = root.querySelector('#g-again');
        if (again) again.addEventListener('click', pick);
        const sp = root.querySelector('[data-speak]');
        if (sp) sp.addEventListener('click', () => app.speak(term));
        root.querySelectorAll('[data-hkey]').forEach(b => b.addEventListener('click', () => guess(b.getAttribute('data-hkey').toLowerCase())));
      }

      function guess(ch) {
        if (finished || guessed.has(ch)) return;
        guessed.add(ch);
        if (word.term.toLowerCase().indexOf(ch) === -1) {
          lives--;
          if (lives <= 0) {
            finished = true; won = false;
            extras.addDaily('games', 1);
            extras.checkAchievements();
          }
        } else if (isWin()) {
          finished = true; won = true;
          extras.recordGame('hangman', Math.max(1, lives));
          extras.addDaily('games', 1);
          extras.checkAchievements();
        }
        render();
      }

      pick();
    }

    hub();
    return cleanup;
  }
};
