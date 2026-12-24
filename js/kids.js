// Детский режим LingoCards: герой, темы, 5 игр, звёзды, наклейки, родительский уголок.
// Всё хранится только в этом браузере (localStorage lexi.kids.v1), в Supabase ничего не уходит.
const kids = (() => {
  const KEY = 'lexi.kids.v1';
  const D = KIDS_DATA;
  const GAME_WORDS = 6;
  const LEVELS = [0, 10, 25, 50, 100];
  const LEVEL_BADGES = ['', '🎈', '👑', '🪄', '🌟'];
  const DEFAULT = {
    hero: '', name: '', pin: '', question: '', answer: '',
    sound: true, limitMin: 20, difficulty: 'normal', theme: 'animals',
    totalStars: 0, totalGames: 0, totalAnswers: 0, totalCorrect: 0,
    stickers: [], days: {}
  };

  let K = load();
  let active = false;
  let root = null;
  let view = 'home';
  let heroChange = false;
  let playTheme = (K && K.theme) || D.themes[0].id;
  let wordsTheme = '';
  let game = null;
  let pendingTimer = null;
  let tickTimer = null;
  let tickStart = 0;
  let handlers = null;
  let lastScrollKey = '';

  function esc(v) { return app.esc(v); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim(); }
  function dateKey(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    const st = Object.assign({}, DEFAULT, (raw && typeof raw === 'object') ? raw : {});
    if (!st.days || typeof st.days !== 'object') st.days = {};
    if (!Array.isArray(st.stickers)) st.stickers = [];
    return st;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(K)); } catch (e) { /* localStorage недоступен */ }
  }
  function todayRec(st) {
    const s = st || K;
    const k = dateKey();
    if (!s.days[k] || typeof s.days[k] !== 'object') s.days[k] = { seconds: 0, stars: 0, games: 0, answers: 0, correct: 0, words: {} };
    const r = s.days[k];
    if (!r.words || typeof r.words !== 'object') r.words = {};
    return r;
  }
  function heroOf(id) { return D.heroes.find(h => h.id === id) || null; }
  function themes() {
    return (typeof kidsThemesFor === 'function') ? kidsThemesFor(app.langInfo().id) : D.themes;
  }
  function pickTheme() {
    const list = themes();
    return list.some(t => t.id === K.theme) ? K.theme : list[0].id;
  }
  function themeOf(id) { const list = themes(); return list.find(t => t.id === id) || list[0]; }
  function lettersOf(term) {
    try {
      return Array.from(String(term || '')).filter(ch => /[\p{L}\p{N}]/u.test(ch));
    } catch (e) {
      return String(term || '').replace(/[^A-Za-z0-9]/g, '').split('');
    }
  }
  function levelInfo(stars) {
    let level = 1;
    for (let i = 0; i < LEVELS.length; i++) if (stars >= LEVELS[i]) level = i + 1;
    const nextAt = level < 5 ? LEVELS[level] : null;
    return { level, badge: LEVEL_BADGES[level - 1] || '', nextAt, left: nextAt == null ? 0 : Math.max(0, nextAt - stars) };
  }
  function streakOf(st) {
    let n = 0;
    const d = new Date();
    for (let i = 0; i < 400; i++) {
      const rec = st.days[dateKey(d)];
      const ok = rec && ((Number(rec.answers) || 0) > 0 || (Number(rec.games) || 0) > 0);
      if (ok) n++;
      else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function wordStats(st) {
    const map = {};
    Object.keys(st.days || {}).forEach(k => {
      const w = st.days[k] && st.days[k].words;
      if (!w) return;
      Object.keys(w).forEach(term => {
        const r = map[term] || (map[term] = { c: 0, w: 0 });
        r.c += Number(w[term].c) || 0;
        r.w += Number(w[term].w) || 0;
      });
    });
    return map;
  }
  function wordByTerm(term) {
    const list = themes();
    for (let i = 0; i < list.length; i++) {
      const f = list[i].words.find(w => w.term === term);
      if (f) return f;
    }
    return null;
  }
  const STICKER_RULES = {
    first: st => st.totalGames >= 1,
    games5: st => st.totalGames >= 5,
    games20: st => st.totalGames >= 20,
    stars10: st => st.totalStars >= 10,
    stars50: st => st.totalStars >= 50,
    stars150: st => st.totalStars >= 150,
    correct20: st => st.totalCorrect >= 20,
    correct100: st => st.totalCorrect >= 100,
    streak3: st => streakOf(st) >= 3,
    streak7: st => streakOf(st) >= 7
  };
  function earnedStickers(st) {
    return D.stickers.filter(s => STICKER_RULES[s.id] && STICKER_RULES[s.id](st)).map(s => s.id);
  }
  function syncStickers() {
    const before = new Set(K.stickers || []);
    const now = earnedStickers(K);
    K.stickers = now;
    save();
    return D.stickers.filter(s => now.indexOf(s.id) !== -1 && !before.has(s.id));
  }
  function limitReached() {
    if (!K.limitMin) return false;
    return (Number(todayRec(K).seconds) || 0) >= K.limitMin * 60;
  }
  function speakKids(term) {
    speech.setEnabled(K.sound !== false);
    if (!speech.canSpeak()) return false;
    return speech.speak(term);
  }
  function canHear() { return !!speech.canSpeak() && K.sound !== false; }
  function clearPending() { if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; } }
  function schedule(fn, ms) { clearPending(); pendingTimer = setTimeout(() => { pendingTimer = null; fn(); }, ms); }

  /* ---------- Включение и выключение режима ---------- */
  function activate(opts) {
    K = load();
    active = true;
    playTheme = pickTheme();
    if (speech.setLang) speech.setLang(app.langInfo().id);
    document.body.classList.add('kids-active');
    speech.setEnabled(K.sound !== false);
    speech.setRate(0.8);
    if (!(opts && opts.silent)) {
      try { sessionStorage.removeItem('lexi.kids.exited'); } catch (e) { /* ok */ }
    }
  }
  function deactivate(silent) {
    flushTick();
    active = false;
    document.body.classList.remove('kids-active');
    try {
      if (silent) sessionStorage.removeItem('lexi.kids.exited');
      else sessionStorage.setItem('lexi.kids.exited', '1');
    } catch (e) { /* ok */ }
    if (typeof state !== 'undefined' && state.settings) {
      speech.setEnabled(state.settings.speechEnabled !== false);
      speech.setRate(state.settings.rate);
    }
  }
  function isActive() { return active; }
  function shouldAutoEnter() {
    try {
      return (typeof onboarding !== 'undefined' && onboarding.ageGroup() === 'child') && sessionStorage.getItem('lexi.kids.exited') !== '1';
    } catch (e) { return false; }
  }

  /* ---------- Время ---------- */
  function flushTick() {
    if (!tickTimer && !tickStart) return;
    const now = Date.now();
    const sec = tickStart ? Math.min(120000, now - tickStart) / 1000 : 0;
    tickStart = now;
    if (sec > 0.2 && K) {
      const day = todayRec(K);
      day.seconds = (Number(day.seconds) || 0) + sec;
      save();
    }
  }
  function startTimers() {
    tickStart = Date.now();
    tickTimer = setInterval(() => {
      flushTick();
      if (active && root && view !== 'rest' && view !== 'parent' && limitReached()) { view = 'rest'; paint(); }
    }, 5000);
  }

  /* ---------- Игры: общие части ---------- */
  function recordWord(w, firstTry) {
    const day = todayRec(K);
    K.totalAnswers = (Number(K.totalAnswers) || 0) + 1;
    const r = day.words[w.term] || (day.words[w.term] = { c: 0, w: 0 });
    if (firstTry) { r.c += 1; K.totalCorrect = (Number(K.totalCorrect) || 0) + 1; day.correct = (Number(day.correct) || 0) + 1; }
    else r.w += 1;
    day.answers = (Number(day.answers) || 0) + 1;
    save();
  }
  function startGame(type) {
    clearPending();
    const theme = themeOf(playTheme);
    const words = shuffle(theme.words).slice(0, GAME_WORDS);
    K.theme = theme.id;
    save();
    game = {
      type, theme: theme.id, words, idx: 0, stars: 0, mistakes: 0, firstTry: true,
      locked: false, answered: false, msg: '', done: false, gained: 0, bonus: 0, newStickers: [],
      round: 0, picked: null, q: null, options: [], pickedLetters: [], hint: 0, spoken: false, lastTry: ''
    };
    if (type === 'pairs') setupPairs(); else setupQuestion();
    view = 'game';
    paint();
  }
  function setupPairs() {
    const chunk = game.words.slice(game.round * 3, game.round * 3 + 3);
    game.pairs = chunk.map(w => ({ w, done: false, star: true }));
    game.rights = shuffle(chunk);
    game.picked = null;
    game.msg = '';
  }
  function setupQuestion() {
    const q = game.words[game.idx];
    game.q = q;
    game.firstTry = true;
    game.answered = false;
    game.locked = false;
    game.msg = '';
    game.wrongPicks = [];
    game.pickedLetters = [];
    game.hint = 0;
    game.lastTry = '';
    game.spoken = false;
    const pool = themeOf(game.theme).words;
    if (game.type === 'choose' && q) {
      const opts = [q.translation];
      shuffle(pool).forEach(w => { if (opts.length < 3 && w.translation !== q.translation && opts.indexOf(w.translation) === -1) opts.push(w.translation); });
      game.options = shuffle(opts);
    } else if (game.type === 'listen' && q) {
      const opts = [q];
      shuffle(pool).forEach(w => { if (opts.length < 3 && w.term !== q.term) opts.push(w); });
      game.options = shuffle(opts);
    } else if (game.type === 'build' && q) {
      game.letters = lettersOf(q.term);
      game.tileOrder = shuffle(game.letters.map((ch, i) => i));
    }
  }
  function resolveSuccess() {
    if (!game || !game.q || game.locked) return;
    const w = game.q;
    const first = game.firstTry;
    if (first) game.stars += 1;
    game.answered = true;
    game.locked = true;
    game.msg = first ? 'Молодец! ⭐' : 'Есть! 💛';
    recordWord(w, first);
    speakKids(w.term);
    paint();
    schedule(() => {
      if (!game) return;
      game.idx += 1;
      if (game.idx >= game.words.length) finishGame();
      else { setupQuestion(); paint(); }
    }, 1100);
  }
  function finishGame() {
    clearPending();
    game.done = true;
    game.locked = true;
    game.bonus = game.mistakes === 0 ? 1 : 0;
    game.gained = game.stars + game.bonus;
    K.totalStars = (Number(K.totalStars) || 0) + game.gained;
    K.totalGames = (Number(K.totalGames) || 0) + 1;
    const day = todayRec(K);
    day.stars = (Number(day.stars) || 0) + game.gained;
    day.games = (Number(day.games) || 0) + 1;
    save();
    game.newStickers = syncStickers();
    paint();
  }

  /* ---------- PIN и модальные окна ---------- */
  function openPinSetup(opts) {
    const o = opts || {};
    let m = null;
    m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">' + esc(o.title || 'PIN для родителей') + '</h2></div>' +
      '<div class="modal-body">' +
        '<p class="hint">PIN из 4 цифр знает только родитель. Без него из детского режима не выйти.</p>' +
        '<div class="field"><label for="kp-pin">PIN (4 цифры)</label><input class="input" id="kp-pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-autofocus></div>' +
        '<div class="field"><label for="kp-pin2">Повторите PIN</label><input class="input" id="kp-pin2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div>' +
        '<div class="field"><label for="kp-q">Секретный вопрос (необязательно)</label><input class="input" id="kp-q" maxlength="80" autocomplete="off" placeholder="Например, кличка первого питомца" value="' + esc(K.question || '') + '"></div>' +
        '<div class="field"><label for="kp-a">Ответ на вопрос (необязательно)</label><input class="input" id="kp-a" maxlength="80" autocomplete="off" placeholder="Ответ знает только родитель" value="' + esc(K.answer || '') + '"></div>' +
        '<p class="error-text" id="kp-err" hidden></p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
        '<button type="button" class="btn btn-primary" data-save>Сохранить</button>' +
      '</div>',
      { onEsc: () => { m.close(); if (o.cancel) o.cancel(); } }
    );
    const err = m.modal.querySelector('#kp-err');
    function fail(t) { err.textContent = t; err.hidden = false; }
    m.modal.querySelector('[data-cancel]').addEventListener('click', () => { m.close(); if (o.cancel) o.cancel(); });
    m.modal.querySelector('[data-save]').addEventListener('click', () => {
      const pin = (m.modal.querySelector('#kp-pin').value || '').trim();
      const pin2 = (m.modal.querySelector('#kp-pin2').value || '').trim();
      if (!/^\d{4}$/.test(pin)) { fail('PIN — это ровно 4 цифры.'); return; }
      if (pin !== pin2) { fail('PIN и повтор не совпадают.'); return; }
      K.pin = pin;
      K.question = (m.modal.querySelector('#kp-q').value || '').trim().slice(0, 80);
      K.answer = (m.modal.querySelector('#kp-a').value || '').trim().slice(0, 80);
      if (!K.question) K.answer = '';
      save();
      m.close();
      if (o.after) o.after();
    });
  }

  function askPin(opts) {
    const o = opts || {};
    let m = null;
    let solved = false;
    const hasQ = !!(K.question && K.answer);
    m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">' + esc(o.title || 'Введите PIN') + '</h2></div>' +
      '<div class="modal-body">' +
        '<p class="hint">' + esc(o.hint || 'Это может сделать только родитель.') + '</p>' +
        '<div class="field"><label for="kp-ask">PIN</label><input class="input" id="kp-ask" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-autofocus></div>' +
        '<p class="error-text" id="kp-err" hidden></p>' +
        (hasQ
          ? '<button type="button" class="btn btn-ghost btn-sm" id="kp-forgot" style="align-self:flex-start">Забыли PIN?</button>' +
            '<div id="kp-recover" hidden class="stack">' +
              '<div class="field"><label for="kp-ans">' + esc(K.question) + '</label><input class="input" id="kp-ans" maxlength="80" autocomplete="off"></div>' +
              '<p class="error-text" id="kp-err2" hidden></p>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="kp-check" style="align-self:flex-start">Проверить ответ</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
        '<button type="button" class="btn btn-primary" data-ok>Войти</button>' +
      '</div>',
      { onEsc: () => { m.close(); if (o.cancel) o.cancel(); } }
    );
    const err = m.modal.querySelector('#kp-err');
    function ok() {
      if (solved) return;
      solved = true;
      m.close();
      if (o.after) o.after();
    }
    function check() {
      const val = (m.modal.querySelector('#kp-ask').value || '').trim();
      if (val && val === K.pin) { ok(); return; }
      err.textContent = 'Неверный PIN. Попробуйте ещё раз.';
      err.hidden = false;
      const inp = m.modal.querySelector('#kp-ask');
      if (inp) { inp.value = ''; inp.focus(); }
    }
    m.modal.querySelector('[data-cancel]').addEventListener('click', () => { m.close(); if (o.cancel) o.cancel(); });
    m.modal.querySelector('[data-ok]').addEventListener('click', check);
    const ask = m.modal.querySelector('#kp-ask');
    ask.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    if (hasQ) {
      const forgot = m.modal.querySelector('#kp-forgot');
      const rec = m.modal.querySelector('#kp-recover');
      forgot.addEventListener('click', () => { rec.hidden = !rec.hidden; forgot.hidden = true; });
      m.modal.querySelector('#kp-check').addEventListener('click', () => {
        const ans = (m.modal.querySelector('#kp-ans').value || '').trim().toLowerCase();
        if (ans && ans === String(K.answer).trim().toLowerCase()) { ok(); return; }
        const e2 = m.modal.querySelector('#kp-err2');
        e2.textContent = 'Ответ не совпадает. Попробуйте ещё раз.';
        e2.hidden = false;
      });
    }
  }

  function onParentOk() {
    if (view === 'rest') { view = 'home'; }
    view = 'parent';
    if (root) paint();
  }

  function requestEnter() {
    K = load();
    function enter() {
      activate();
      router.navigate('/kids');
    }
    if (K.pin) askPin({ title: 'Вход в детский режим', hint: 'Введите PIN родителя или ответьте на секретный вопрос.', after: enter });
    else openPinSetup({ title: 'Придумайте PIN для родителей', after: enter });
  }

  function requestParent() {
    if (K.pin) askPin({ title: 'Родительский уголок', hint: 'Введите PIN родителя.', after: onParentOk });
    else openPinSetup({ title: 'Придумайте PIN для родителей', after: onParentOk });
  }

  function exitToNormal() {
    flushTick();
    view = 'home';
    game = null;
    heroChange = false;
    deactivate(false);
    router.navigate('/');
  }

  /* ---------- Отрисовка ---------- */
  function viewHtml() {
    if (view === 'hero') return views.viewHero();
    if (view === 'play') return views.viewPlay();
    if (view === 'words') return views.viewWords();
    if (view === 'stickers') return views.viewStickers();
    if (view === 'parent') return views.viewParent();
    if (view === 'rest') return views.viewRest();
    if (view === 'game') return views.viewGame();
    return views.viewHome();
  }


  function paint() {
    if (!root) return;
    clearPending();
    if (view !== 'parent' && view !== 'rest' && view !== 'hero' && limitReached()) view = 'rest';
    if (view !== 'parent' && view !== 'rest' && view !== 'hero' && !K.hero) view = 'hero';
    if (view === 'stickers') { const fresh = syncStickers(); if (fresh.length) { /* наклейки уже сохранены */ } }
    const hero = heroOf(K.hero) || D.heroes[0];
    root.innerHTML = '<div class="kids" style="--kh:' + hero.color + '">' + viewHtml() + '</div>';
    afterPaint();
  }

  function afterPaint() {
    const key = view + '|' + (game ? game.type + '|' + game.idx + '|' + game.round + '|' + (game.done ? 'd' : '') + '|' + game.answered : '');
    if (key !== lastScrollKey) {
      lastScrollKey = key;
      try { window.scrollTo(0, 0); } catch (e) { /* ok */ }
    }
    if (view === 'game' && game && !game.done) {
      if (game.type === 'listen' && !game.spoken) {
        game.spoken = true;
        if (canHear()) speakKids(game.q.term);
      }
      if (game.type === 'write') {
        if (!game.spoken) { game.spoken = true; if (canHear()) speakKids(game.q.term); }
        const inp = root && root.querySelector('#k-write-input');
        if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
      }
    }
  }

  /* ---------- Действия ---------- */
  function advanceOrFinish() {
    if (!game) return;
    game.idx += 1;
    if (game.idx >= game.words.length) finishGame();
    else { setupQuestion(); paint(); }
  }

  function submitWrite(val) {
    if (!game || game.type !== 'write' || game.done || game.locked || game.answered) return;
    const q = game.q;
    const v = String(val || '').trim();
    if (!v) return;
    if (norm(v) === norm(q.term)) {
      resolveSuccess();
      return;
    }
    game.firstTry = false;
    game.mistakes += 1;
    game.hint = (game.hint || 0) + 1;
    game.lastTry = v;
    paint();
  }

  function onClick(e) {
    const b = e.target.closest ? e.target.closest('[data-kact]') : null;
    if (!b || b.disabled) return;
    const act = b.getAttribute('data-kact');
    if (act === 'home') { clearPending(); game = null; view = K.hero ? 'home' : 'hero'; paint(); return; }
    if (act === 'play') { clearPending(); game = null; view = 'play'; paint(); return; }
    if (act === 'words') { wordsTheme = ''; view = 'words'; paint(); return; }
    if (act === 'stickers') { view = 'stickers'; paint(); return; }
    if (act === 'parent') { requestParent(); return; }
    if (act === 'hero') {
      K.hero = b.getAttribute('data-hero');
      save();
      if (heroChange) { heroChange = false; view = 'parent'; } else view = 'home';
      paint();
      return;
    }
    if (act === 'pick-theme') { playTheme = b.getAttribute('data-theme'); K.theme = playTheme; save(); paint(); return; }
    if (act === 'open-theme') { wordsTheme = b.getAttribute('data-theme'); paint(); return; }
    if (act === 'speak') {
      const term = b.getAttribute('data-word');
      if (K.sound === false) { app.toast('Звук выключен 🔇'); return; }
      speakKids(term);
      return;
    }
    if (act === 'start') { startGame(b.getAttribute('data-game')); return; }
    if (act === 'again' && game) { startGame(game.type); return; }
    if (act === 'limit') { K.limitMin = Number(b.getAttribute('data-limit')) || 0; save(); paint(); return; }
    if (act === 'sound') { K.sound = !(K.sound !== false); speech.setEnabled(K.sound); save(); paint(); return; }
    if (act === 'diff') { K.difficulty = b.getAttribute('data-diff') === 'easy' ? 'easy' : 'normal'; save(); paint(); return; }
    if (act === 'save-name') {
      const el = root.querySelector('#k-name');
      K.name = el ? String(el.value || '').trim().slice(0, 30) : '';
      save();
      app.toast('Имя сохранено');
      paint();
      return;
    }
    if (act === 'change-hero') { heroChange = true; view = 'hero'; paint(); return; }
    if (act === 'change-pin') {
      openPinSetup({ title: 'Сменить PIN родителя', after: () => { app.toast('PIN сохранён'); paint(); } });
      return;
    }
    if (act === 'exit-normal') { exitToNormal(); return; }
    if (!game || game.done || game.locked) return;

    if (act === 'pair-word') {
      if (game.type !== 'pairs') return;
      game.picked = b.getAttribute('data-term');
      game.msg = '';
      paint();
      return;
    }
    if (act === 'pair-pic') {
      if (game.type !== 'pairs') return;
      if (!game.picked) { game.msg = 'Сначала выбери слово слева'; paint(); return; }
      const term = b.getAttribute('data-term');
      const pair = game.pairs.find(p => p.w.term === game.picked);
      if (!pair) return;
      if (term === game.picked) {
        pair.done = true;
        game.picked = null;
        if (pair.star) { game.stars += 1; game.msg = 'Молодец! ⭐'; } else game.msg = 'Есть! 💛';
        recordWord(pair.w, pair.star);
        if (game.pairs.every(p => p.done)) {
          game.locked = true;
          game.round += 1;
          paint();
          const allDone = game.round * 3 >= game.words.length;
          schedule(() => {
            if (!game) return;
            if (allDone) finishGame();
            else { game.locked = false; setupPairs(); paint(); }
          }, 650);
        } else paint();
      } else {
        game.mistakes += 1;
        pair.star = false;
        game.picked = null;
        game.msg = 'Не эта картинка. Попробуй ещё! 💛';
        paint();
      }
      return;
    }
    if (act === 'opt') {
      if (game.type !== 'choose' || game.answered) return;
      const val = b.getAttribute('data-val');
      if (val === game.q.translation) { resolveSuccess(); return; }
      game.mistakes += 1;
      game.firstTry = false;
      if (game.wrongPicks.indexOf(val) === -1) game.wrongPicks.push(val);
      game.msg = 'Почти! Попробуй ещё 💛';
      paint();
      return;
    }
    if (act === 'pic-opt') {
      if (game.type !== 'listen' || game.answered) return;
      const term = b.getAttribute('data-term');
      if (term === game.q.term) { resolveSuccess(); return; }
      game.mistakes += 1;
      game.firstTry = false;
      if (game.wrongPicks.indexOf(term) === -1) game.wrongPicks.push(term);
      game.msg = 'Попробуй ещё 💛';
      paint();
      return;
    }
    if (act === 'hear') {
      if (game.q) { if (!speech.canSpeak()) { app.toast('Звук не поддерживается'); return; } if (K.sound === false) { app.toast('Звук выключен 🔇'); return; } speakKids(game.q.term); }
      return;
    }
    if (act === 'letter') {
      if (game.type !== 'build' || game.answered) return;
      const i = Number(b.getAttribute('data-i'));
      if (game.pickedLetters.indexOf(i) !== -1) return;
      game.pickedLetters.push(i);
      const letters = game.letters || [];
      if (game.pickedLetters.length === letters.length) {
        const word = game.pickedLetters.map(x => letters[x]).join('').toLowerCase();
        if (word === lettersOf(game.q.term).join('').toLowerCase()) { resolveSuccess(); return; }
        game.firstTry = false;
        game.mistakes += 1;
        game.hint = (game.hint || 0) + 1;
        game.pickedLetters = [];
        game.msg = 'Почти! Попробуй ещё 💛';
      }
      paint();
      return;
    }
    if (act === 'undo') {
      if (game.type !== 'build' || game.answered) return;
      game.pickedLetters.pop();
      paint();
    }
  }

  function onSubmit(e) {
    if (e.target && e.target.id === 'k-write-form') {
      e.preventDefault();
      const inp = e.target.querySelector('#k-write-input');
      submitWrite(inp ? inp.value : '');
    }
  }

  /* ---------- Монтирование экрана ---------- */
  function mount(el) {
    root = el;
    K = load();
    view = K.hero ? 'home' : 'hero';
    heroChange = false;
    wordsTheme = '';
    game = null;
    playTheme = pickTheme();
    if (speech.setLang) speech.setLang(app.langInfo().id);
    lastScrollKey = '';
    handlers = { click: onClick, submit: onSubmit };
    root.addEventListener('click', handlers.click);
    root.addEventListener('submit', handlers.submit);
    paint();
    startTimers();
    return function unmount() {
      flushTick();
      clearPending();
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      tickStart = 0;
      if (root && handlers) {
        root.removeEventListener('click', handlers.click);
        root.removeEventListener('submit', handlers.submit);
      }
      root = null;
      handlers = null;
      game = null;
    };
  }

  const views = kidsViews({
    get K() { return K; },
    get game() { return game; },
    get heroChange() { return heroChange; },
    get playTheme() { return playTheme; },
    get wordsTheme() { return wordsTheme; },
    esc, dateKey, heroOf, themeOf, themes, levelInfo, streakOf, wordStats, wordByTerm, todayRec, canHear
  });

  return {
    activate, deactivate, isActive, shouldAutoEnter, requestEnter, requestParent,
    mount, openPinSetup, askPin, save, load, limitReached
  };
})();

// Экран маршрута #/kids: в активном режиме показывает детский экран, иначе просит PIN.
const screenKids = {
  render(root, route) {
    if (!kids.isActive()) {
      root.innerHTML = '<div class="empty gate"><div class="empty-emoji" aria-hidden="true">🧒</div>' +
        '<div class="empty-title">Детский режим</div>' +
        '<p class="small">Вход в детский режим — по PIN или вопросу родителя.</p>' +
        '<button type="button" class="btn btn-primary" id="kids-enter">Ввести PIN</button></div>';
      const b = root.querySelector('#kids-enter');
      if (b) b.addEventListener('click', () => kids.requestEnter());
      kids.requestEnter();
      return;
    }
    return kids.mount(root);
  }
};
