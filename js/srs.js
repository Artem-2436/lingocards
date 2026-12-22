// Интервальное повторение: упрощённые коробки Лейтнера.
const srs = (() => {
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;
  // Интервалы для коробок 0..5
  const INTERVALS = [10 * MIN, 1 * DAY, 2 * DAY, 4 * DAY, 7 * DAY, 14 * DAY];
  const WRONG_DELAY = 10 * MIN;

  function key(setId, term) { return setId + '::' + term; }

  function emptyRecord() {
    return { box: 0, correctStreak: 0, wrongTotal: 0, correctTotal: 0, lastSeenAt: 0, dueAt: 0, learned: false };
  }

  function get(progress, setId, term) {
    const r = progress[key(setId, term)];
    return r ? r : emptyRecord();
  }

  // Записать ответ в прогресс (мутирует progress) и вернуть обновлённую запись
  function answer(progress, setId, term, correct, at) {
    const now = at || Date.now();
    const k = key(setId, term);
    const r = progress[k] || emptyRecord();
    if (correct) {
      r.correctStreak += 1;
      r.correctTotal += 1;
      r.box = Math.min(r.box + 1, 5);
      r.learned = r.correctStreak >= 3 && r.box >= 3;
    } else {
      r.correctStreak = 0;
      r.wrongTotal += 1;
      r.box = Math.max(r.box - 1, 0);
      r.learned = false;
    }
    r.lastSeenAt = now;
    r.dueAt = correct ? now + INTERVALS[r.box] : now + WRONG_DELAY;
    progress[k] = r;
    return r;
  }

  // Статус слова для списков: new | progress | learned
  function status(rec) {
    if (rec.learned) return 'learned';
    if (!rec.lastSeenAt) return 'new';
    return 'progress';
  }

  function isWeak(rec) {
    if (!rec.lastSeenAt) return false;
    return (rec.wrongTotal > 0 && !rec.learned) || rec.box <= 1;
  }

  // Слова с ошибками, которые ещё не выучены (для «Повторить ошибки»)
  function weakTerms(words, progress, setId) {
    return words.filter(w => {
      const r = get(progress, setId, w.term);
      return r.wrongTotal > 0 && !r.learned;
    });
  }

  // Перемешивание Фишера — Йетса (не мутирует исходный массив)
  function shuffle(arr, rnd) {
    const a = arr.slice();
    const r = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // Сборка сессии: (1) просроченные слабые, (2) новые, (3) остальные; внутри — перемешивание
  function pickSession(words, progress, setId, limit, opts) {
    const o = opts || {};
    const now = o.now || Date.now();
    const doShuffle = o.shuffle !== false;
    const overdueWeak = [], fresh = [], rest = [];
    words.forEach(w => {
      const r = progress[key(setId, w.term)] || emptyRecord();
      if (isWeak(r) && r.dueAt <= now) overdueWeak.push(w);
      else if (!r.lastSeenAt) fresh.push(w);
      else rest.push(w);
    });
    const order = arr => doShuffle ? shuffle(arr, o.rnd) : arr;
    let list = order(overdueWeak).concat(order(fresh), order(rest));
    const lim = Number(limit) > 0 ? Number(limit) : list.length;
    return list.slice(0, lim);
  }

  // Оценка за диктант на время: 90–100% — 5, 75–89% — 4, 60–74% — 3, <60% — 2
  function grade(accuracy) {
    const p = Math.round(accuracy * 100);
    if (p >= 90) return 5;
    if (p >= 75) return 4;
    if (p >= 60) return 3;
    return 2;
  }

  return { INTERVALS, WRONG_DELAY, key, emptyRecord, get, answer, status, isWeak, weakTerms, shuffle, pickSession, grade };
})();
