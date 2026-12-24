// Отрисовка экранов детского режима (HTML-шаблоны). Ядро — js/kids.js.
const kidsViews = (api) => {
  const D = KIDS_DATA;
  const GAME_WORDS = 6;
  const esc = api.esc;
  function isLetter(ch) {
    try { return /[\p{L}\p{N}]/u.test(ch); } catch (e) { return /[A-Za-z0-9]/.test(ch); }
  }

  function topBar(backLabel, backAct, title) {
    return '<div class="k-topbar">' +
      (backAct
        ? '<button type="button" class="k-back" data-kact="' + backAct + '">← ' + esc(backLabel) + '</button>'
        : '<span class="k-brand">🧒 Детский режим</span>') +
      (title ? '<span class="k-title">' + esc(title) + '</span>' : '') +
      '<span class="k-stars" aria-label="Звёзды">⭐ <b>' + (Number(api.K.totalStars) || 0) + '</b></span>' +
    '</div>';
  }
  function homeBar() {
    return '<div class="k-homebar"><button type="button" class="k-home-btn" data-kact="home">🏠 Домой</button></div>';
  }
  function msgHtml() {
    if (!api.game || !api.game.msg) return '';
    const good = String(api.game.msg).indexOf('⭐') !== -1;
    return '<div class="k-msg' + (good ? ' is-good' : '') + '" role="status">' + esc(api.game.msg) + '</div>';
  }

  function viewHero() {
    return '<div class="k-choice">' +
      '<div class="k-choice-head"><h1>Кто будет с тобой учить слова?</h1><p class="k-choice-sub">Выбери героя. Его можно поменять в родительском уголке.</p></div>' +
      '<div class="k-hero-grid">' +
        D.heroes.map(h =>
          '<button type="button" class="k-hero-card' + (api.K.hero === h.id ? ' is-active' : '') + '" data-kact="hero" data-hero="' + h.id + '" style="--hc:' + h.color + '">' +
            '<span class="k-hero-emoji" aria-hidden="true">' + h.emoji + '</span>' +
            '<span class="k-hero-title">' + esc(h.name) + '</span>' +
            '<span class="k-hero-about">' + esc(h.about) + '</span>' +
          '</button>'
        ).join('') +
      '</div>' +
      (api.heroChange ? '<button type="button" class="k-link-btn" data-kact="parent">← Назад к родителям</button>' : '') +
    '</div>';
  }

  function viewHome() {
    const hero = api.heroOf(api.K.hero) || D.heroes[0];
    const lv = api.levelInfo(Number(api.K.totalStars) || 0);
    const streak = api.streakOf(api.K);
    const day = api.todayRec(api.K);
    const greetings = ['Поиграем?', 'Я рад тебя видеть!', 'Что будем учить?', 'Ты молодец!', 'Начнём?'];
    const hello = (api.K.name ? 'Привет, ' + api.K.name + '! ' : 'Привет! ') + greetings[(Number(day.games) || 0) % greetings.length];
    return '<div class="k-home">' +
      '<div class="k-top">' +
        '<span class="k-brand">🧒 Детский режим</span>' +
        '<span class="k-stars" aria-label="Звёзды">⭐ <b>' + (Number(api.K.totalStars) || 0) + '</b></span>' +
      '</div>' +
      '<section class="k-hero-card-big" style="--hc:' + hero.color + '">' +
        '<div class="k-mascot" aria-hidden="true"><span class="k-mascot-emoji">' + hero.emoji + '</span>' + (lv.badge ? '<span class="k-mascot-badge">' + lv.badge + '</span>' : '') + '</div>' +
        '<div class="k-hero-name">' + esc(hero.name) + '</div>' +
        '<div class="k-hero-say">' + esc(hello) + '</div>' +
        '<div class="k-level">Уровень ' + lv.level + (lv.nextAt != null ? ' · до следующего: ' + lv.left + ' ⭐' : ' · самый большой! 🎉') + '</div>' +
        (streak ? '<div class="k-streak">🔥 ' + streak + ' ' + (streak === 1 ? 'день' : (streak < 5 ? 'дня' : 'дней')) + ' подряд</div>' : '') +
      '</section>' +
      '<div class="k-big-btns">' +
        '<button type="button" class="k-big k-big-play" data-kact="play"><span class="k-big-ico" aria-hidden="true">🎮</span><span>Играть</span></button>' +
        '<button type="button" class="k-big k-big-words" data-kact="words"><span class="k-big-ico" aria-hidden="true">📚</span><span>Мои слова</span></button>' +
        '<button type="button" class="k-big k-big-stick" data-kact="stickers"><span class="k-big-ico" aria-hidden="true">🏆</span><span>Наклейки</span></button>' +
      '</div>' +
      '<button type="button" class="k-parent-link" data-kact="parent">Для родителей</button>' +
    '</div>';
  }

  function viewPlay() {
    const theme = api.themeOf(api.playTheme);
    return '<div class="k-sub">' +
      topBar('Домой', 'home', 'Игры') +
      '<div class="k-theme-scroll" role="group" aria-label="Тема">' +
        api.themes().map(t =>
          '<button type="button" class="k-theme-chip' + (t.id === api.playTheme ? ' is-active' : '') + '" data-kact="pick-theme" data-theme="' + t.id + '">' +
            '<span aria-hidden="true">' + t.icon + '</span> ' + esc(t.title) + '</button>'
        ).join('') +
      '</div>' +
      '<p class="k-section-note">Тема: <b>' + esc(theme.title) + '</b> · в игре будет ' + GAME_WORDS + ' слов</p>' +
      '<div class="k-games">' +
        D.games.map(g =>
          '<button type="button" class="k-game-card" data-kact="start" data-game="' + g.id + '">' +
            '<span class="k-game-ico" aria-hidden="true">' + g.icon + '</span>' +
            '<span class="grow"><span class="k-game-title">' + esc(g.title) + '</span><span class="k-game-desc">' + esc(g.desc) + '</span></span>' +
            '<span class="k-game-go" aria-hidden="true">▶</span>' +
          '</button>'
        ).join('') +
      '</div>' +
      homeBar() +
    '</div>';
  }

  function viewWords() {
    if (!api.wordsTheme) {
      return '<div class="k-sub">' +
        topBar('Домой', 'home', 'Мои слова') +
        '<p class="k-section-note">Выбери тему. В каждой теме 10 слов с картинкой, озвучкой и фразой.</p>' +
        '<div class="k-theme-grid">' +
          api.themes().map(t =>
            '<button type="button" class="k-theme-card" data-kact="open-theme" data-theme="' + t.id + '">' +
              '<span class="k-theme-ico" aria-hidden="true">' + t.icon + '</span>' +
              '<span class="k-theme-name">' + esc(t.title) + '</span>' +
              '<span class="k-theme-count">' + t.words.length + ' слов</span>' +
            '</button>'
          ).join('') +
        '</div>' +
        homeBar() +
      '</div>';
    }
    const theme = api.themeOf(api.wordsTheme);
    return '<div class="k-sub">' +
      topBar('Темы', 'words', theme.title) +
      '<div class="k-word-list">' +
        theme.words.map(w =>
          '<article class="k-word-card">' +
            '<span class="k-word-emoji" aria-hidden="true">' + w.emoji + '</span>' +
            '<div class="grow">' +
              '<div class="k-word-term">' + esc(w.term) + '</div>' +
              (w.transcription ? '<div class="k-word-phon">' + esc(w.transcription) + '</div>' : '') +
              '<div class="k-word-tr">' + esc(w.translation) + '</div>' +
              '<div class="k-word-phrase">' + esc(w.phrase) + '</div>' +
            '</div>' +
            '<button type="button" class="k-hear-btn k-hear-small" data-kact="speak" data-word="' + esc(w.term) + '" aria-label="Произнести ' + esc(w.term) + '">🔊</button>' +
          '</article>'
        ).join('') +
      '</div>' +
      homeBar() +
    '</div>';
  }

  function viewStickers() {
    const hero = api.heroOf(api.K.hero) || D.heroes[0];
    const lv = api.levelInfo(Number(api.K.totalStars) || 0);
    const streak = api.streakOf(api.K);
    const day = api.todayRec(api.K);
    const todayStars = Number(day.stars) || 0;
    const earned = api.K.stickers || [];
    const diploma = todayStars >= 3
      ? '<section class="k-diploma">' +
          '<div class="k-diploma-emoji" aria-hidden="true">🎓</div>' +
          '<div class="k-diploma-title">Диплом дня</div>' +
          '<div class="k-diploma-name">Награждается: <b>' + esc(api.K.name || 'юный знаток') + '</b></div>' +
          '<div class="k-diploma-meta">' + app.fmtDate(Date.now()) + ' · ⭐ ' + todayStars + ' звёзд сегодня</div>' +
          '<div class="k-diploma-hero" aria-hidden="true">' + hero.emoji + '</div>' +
        '</section>'
      : '<section class="k-diploma is-locked">' +
          '<div class="k-diploma-emoji" aria-hidden="true">🎓</div>' +
          '<div class="k-diploma-title">Диплом дня</div>' +
          '<div class="k-diploma-meta">Собери 3 ⭐ сегодня и получи диплом дня. Уже есть: ' + todayStars + ' ⭐</div>' +
        '</section>';
    return '<div class="k-sub">' +
      topBar('Домой', 'home', 'Наклейки') +
      '<div class="k-stats-row">' +
        '<div class="k-stat"><div class="k-stat-val">⭐ ' + (Number(api.K.totalStars) || 0) + '</div><div class="k-stat-lbl">Звёзд всего</div></div>' +
        '<div class="k-stat"><div class="k-stat-val">🔥 ' + streak + '</div><div class="k-stat-lbl">Дней подряд</div></div>' +
        '<div class="k-stat"><div class="k-stat-val">' + hero.emoji + ' ' + lv.level + '</div><div class="k-stat-lbl">Уровень героя</div></div>' +
      '</div>' +
      diploma +
      '<h2 class="k-h2">Мои наклейки</h2>' +
      '<div class="k-sticker-grid">' +
        D.stickers.map(s => {
          const has = earned.indexOf(s.id) !== -1;
          return '<div class="k-sticker' + (has ? ' is-earned' : ' is-locked') + '">' +
            '<span class="k-sticker-ico" aria-hidden="true">' + (has ? s.icon : '🔒') + '</span>' +
            '<span class="k-sticker-title">' + esc(s.title) + '</span>' +
            '<span class="k-sticker-desc">' + esc(s.desc) + '</span>' +
          '</div>';
        }).join('') +
      '</div>' +
      homeBar() +
    '</div>';
  }

  function viewParent() {
    const day = api.todayRec(api.K);
    const ws = api.wordStats(api.K);
    const terms = Object.keys(ws);
    const learned = terms.filter(t => ws[t].c > 0);
    const wrong = terms.filter(t => ws[t].w > 0).sort((a, b) => ws[b].w - ws[a].w).slice(0, 8);
    const minutesToday = Math.round((Number(day.seconds) || 0) / 60 * 10) / 10;
    const hero = api.heroOf(api.K.hero) || D.heroes[0];
    const weekNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const weekRows = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const rec = api.K.days[api.dateKey(d)] || {};
      weekRows.push('<div class="k-week-row' + (i === 0 ? ' is-today' : '') + '">' +
        '<span class="k-week-day">' + (i === 0 ? 'Сегодня' : weekNames[d.getDay()] + ' ' + app.fmtDate(d.getTime()).slice(0, 5)) + '</span>' +
        '<span class="k-week-val">' + Math.round((Number(rec.seconds) || 0) / 60) + ' мин · ⭐ ' + (Number(rec.stars) || 0) + ' · 🎮 ' + (Number(rec.games) || 0) + '</span>' +
      '</div>');
    }
    const limitBtns = [15, 20, 30, 0].map(n =>
      '<button type="button" class="k-seg-btn' + (Number(api.K.limitMin) === n ? ' is-active' : '') + '" data-kact="limit" data-limit="' + n + '">' + (n === 0 ? 'Без лимита' : n + ' мин') + '</button>'
    ).join('');
    const diffBtns =
      '<button type="button" class="k-seg-btn' + (api.K.difficulty !== 'easy' ? ' is-active' : '') + '" data-kact="diff" data-diff="normal">Обычный</button>' +
      '<button type="button" class="k-seg-btn' + (api.K.difficulty === 'easy' ? ' is-active' : '') + '" data-kact="diff" data-diff="easy">Лёгкий (с подсказками)</button>';
    const wordsLine = (arr, cls) => arr.length
      ? '<div class="k-words-chips">' + arr.map(t => {
          const w = api.wordByTerm(t);
          return '<span class="k-word-chip ' + cls + '">' + esc(w ? w.emoji + ' ' + w.term + ' — ' + w.translation : t) + '</span>';
        }).join('') + '</div>'
      : '<p class="k-muted">Пока пусто — поиграйте с ребёнком.</p>';
    return '<div class="k-sub k-parent">' +
      topBar('К ребёнку', 'home', 'Родительский уголок') +
      '<section class="k-pcard">' +
        '<h2 class="k-h2">Сегодня</h2>' +
        '<div class="k-stats-row">' +
          '<div class="k-stat"><div class="k-stat-val">' + minutesToday + ' мин</div><div class="k-stat-lbl">Занятий' + (api.K.limitMin ? ' из ' + api.K.limitMin : '') + '</div></div>' +
          '<div class="k-stat"><div class="k-stat-val">⭐ ' + (Number(day.stars) || 0) + '</div><div class="k-stat-lbl">Звёзд</div></div>' +
          '<div class="k-stat"><div class="k-stat-val">' + (Number(day.games) || 0) + '</div><div class="k-stat-lbl">Игр</div></div>' +
          '<div class="k-stat"><div class="k-stat-val">' + (Number(day.correct) || 0) + ' / ' + (Number(day.answers) || 0) + '</div><div class="k-stat-lbl">Верных ответов</div></div>' +
        '</div>' +
      '</section>' +
      '<section class="k-pcard">' +
        '<h2 class="k-h2">За неделю</h2>' + weekRows.join('') +
      '</section>' +
      '<section class="k-pcard">' +
        '<h2 class="k-h2">Слова</h2>' +
        '<p class="k-muted">Выученные слова:</p>' + wordsLine(learned.slice(-12), 'is-good') +
        '<p class="k-muted">Где ошибается:</p>' + wordsLine(wrong, 'is-bad') +
      '</section>' +
      '<section class="k-pcard">' +
        '<h2 class="k-h2">Настройки</h2>' +
        '<div class="k-prow"><span class="k-plabel">Лимит времени в день</span><div class="k-seg">' + limitBtns + '</div></div>' +
        '<div class="k-prow"><span class="k-plabel">Звук и озвучка</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-kact="sound">' + (api.K.sound !== false ? '🔊 Включён' : '🔇 Выключен') + '</button></div>' +
        '<div class="k-prow"><span class="k-plabel">Сложность</span><div class="k-seg">' + diffBtns + '</div></div>' +
        '<div class="k-prow k-prow-col"><label class="k-plabel" for="k-name">Имя для диплома (хранится только в браузере)</label>' +
          '<div class="k-name-row"><input class="input" id="k-name" maxlength="30" autocomplete="off" placeholder="Например, Миша" value="' + esc(api.K.name || '') + '">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-kact="save-name">Сохранить</button></div></div>' +
        '<div class="k-prow"><span class="k-plabel">Герой: ' + hero.emoji + ' ' + esc(hero.name) + '</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-kact="change-hero">Сменить героя</button></div>' +
        '<div class="k-prow"><span class="k-plabel">PIN родителя' + (api.K.question ? ' · есть секретный вопрос' : '') + '</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-kact="change-pin">Сменить PIN</button></div>' +
      '</section>' +
      '<section class="k-pcard">' +
        '<button type="button" class="btn btn-danger btn-block" data-kact="exit-normal">Выйти в обычный режим</button>' +
        '<p class="k-muted k-small" style="margin-top:10px">Чтобы выключить детский режим насовсем, выберите «Подросток» в настройках обычного режима. Детский режим не использует аккаунт и ничего не отправляет в интернет: имя, герой, звёзды и результаты хранятся только в этом браузере.</p>' +
      '</section>' +
      homeBar() +
    '</div>';
  }

  function viewRest() {
    const day = api.todayRec(api.K);
    return '<div class="k-rest">' +
      '<div class="k-rest-emoji" aria-hidden="true">🌙</div>' +
      '<h1>Пора отдохнуть!</h1>' +
      '<p>Ты сегодня молодец! Время игры на сегодня закончилось.</p>' +
      '<div class="k-rest-stars">⭐ ' + (Number(day.stars) || 0) + ' звёзд сегодня</div>' +
      '<button type="button" class="k-parent-link" data-kact="parent">Для родителей</button>' +
    '</div>';
  }

  function viewGame() {
    if (!api.game) return viewPlay();
    const gmeta = D.games.find(g => g.id === api.game.type) || { title: '', icon: '' };
    if (api.game.done) {
      const hero = api.heroOf(api.K.hero) || D.heroes[0];
      const bonusHtml = api.game.bonus ? '<div class="k-result-bonus">Без ошибок! +1 ⭐</div>' : '';
      const stickersHtml = (api.game.newStickers || []).length
        ? '<div class="k-result-new">' + api.game.newStickers.map(s => '<span class="k-new-sticker">' + s.icon + ' ' + esc(s.title) + '</span>').join('') + '</div>'
        : '';
      return '<div class="k-sub">' +
        topBar('К играм', 'play', gmeta.title) +
        '<section class="k-result">' +
          '<div class="k-result-hero" aria-hidden="true">' + hero.emoji + ' <span>' + hero.emoji + '</span></div>' +
          '<h1 class="k-result-title">Молодец!</h1>' +
          '<div class="k-result-stars">⭐ +' + api.game.gained + '</div>' +
          bonusHtml +
          '<p class="k-result-sub">' + esc(hero.name) + ' гордится тобой! Всего звёзд: ' + (Number(api.K.totalStars) || 0) + '</p>' +
          stickersHtml +
          '<div class="k-result-actions">' +
            '<button type="button" class="k-big k-big-play" data-kact="again">🔁 Ещё раз</button>' +
            '<button type="button" class="k-big k-big-words" data-kact="play">🎮 К играм</button>' +
          '</div>' +
        '</section>' +
        homeBar() +
      '</div>';
    }
    const total = api.game.words.length;
    let head = topBar('К играм', 'play', gmeta.title);
    let body = '';
    if (api.game.type === 'pairs') {
      const doneOf = t => api.game.pairs.some(p => p.w.term === t && p.done);
      body =
        '<p class="k-game-hint">Нажми на слово, потом на его картинку.</p>' +
        '<div class="k-pairs-cols">' +
          '<div class="k-pairs-col">' +
            api.game.pairs.map(p =>
              '<button type="button" class="k-pair-word' + (api.game.picked === p.w.term ? ' is-picked' : '') + (p.done ? ' is-done' : '') + '" data-kact="pair-word" data-term="' + esc(p.w.term) + '"' + (p.done ? ' disabled' : '') + '>' + esc(p.w.term) + '</button>'
            ).join('') +
          '</div>' +
          '<div class="k-pairs-col">' +
            api.game.rights.map(w =>
              '<button type="button" class="k-pair-pic' + (doneOf(w.term) ? ' is-done' : '') + '" data-kact="pair-pic" data-term="' + esc(w.term) + '" aria-label="Картинка"' + (doneOf(w.term) ? ' disabled' : '') + '>' + w.emoji + '</button>'
            ).join('') +
          '</div>' +
        '</div>' +
        '<div class="k-progress"><div class="k-progress-bar" style="width:' + Math.round((api.game.round * 3 + api.game.pairs.filter(p => p.done).length) / total * 100) + '%"></div></div>' +
        msgHtml();
    } else if (api.game.type === 'choose') {
      const q = api.game.q;
      body =
        '<div class="k-question">' +
          '<div class="k-q-emoji" aria-hidden="true">' + q.emoji + '</div>' +
          '<div class="k-q-word">' + esc(q.term) + '</div>' +
          '<div class="k-q-sub">Как переводится это слово?</div>' +
        '</div>' +
        '<div class="k-opts">' +
          api.game.options.map(o => {
            const isWrong = api.game.wrongPicks.indexOf(o) !== -1;
            const isRight = api.game.answered && o === q.translation;
            return '<button type="button" class="k-opt' + (isWrong ? ' is-wrong' : '') + (isRight ? ' is-correct' : '') + '" data-kact="opt" data-val="' + esc(o) + '"' + (isWrong || api.game.locked ? ' disabled' : '') + '>' + esc(o) + '</button>';
          }).join('') +
        '</div>' +
        msgHtml();
    } else if (api.game.type === 'build') {
      const q = api.game.q;
      const letters = api.game.letters || [];
      const picked = api.game.pickedLetters || [];
      const showFirst = (api.K.difficulty === 'easy' || api.game.hint >= 1) && !api.game.answered;
      const slots = letters.map((ch, i) =>
        '<span class="k-slot' + (i < picked.length ? ' is-filled' : '') + (i === 0 && picked.length === 0 && showFirst ? ' is-hint' : '') + '">' +
          (i < picked.length ? esc(letters[picked[i]]) : (i === 0 && showFirst ? esc(ch) : '·')) +
        '</span>'
      ).join('');
      const order = api.game.tileOrder || letters.map((ch, i) => i);
      const tiles = order.map(x => {
        const i = x, ch = letters[i];
        return picked.indexOf(i) !== -1 ? '' :
        '<button type="button" class="k-tile" data-kact="letter" data-i="' + i + '"' + (api.game.locked ? ' disabled' : '') + '>' + esc(ch) + '</button>';
      }).join('');
      body =
        '<div class="k-question">' +
          '<div class="k-q-emoji" aria-hidden="true">' + q.emoji + '</div>' +
          '<div class="k-q-word">' + esc(q.translation) + '</div>' +
          '<div class="k-q-sub">Собери слово из букв</div>' +
        '</div>' +
        '<div class="k-slots" aria-label="Собранное слово">' + slots + '</div>' +
        '<div class="k-tiles">' + tiles + '</div>' +
        '<div class="k-build-actions">' +
          '<button type="button" class="btn btn-secondary" data-kact="undo"' + (picked.length ? '' : ' disabled') + '>⌫ Стереть</button>' +
        '</div>' +
        msgHtml();
    } else if (api.game.type === 'listen') {
      const q = api.game.q;
      const fallback = !api.canHear();
      body =
        '<div class="k-question">' +
          '<button type="button" class="k-hear-btn k-hear-big" data-kact="hear" aria-label="Прослушать слово">🔊</button>' +
          '<div class="k-q-sub">Послушай слово и выбери картинку</div>' +
          (fallback ? '<div class="k-q-word k-fallback-word">' + esc(q.term) + '</div><div class="k-q-sub">Звук недоступен или выключен — прочитай слово</div>' : '') +
        '</div>' +
        '<div class="k-pic-opts">' +
          api.game.options.map(w => {
            const isWrong = (api.game.wrongPicks || []).indexOf(w.term) !== -1;
            const isRight = api.game.answered && w.term === q.term;
            return '<button type="button" class="k-pic-opt' + (isWrong ? ' is-wrong' : '') + (isRight ? ' is-correct' : '') + '" data-kact="pic-opt" data-term="' + esc(w.term) + '" aria-label="Картинка"' + (isWrong || api.game.locked ? ' disabled' : '') + '><span class="k-pic-emoji" aria-hidden="true">' + w.emoji + '</span></button>';
          }).join('') +
        '</div>' +
        (api.game.answered ? '<div class="k-answer-line">' + esc(q.term) + ' — ' + esc(q.translation) + '</div>' : '') +
        msgHtml();
    } else if (api.game.type === 'write') {
      const q = api.game.q;
      const termChars = Array.from(String(q.term || ''));
      const lettersN = termChars.filter(isLetter).length;
      const hintOn = api.K.difficulty === 'easy' || api.game.hint >= 1;
      const mask = termChars.map((ch, i) => {
        if (!isLetter(ch)) return ch;
        if (i === 0 && hintOn) return ch;
        return '_';
      }).join(' ');
      const showAnswer = api.game.hint >= 2 && !api.game.answered;
      body =
        '<div class="k-question">' +
          '<div class="k-q-emoji" aria-hidden="true">' + q.emoji + '</div>' +
          '<div class="k-q-word">' + esc(q.translation) + '</div>' +
          '<button type="button" class="k-hear-btn k-hear-small" data-kact="hear" aria-label="Прослушать слово">🔊</button>' +
        '</div>' +
        '<form id="k-write-form" class="k-write-form" autocomplete="off" novalidate>' +
          '<input id="k-write-input" class="k-write-input" maxlength="40" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Напиши слово ' + esc(app.langInfo().how) + '" aria-label="Напиши слово ' + esc(app.langInfo().how) + '"' + (api.game.locked ? ' disabled' : '') + '>' +
          '<button type="submit" class="k-big k-big-play k-write-ok"' + (api.game.locked ? ' disabled' : '') + '>Проверить</button>' +
        '</form>' +
        (api.game.lastTry ? '<div class="k-msg">Ты написал(а): «' + esc(api.game.lastTry) + '». Попробуй ещё 💛</div>' : '') +
        (showAnswer
          ? '<div class="k-hint-box">Правильно: <b>' + esc(q.term) + '</b></div>'
          : (hintOn ? '<div class="k-hint-box">Подсказка: ' + esc(mask) + ' (' + lettersN + ' букв)</div>' : '')) +
        msgHtml();
    }
    const counter = (api.game.type === 'pairs')
      ? 'Раунд ' + (api.game.round + 1) + ' из ' + Math.ceil(total / 3)
      : 'Вопрос ' + Math.min(total, api.game.idx + 1) + ' из ' + total;
    return '<div class="k-sub k-game">' +
      head +
      '<div class="k-game-bar"><span class="k-game-count">' + counter + '</span><span class="k-game-star">⭐ ' + api.game.stars + '</span></div>' +
      '<div class="k-progress"><div class="k-progress-bar" style="width:' + Math.round((api.game.type === 'pairs' ? (api.game.round * 3 + api.game.pairs.filter(p => p.done).length) : api.game.idx) / total * 100) + '%"></div></div>' +
      body +
      homeBar() +
    '</div>';
  }

  return { viewHero, viewHome, viewPlay, viewWords, viewStickers, viewParent, viewRest, viewGame };
};
