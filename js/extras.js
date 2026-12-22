// Дополнительные данные LingoCards: тесты, обучение, карточки (избранное/сложные),
// активность по дням, достижения, попытки тестов и мини-игры. Хранятся в localStorage.
const extras = (() => {
  const KEY = 'lexi.extras.v1';
  const MAX_ATTEMPTS = 20;
  function now() { return Date.now(); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function dayStr(input) {
    const d = (input instanceof Date) ? input : (typeof input === 'number' ? new Date(input) : new Date());
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function defaultData() {
    return { schemaVersion: 1, tests: [], learning: { lessons: {} }, cards: {}, activity: { days: {} }, attempts: [], achievements: {}, games: { lightning: 0, hangman: 0 }, updatedAt: 0 };
  }
  function emptyDay() { return { answers: 0, correct: 0, sessions: 0, tests: 0, lessons: 0, games: 0 }; }
  function normalizeDay(d) {
    const out = emptyDay();
    if (d && typeof d === 'object') {
      Object.keys(out).forEach(k => { out[k] = Math.max(0, Number(d[k]) || 0); });
    }
    return out;
  }
  function normalize(d) {
    const out = defaultData();
    if (!d || typeof d !== 'object') return out;
    if (Array.isArray(d.tests)) out.tests = d.tests.filter(t => t && typeof t === 'object' && typeof t.id === 'string' && Array.isArray(t.blocks));
    if (d.learning && typeof d.learning === 'object' && d.learning.lessons && typeof d.learning.lessons === 'object') {
      Object.keys(d.learning.lessons).forEach(k => {
        const l = d.learning.lessons[k];
        if (l && typeof l === 'object') out.learning.lessons[k] = { step: Math.max(0, Number(l.step) || 0), done: !!l.done, score: Math.max(0, Number(l.score) || 0), updatedAt: Number(l.updatedAt) || 0 };
      });
    }
    if (d.cards && typeof d.cards === 'object') {
      Object.keys(d.cards).forEach(k => {
        const c = d.cards[k];
        if (!c || typeof c !== 'object' || k.indexOf('::') < 1) return;
        const fav = !!c.favorite, dif = !!c.difficult;
        if (fav || dif) out.cards[k] = { favorite: fav, difficult: dif };
      });
    }
    if (d.activity && d.activity.days && typeof d.activity.days === 'object') {
      Object.keys(d.activity.days).forEach(k => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k)) out.activity.days[k] = normalizeDay(d.activity.days[k]);
      });
    }
    if (Array.isArray(d.attempts)) out.attempts = d.attempts.filter(a => a && typeof a === 'object' && a.id).slice(0, MAX_ATTEMPTS);
    if (d.achievements && typeof d.achievements === 'object') {
      Object.keys(d.achievements).forEach(k => { const v = Number(d.achievements[k]); if (v > 0) out.achievements[k] = v; });
    }
    if (d.games && typeof d.games === 'object') out.games = { lightning: Math.max(0, Number(d.games.lightning) || 0), hangman: Math.max(0, Number(d.games.hangman) || 0) };
    out.updatedAt = Number(d.updatedAt) || 0;
    return out;
  }

  let data = defaultData();
  let saveTimer = null;
  let muted = false;

  function load() {
    let d;
    try { d = normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { d = defaultData(); }
    Object.keys(data).forEach(k => { delete data[k]; });
    Object.assign(data, d);
    return data;
  }
  function save(opts) {
    data.updatedAt = now();
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {
      if (typeof app !== 'undefined' && app.showBanner) app.showBanner(i18n.t('msg.saveError'));
    }
    if (!muted && !(opts && opts.silent) && typeof cloud !== 'undefined' && cloud.scheduleSync) cloud.scheduleSync();
  }
  function saveSoon() {
    if (saveTimer || muted) return;
    saveTimer = setTimeout(() => { saveTimer = null; save(); }, 400);
  }
  function flush() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    data.updatedAt = now();
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* уже показали плашку */ }
  }

  /* ---------- Активность по дням, серия, цель ---------- */
  function addDaily(field, n) {
    const k = dayStr();
    const day = data.activity.days[k] || (data.activity.days[k] = emptyDay());
    day[field] = Math.max(0, (day[field] || 0) + (n == null ? 1 : Number(n) || 0));
    saveSoon();
  }
  function today() { return data.activity.days[dayStr()] || emptyDay(); }
  function dayTotal(d) { return d ? (d.answers || 0) + (d.sessions || 0) + (d.tests || 0) + (d.lessons || 0) + (d.games || 0) : 0; }
  function streak() {
    let count = 0;
    const d = new Date();
    if (!dayTotal(data.activity.days[dayStr(d)])) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 4000; i++) {
      if (dayTotal(data.activity.days[dayStr(d)])) { count++; d.setDate(d.getDate() - 1); } else break;
    }
    return count;
  }
  function bestStreak() {
    const keys = Object.keys(data.activity.days).filter(k => dayTotal(data.activity.days[k]) > 0).sort();
    let best = 0, run = 0, prev = null;
    keys.forEach(k => {
      const t = new Date(k + 'T00:00:00').getTime();
      if (prev !== null && Math.round((t - prev) / 86400000) === 1) run++; else run = 1;
      prev = t;
      if (run > best) best = run;
    });
    return best;
  }
  function goal() { return Math.max(1, Number(state.settings.dailyGoal) || 20); }
  function series(n) {
    const out = [];
    const days = n || 14;
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = dayStr(d);
      const day = data.activity.days[k] || emptyDay();
      out.push({ key: k, label: pad2(d.getDate()), total: dayTotal(day), answers: day.answers || 0, correct: day.correct || 0 });
    }
    return out;
  }

  /* ---------- Избранное и сложные слова ---------- */
  function cardKey(setId, term) { return setId + '::' + term; }
  function getCard(setId, term) { return data.cards[cardKey(setId, term)] || { favorite: false, difficult: false }; }
  function setCard(setId, term, kind, value) {
    const k = cardKey(setId, term);
    const cur = data.cards[k] || { favorite: false, difficult: false };
    cur[kind] = (value === undefined) ? !cur[kind] : !!value;
    if (!cur.favorite && !cur.difficult) {
      delete data.cards[k];
      if (typeof cloud !== 'undefined' && cloud.queueDelete) cloud.queueDelete('cards', { set_id: setId, term });
    } else {
      data.cards[k] = { favorite: !!cur.favorite, difficult: !!cur.difficult };
    }
    save();
    return cur;
  }
  function cardWords(kind) {
    const out = [];
    Object.keys(data.cards).forEach(k => {
      const c = data.cards[k];
      if (!c[kind]) return;
      const i = k.indexOf('::');
      if (i < 1) return;
      const setId = k.slice(0, i), term = k.slice(i + 2);
      const set = app.getSet(setId);
      if (!set) return;
      const w = set.words.find(x => x.term === term);
      if (w) out.push({ setId, setTitle: set.title, word: w });
    });
    return out;
  }
  function cardsArray() {
    return Object.keys(data.cards).map(k => {
      const i = k.indexOf('::');
      const c = data.cards[k];
      return { set_id: k.slice(0, i), term: k.slice(i + 2), favorite: !!c.favorite, difficult: !!c.difficult };
    });
  }
  function cardsFromArray(arr) {
    const out = {};
    (arr || []).forEach(c => {
      if (!c || !c.set_id || !c.term) return;
      const fav = !!c.favorite, dif = !!c.difficult;
      if (fav || dif) out[c.set_id + '::' + c.term] = { favorite: fav, difficult: dif };
    });
    return out;
  }

  /* ---------- Тесты ---------- */
  const SHORT = { id: 't', title: 'n', description: 'd', sourceSetId: 's', createdAt: 'c', updatedAt: 'u', blocks: 'b', type: 'y', words: 'w', count: 'q', timeLimit: 'l', shuffle: 'h', term: 't', translation: 'r', transcription: 'p', example: 'e' };
  function cleanTestWord(w) {
    if (!w || typeof w !== 'object') return null;
    const term = String(w.term || '').trim().slice(0, 80);
    const translation = String(w.translation || '').trim().slice(0, 120);
    if (!term || !translation) return null;
    return { term, translation, transcription: String(w.transcription || '').trim().slice(0, 60), example: String(w.example || '').trim().slice(0, 200) };
  }
  function cleanBlock(b) {
    if (!b || typeof b !== 'object') return null;
    const type = String(b.type || '');
    if (typeof testTypes !== 'undefined' && !testTypes.has(type)) return null;
    const words = (Array.isArray(b.words) ? b.words : []).map(cleanTestWord).filter(Boolean).slice(0, 200);
    return {
      id: (typeof b.id === 'string' && b.id) ? b.id.slice(0, 64) : model.uid('blk'),
      type,
      sourceSetId: String(b.sourceSetId || '').slice(0, 64),
      words,
      count: Math.max(1, Math.min(100, Number(b.count) || 10)),
      timeLimit: Math.max(0, Math.min(900, Number(b.timeLimit) || 0)),
      shuffle: b.shuffle !== false
    };
  }
  function cleanTest(t, opts) {
    if (!t || typeof t !== 'object') return null;
    const title = String(t.title || '').trim().slice(0, 80);
    if (!title) return null;
    const o = opts || {};
    const tnow = now();
    const blocks = (Array.isArray(t.blocks) ? t.blocks : []).map(cleanBlock).filter(Boolean).slice(0, 30);
    return {
      id: o.keepId && typeof t.id === 'string' && t.id ? t.id.slice(0, 64) : model.uid('test'),
      title,
      description: String(t.description || '').trim().slice(0, 200),
      sourceSetId: String(t.sourceSetId || '').slice(0, 64),
      blocks,
      createdAt: Number(t.createdAt) || tnow,
      updatedAt: Number(t.updatedAt) || tnow
    };
  }
  /* ---------- Обмен с облаком и импорт/экспорт ---------- */
  function cloudPart() {
    return {
      tests: JSON.parse(JSON.stringify(data.tests)),
      cards: cardsArray(),
      learning: JSON.parse(JSON.stringify(data.learning)),
      activity: JSON.parse(JSON.stringify(data.activity)),
      attempts: JSON.parse(JSON.stringify(data.attempts)),
      achievements: Object.assign({}, data.achievements),
      games: Object.assign({}, data.games)
    };
  }
  function mergePart(part, replace) {
    if (!part || typeof part !== 'object') return;
    muted = true;
    try {
      if (Array.isArray(part.tests)) {
        const list = part.tests.map(t => cleanTest(t, { keepId: true })).filter(Boolean);
        if (replace) data.tests = list.slice(0, 100);
        else {
          list.forEach(t => {
            const i = data.tests.findIndex(x => x.id === t.id);
            if (i === -1) data.tests.push(t);
            else if ((t.updatedAt || 0) > (data.tests[i].updatedAt || 0)) data.tests[i] = t;
          });
          data.tests.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          data.tests = data.tests.slice(0, 100);
        }
      }
      if (Array.isArray(part.cards)) {
        const inc = cardsFromArray(part.cards);
        if (replace) data.cards = {};
        Object.keys(inc).forEach(k => {
          const cur = data.cards[k];
          data.cards[k] = cur ? { favorite: cur.favorite || inc[k].favorite, difficult: cur.difficult || inc[k].difficult } : inc[k];
        });
      } else if (part.cards && typeof part.cards === 'object') {
        if (replace) data.cards = cardsFromArray(cardsArrayOf(part.cards));
        else {
          const inc = cardsFromArray(cardsArrayOf(part.cards));
          Object.keys(inc).forEach(k => {
            const cur = data.cards[k];
            data.cards[k] = cur ? { favorite: cur.favorite || inc[k].favorite, difficult: cur.difficult || inc[k].difficult } : inc[k];
          });
        }
      }
      if (part.learning && part.learning.lessons && typeof part.learning.lessons === 'object') {
        if (replace) data.learning.lessons = {};
        Object.keys(part.learning.lessons).forEach(k => {
          const l = part.learning.lessons[k];
          if (!l || typeof l !== 'object') return;
          const cur = data.learning.lessons[k];
          const n = { step: Math.max(0, Number(l.step) || 0), done: !!l.done, score: Math.max(0, Number(l.score) || 0), updatedAt: Number(l.updatedAt) || 0 };
          if (!cur || !replace && n.updatedAt >= (cur.updatedAt || 0)) data.learning.lessons[k] = Object.assign({}, cur || {}, { done: !!(cur && cur.done) || n.done, step: Math.max(cur ? cur.step || 0 : 0, n.step), score: Math.max(cur ? cur.score || 0 : 0, n.score), updatedAt: Math.max(cur ? cur.updatedAt || 0 : 0, n.updatedAt) });
        });
      }
      if (part.activity && part.activity.days && typeof part.activity.days === 'object') {
        if (replace) data.activity.days = {};
        Object.keys(part.activity.days).forEach(k => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
          const inc = normalizeDay(part.activity.days[k]);
          const cur = data.activity.days[k] || emptyDay();
          Object.keys(emptyDay()).forEach(f => { cur[f] = Math.max(cur[f] || 0, inc[f] || 0); });
          data.activity.days[k] = cur;
        });
      }
      if (Array.isArray(part.attempts)) {
        if (replace) data.attempts = [];
        const ids = new Set(data.attempts.map(a => a.id));
        part.attempts.forEach(a => { if (a && a.id && !ids.has(a.id)) { data.attempts.push(a); ids.add(a.id); } });
        data.attempts.sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
        data.attempts = data.attempts.slice(0, MAX_ATTEMPTS);
      }
      if (part.achievements && typeof part.achievements === 'object') {
        if (replace) data.achievements = {};
        Object.keys(part.achievements).forEach(k => {
          const v = Number(part.achievements[k]) || 0;
          if (v > 0 && (!data.achievements[k] || v < data.achievements[k])) data.achievements[k] = v;
        });
      }
      if (part.games && typeof part.games === 'object') {
        data.games = { lightning: Math.max(data.games.lightning || 0, Number(part.games.lightning) || 0), hangman: Math.max(data.games.hangman || 0, Number(part.games.hangman) || 0) };
      }
      data.updatedAt = now();
    } finally {
      muted = false;
    }
  }
  function cardsArrayOf(obj) {
    return Object.keys(obj || {}).map(k => {
      const i = k.indexOf('::');
      if (i < 1) return null;
      return { set_id: k.slice(0, i), term: k.slice(i + 2), favorite: !!obj[k].favorite, difficult: !!obj[k].difficult };
    }).filter(Boolean);
  }
  function applyCloud(part, replace) { mergePart(part, replace); save({ silent: true }); }
  return {
    KEY, load, save, saveSoon, flush, normalize, now, dayStr, addDaily,
    _internals: { MAX_ATTEMPTS, save, saveSoon, cleanTest, cleanBlock, cleanTestWord, normalize, emptyDay, normalizeDay, cardsArrayOf, cardsFromArray, mergePart, defaultData },
    addDaily, today, streak, bestStreak, goal, series,
    getCard, setCard, cardWords,
    cleanTest, cleanBlock, cleanTestWord,
    cloudPart, applyCloud,
    get data() { return data; }
  };
})();
