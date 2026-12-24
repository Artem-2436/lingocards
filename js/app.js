// Ядро приложения: состояние, хелперы, тема, доступ к наборам, навигация и рендер.
// Сессии — js/app-sessions.js, модальные окна и импорт — js/app-modals*.js.
const THEME_MEDIA = (window.matchMedia) ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let currentCleanup = null;
let lastPath = null;
let toastTimer = null;
let bannerVisible = false;

/* ---------- Вспомогательные функции ---------- */
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
function wordsLabel(n) { return n + ' ' + plural(n, 'слово', 'слова', 'слов'); }

function pad2(n) { return String(n).padStart(2, '0'); }
function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
}
function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function fmtClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(total / 60) + ':' + pad2(total % 60);
}
function fmtElapsed(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return total + ' с';
  return Math.floor(total / 60) + ' мин ' + pad2(total % 60) + ' с';
}

function modeName(mode) { return i18n.t('mode.' + mode); }

/* ---------- Тосты и плашка ---------- */
function toast(msg, ms) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2500);
}
function showBanner(msg) {
  const b = document.getElementById('save-banner');
  const t = document.getElementById('save-banner-text');
  if (!b || !t) return;
  t.textContent = msg || i18n.t('msg.saveError');
  b.hidden = false;
  bannerVisible = true;
}
function hideBanner() {
  const b = document.getElementById('save-banner');
  if (b) b.hidden = true;
  bannerVisible = false;
}

/* ---------- Озвучка ---------- */
function speak(text, force) {
  if (force) state.settings.speechEnabled = true;
  if (!speech.canSpeak()) {
    toast(i18n.t('msg.noSpeech'));
    return false;
  }
  if (!state.settings.speechEnabled) {
    toast('Озвучка выключена в настройках');
    return false;
  }
  return speech.speak(text);
}

/* ---------- Тема и настройки ---------- */
function resolvedTheme() {
  const t = state.settings.theme;
  if (t === 'dark') return 'dark';
  if (t === 'light') return 'light';
  return (THEME_MEDIA && THEME_MEDIA.matches) ? 'dark' : 'light';
}
function applyTheme() {
  const theme = resolvedTheme();
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    btn.setAttribute('aria-label', theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
    btn.title = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1220' : '#5B5BF5');
}
function toggleTheme() {
  const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
  setSetting('theme', next);
}
function applySettings() {
  speech.setEnabled(state.settings.speechEnabled !== false);
  speech.setRate(state.settings.rate);
  if (speech.setLang) speech.setLang(state.settings.learnLang || 'en');
  applyTheme();
}
function setSetting(key, value) {
  state.settings[key] = value;
  if (key === 'speechEnabled') speech.setEnabled(!!value);
  if (key === 'rate') speech.setRate(value);
  if (key === 'learnLang' && speech.setLang) speech.setLang(value);
  if (key === 'theme') applyTheme();
  storage.saveSettings(state.settings);
}

/* ---------- Язык обучения ---------- */
function learnLang() { return (state.settings && state.settings.learnLang) || 'en'; }
function langInfo(id) {
  const list = Array.isArray(window.LINGO_LANGS) ? window.LINGO_LANGS : [];
  const key = id || learnLang();
  return list.find(x => x.id === key) || list[0] || {
    id: 'en', flag: '🇬🇧', name: 'Английский', adj: 'английские', how: 'по-английски', bcp47: 'en-US'
  };
}
function langSets(lang) {
  const key = lang || learnLang();
  const own = state.builtinSets.filter(s => (s.lang || 'en') === key);
  if (own.length) return own;
  return state.builtinSets.filter(s => (s.lang || 'en') === 'en');
}
function langSet(lang) { return langSets(lang)[0] || state.builtinSets[0] || null; }

/* ---------- Доступ к наборам и прогрессу ---------- */
// В списки для тренировок попадают встроенные наборы выбранного языка и свои наборы.
// getSet ищет по всем встроенным наборам, чтобы старые ссылки и прогресс не ломались.
function allSets() { return langSets().concat(state.sets); }
function getSet(id) { return state.builtinSets.concat(state.sets).find(s => s.id === id) || null; }
function getProgress(setId, term) { return srs.get(state.progress, setId, term); }
function wordStatus(setId, term) { return srs.status(getProgress(setId, term)); }
function statusLabel(st) { return i18n.t('status.' + st); }
function setInfo(setId, words) {
  const set = getSet(setId);
  const list = words || (set ? set.words : []);
  let learned = 0, inProgress = 0, fresh = 0;
  list.forEach(w => {
    const st = wordStatus(setId, w.term);
    if (st === 'learned') learned++;
    else if (st === 'progress') inProgress++;
    else fresh++;
  });
  return { total: list.length, learned, inProgress, fresh };
}
function resolveSetWords(set, groupId) {
  if (groupId && set.groups) {
    const g = set.groups.find(x => x.id === groupId);
    if (g) return g.words;
  }
  return set.words;
}
// Общий пул переводов для дистракторов (все слова всех наборов)
function allWordsPool() {
  const pool = [];
  allSets().forEach(s => s.words.forEach(w => pool.push(w)));
  return pool;
}


/* ---------- Навигация и рендер ---------- */
function updateNav(route) {
  let active = '';
  if (route.name === 'home' || route.name === 'set' || route.name === 'train' || route.name === 'result') active = 'home';
  else if (route.name === 'learn' || route.name === 'lesson') active = 'learn';
  else if (route.name === 'tests' || route.name === 'test-edit' || route.name === 'test-run' || route.name === 'test-result' || route.name === 'test-shared') active = 'tests';
  else if (route.name === 'cards') active = 'cards';
  else if (route.name === 'profile') active = 'profile';
  else if (route.name === 'games') active = 'games';
  else if (route.name === 'stats') active = 'stats';
  else if (route.name === 'settings' || route.name === 'privacy') active = 'settings';
  else if (route.name === 'kids') active = 'kids';
  else if (route.name === 'feed') active = 'feed';
  else if (route.name === 'groups' || route.name === 'group') active = 'groups';
  else if (route.name === 'class' || route.name === 'classroom' || route.name === 'class-join' || route.name === 'class-result' || route.name === 'class-student') active = 'class';
  else if (route.name === 'messages' || route.name === 'chat') active = 'messages';
  document.querySelectorAll('[data-nav]').forEach(el => {
    if (el.getAttribute('data-nav') === active) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
}

let lastRenderedKey = null;

function renderRoute(route) {
  // В детском режиме обычные разделы закрыты: выйти можно только по PIN родителя.
  if (typeof kids !== 'undefined' && kids.isActive() && route.name !== 'kids') {
    router.replace('/kids');
    return;
  }
  state.route = route;
  if (currentCleanup) {
    try { currentCleanup(); } catch (e) { /* игнорируем */ }
    currentCleanup = null;
  }
  updateNav(route);
  const main = document.getElementById('main');
  const map = {
    home: typeof screenHome !== 'undefined' ? screenHome : null,
    set: typeof screenSet !== 'undefined' ? screenSet : null,
    train: typeof screenTrain !== 'undefined' ? screenTrain : null,
    result: typeof screenResult !== 'undefined' ? screenResult : null,
    stats: typeof screenStats !== 'undefined' ? screenStats : null,
    settings: typeof screenSettings !== 'undefined' ? screenSettings : null,
    learn: typeof screenLearn !== 'undefined' ? screenLearn : null,
    lesson: typeof screenLearn !== 'undefined' ? screenLearn : null,
    tests: typeof screenTests !== 'undefined' ? screenTests : null,
    'test-edit': typeof screenTestEdit !== 'undefined' ? screenTestEdit : null,
    'test-run': typeof screenTestRun !== 'undefined' ? screenTestRun : null,
    'test-result': typeof screenTests !== 'undefined' ? screenTests : null,
    'test-shared': typeof screenTests !== 'undefined' ? screenTests : null,
    cards: typeof screenCards !== 'undefined' ? screenCards : null,
    profile: typeof screenProfile !== 'undefined' ? screenProfile : null,
    games: typeof screenGames !== 'undefined' ? screenGames : null,
    feed: typeof screenFeed !== 'undefined' ? screenFeed : null,
    groups: typeof screenGroups !== 'undefined' ? screenGroups : null,
    group: typeof screenGroup !== 'undefined' ? screenGroup : null,
    class: typeof screenClass !== 'undefined' ? screenClass : null,
    classroom: typeof screenClassroom !== 'undefined' ? screenClassroom : null,
    'class-join': typeof screenClassJoin !== 'undefined' ? screenClassJoin : null,
    'class-result': typeof screenClassResult !== 'undefined' ? screenClassResult : null,
    'class-student': typeof screenClassStudent !== 'undefined' ? screenClassStudent : null,
    messages: typeof screenMessages !== 'undefined' ? screenMessages : null,
    chat: typeof screenChat !== 'undefined' ? screenChat : null,
    privacy: typeof screenPrivacy !== 'undefined' ? screenPrivacy : null,
    kids: typeof screenKids !== 'undefined' ? screenKids : null
  };
  const screen = map[route.name];
  main.innerHTML = '';
  if (!screen) {
    main.innerHTML = '<div class="empty"><div class="empty-emoji">🧭</div><div class="empty-title">Страница не найдена</div>' +
      '<a class="btn btn-primary" href="#/">На главную</a></div>';
  } else {
    const wrapper = document.createElement('div');
    wrapper.className = 'screen-enter';
    main.appendChild(wrapper);
    const cleanup = screen.render(wrapper, route);
    if (typeof cleanup === 'function') currentCleanup = cleanup;
  }
  const key = route.path + JSON.stringify(route.query);
  if (key !== lastRenderedKey) {
    lastRenderedKey = key;
    window.scrollTo(0, 0);
  }
}

function refresh() { renderRoute(state.route); }

/* ---------- Инициализация ---------- */
function init() {
  // Встроенные наборы
  const builtinRaw = Array.isArray(window.BUILTIN_SETS) ? window.BUILTIN_SETS : [];
  state.builtinSets = builtinRaw.map(model.normalizeBuiltin);

  storage.setErrorHandler(() => showBanner(i18n.t('msg.saveError')));
  const loaded = storage.loadAll();
  state.sets = loaded.sets;
  state.progress = loaded.progress;
  state.stats = loaded.stats;
  state.settings = Object.assign({}, storage.DEFAULT_SETTINGS, loaded.settings);
  state.current = loaded.current;
  if (loaded.current && loaded.current.deadline && loaded.current.mode === 'timed' && loaded.current.deadline <= Date.now()) {
    // Просроченная сессия на время не восстанавливается
    state.current = null;
  }
  if (!loaded.ok) {
    showBanner('Часть данных повреждена и не загружена. Сделайте экспорт данных.');
  }
  applySettings();

  // Дополнительные данные (тесты, обучение, карточки, достижения), соцфункции и облако
  if (typeof extras !== 'undefined') extras.load();
  if (typeof social !== 'undefined') social.init();
  if (typeof cloud !== 'undefined') cloud.init();
  if (typeof appMenu !== 'undefined') appMenu.init();

  // Кнопка пропуска к содержанию (не ломает хеш-роутинг)
  const skip = document.getElementById('skip-link');
  if (skip) {
    skip.addEventListener('click', e => {
      e.preventDefault();
      const main = document.getElementById('main');
      if (main) main.focus();
    });
  }
  // Переключатель темы
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  if (THEME_MEDIA) {
    const onScheme = () => { if (state.settings.theme === 'system') applyTheme(); };
    if (typeof THEME_MEDIA.addEventListener === 'function') THEME_MEDIA.addEventListener('change', onScheme);
    else if (typeof THEME_MEDIA.addListener === 'function') THEME_MEDIA.addListener(onScheme);
  }
  // Отложенная запись прогресса при уходе со страницы
  window.addEventListener('pagehide', () => {
    storage.flushProgress();
    if (typeof extras !== 'undefined') extras.flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') storage.flushProgress();
  });

  // Если выбран детский режим — при новом входе включаем его сразу
  let autoKids = false;
  try { autoKids = (typeof kids !== 'undefined' && typeof onboarding !== 'undefined' && kids.shouldAutoEnter()); } catch (e) { autoKids = false; }
  if (autoKids) {
    kids.activate({ silent: true });
    if (router.currentRoute().name !== 'kids') {
      try { history.replaceState(null, '', '#/kids'); } catch (e) { window.location.hash = '#/kids'; }
    }
  }
  router.start(route => renderRoute(route));
  renderRoute(router.currentRoute());
  // Попап входа (наш сайт и канал) и вопрос «ребёнок или подросток?»
  if (typeof onboarding !== 'undefined') onboarding.init();

  // Простой service worker для офлайн-работы (только на https, хеш-роутинг не трогает)
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch (e) { /* без SW */ }
    });
  }
}


const app = {
    init, esc, plural, wordsLabel, fmtDate, fmtDateTime, fmtClock, fmtElapsed, modeName,
    toast, showBanner, hideBanner, speak, applyTheme, toggleTheme, applySettings, setSetting, resolvedTheme,
    allSets, getSet, getProgress, wordStatus, statusLabel, setInfo, resolveSetWords, allWordsPool,
    learnLang, langInfo, langSets, langSet,
    startSession, ensureSession, recordAnswer, finishSession, exitSession, discardCurrent, deleteSet,
    confirm: confirmDialog, promptSet, openModal, openImportModal, openJsonImportModal, openJsonTextModal, applyImport,
    renderRoute, refresh
};

document.addEventListener('DOMContentLoaded', () => app.init());
