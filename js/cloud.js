// Облако: своя авторизация и синхронизация через Supabase RPC (fetch, без библиотек).
// В браузере используется только publishable key. Токен сессии хранится в localStorage (lexi.token).
const cloud = (() => {
  const URL = 'https://epklfzbvlqzarptpwsdn.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_aa5ojwVrZ7pfLE0ec0DV5w_p3Zk2fcn';
  const TOKEN_KEY = 'lexi.token';
  const PROFILE_KEY = 'lexi.profile';
  const listeners = new Set();
  const st = { token: '', profile: null, status: 'guest', error: '', lastSyncAt: 0 };
  const pendingDeleted = { sets: [], tests: [], cards: [] };
  let pushTimer = null;
  let pushing = false;
  let pushAgain = false;
  let suppress = false;

  function snapshot() { return { token: st.token, profile: st.profile, status: st.status, error: st.error, lastSyncAt: st.lastSyncAt }; }
  function emit() { const s = snapshot(); listeners.forEach(fn => { try { fn(s); } catch (e) { /* игнорируем */ } }); }
  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  function readAuth() {
    try {
      st.token = localStorage.getItem(TOKEN_KEY) || '';
      const raw = localStorage.getItem(PROFILE_KEY);
      st.profile = raw ? JSON.parse(raw) : null;
    } catch (e) { st.token = ''; st.profile = null; }
  }
  function saveAuth() {
    try {
      if (st.token) localStorage.setItem(TOKEN_KEY, st.token); else localStorage.removeItem(TOKEN_KEY);
      if (st.profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(st.profile)); else localStorage.removeItem(PROFILE_KEY);
    } catch (e) { /* localStorage недоступен */ }
  }

  async function rpc(name, args) {
    let res;
    try {
      res = await fetch(URL + name, {
        method: 'POST',
        headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(args || {})
      });
    } catch (e) {
      const err = new Error('network'); err.code = 'network'; throw err;
    }
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) {
      const err = new Error((data && (data.message || data.error_description || data.hint)) || ('HTTP ' + res.status));
      err.code = 'http'; err.status = res.status; throw err;
    }
    return data;
  }

  function setSession(token, profile) {
    st.token = token || '';
    st.profile = profile || null;
    st.error = '';
    if (st.token) { st.status = 'syncing'; st.lastSyncAt = Date.now(); } else st.status = 'guest';
    saveAuth();
    emit();
  }

  /* ---------- Сборка данных для облака ---------- */
  function buildSnapshot() {
    const part = extras.cloudPart();
    return {
      v: 2,
      updatedAt: Date.now(),
      srs: state.progress,
      stats: { totalSessions: state.stats.totalSessions || 0, lastTrainingAt: state.stats.lastTrainingAt || 0, sessions: state.stats.sessions || [] },
      settings: state.settings,
      learning: part.learning,
      activity: part.activity,
      attempts: part.attempts,
      achievements: part.achievements,
      games: part.games
    };
  }
  function buildPayload() {
    const tests = extras.tests().map(t => ({
      id: t.id, title: t.title,
      data: { description: t.description || '', sourceSetId: t.sourceSetId || '', createdAt: t.createdAt || 0, updatedAt: t.updatedAt || 0 },
      blocks: t.blocks.map((b, i) => ({ id: b.id, position: i, type: b.type, data: b }))
    }));
    const payload = {
      progress: buildSnapshot(),
      sets: state.sets.map(s => ({ id: s.id, data: s })),
      tests,
      cards: extras.cloudPart().cards
    };
    const del = {};
    if (pendingDeleted.sets.length) del.sets = pendingDeleted.sets.slice();
    if (pendingDeleted.tests.length) del.tests = pendingDeleted.tests.slice();
    if (pendingDeleted.cards.length) del.cards = pendingDeleted.cards.slice();
    if (Object.keys(del).length) payload.deleted = del;
    return payload;
  }

  /* ---------- Применение данных из облака к локальному состоянию ---------- */
  function applyRemote(res) {
    if (!res || !res.ok) return;
    suppress = true;
    try {
      if (res.profile) { st.profile = res.profile; saveAuth(); }
      const p = (res.progress && typeof res.progress === 'object') ? res.progress : {};

      if (p.srs && typeof p.srs === 'object') {
        Object.keys(p.srs).forEach(k => {
          const nr = p.srs[k], cur = state.progress[k];
          if (!nr || typeof nr !== 'object') return;
          if (!cur || (Number(nr.lastSeenAt) || 0) > (Number(cur.lastSeenAt) || 0)) {
            state.progress[k] = {
              box: Math.min(5, Math.max(0, Number(nr.box) || 0)),
              correctStreak: Math.max(0, Number(nr.correctStreak) || 0),
              wrongTotal: Math.max(0, Number(nr.wrongTotal) || 0),
              correctTotal: Math.max(0, Number(nr.correctTotal) || 0),
              lastSeenAt: Number(nr.lastSeenAt) || 0,
              dueAt: Number(nr.dueAt) || 0,
              learned: !!nr.learned
            };
          }
        });
        storage.saveProgress(state.progress);
        storage.flushProgress();
      }
      if (p.stats && typeof p.stats === 'object') {
        const stats = state.stats;
        const ids = new Set((stats.sessions || []).map(s => s.id));
        (Array.isArray(p.stats.sessions) ? p.stats.sessions : []).forEach(s => {
          if (s && s.id && !ids.has(s.id)) { stats.sessions.push(s); ids.add(s.id); }
        });
        stats.sessions.sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
        stats.sessions = stats.sessions.slice(0, storage.MAX_SESSIONS);
        stats.totalSessions = Math.max(stats.totalSessions || 0, Number(p.stats.totalSessions) || 0);
        stats.lastTrainingAt = Math.max(stats.lastTrainingAt || 0, Number(p.stats.lastTrainingAt) || 0);
        storage.saveStats(stats);
      }
      const part = {};
      ['learning', 'activity', 'attempts', 'achievements', 'games'].forEach(k => { if (p[k]) part[k] = p[k]; });

      if (Array.isArray(res.sets) && res.sets.length) {
        res.sets.forEach(row => {
          if (!row || !row.id || !row.data || typeof row.data !== 'object') return;
          const d = row.data;
          if (!d.title || !Array.isArray(d.words)) return;
          const set = Object.assign({}, d, { id: row.id, isBuiltin: false, updatedAt: Number(d.updatedAt) || Date.parse(row.updated_at) || Date.now() });
          const i = state.sets.findIndex(s => s.id === set.id);
          if (i === -1) state.sets.push(set);
          else if ((set.updatedAt || 0) > (state.sets[i].updatedAt || 0)) state.sets[i] = set;
        });
        storage.saveSets(state.sets);
      }
      if (Array.isArray(res.tests) && res.tests.length) {
        const tests = [];
        res.tests.forEach(row => {
          if (!row || !row.id) return;
          const d = row.data && typeof row.data === 'object' ? row.data : {};
          const blocks = (Array.isArray(row.blocks) ? row.blocks : [])
            .slice().sort((a, b) => (a.position || 0) - (b.position || 0))
            .map(b => Object.assign({}, b.data || {}, { id: b.id, type: b.type || (b.data && b.data.type) }));
          tests.push({
            id: row.id, title: row.title || 'Тест', description: d.description || '', sourceSetId: d.sourceSetId || '',
            blocks, createdAt: Number(d.createdAt) || Date.parse(row.updated_at) || Date.now(),
            updatedAt: Number(d.updatedAt) || Date.parse(row.updated_at) || Date.now()
          });
        });
        if (tests.length) part.tests = tests;
      }
      if (Array.isArray(res.cards) && res.cards.length) part.cards = res.cards;
      extras.applyCloud(part, false);
    } finally {
      suppress = false;
    }
  }

  /* ---------- Отправка ---------- */
  async function pushNow() {
    if (!st.token) return { ok: false, error: 'unauthorized' };
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    if (pushing) { pushAgain = true; return { ok: false, error: 'busy' }; }
    pushing = true;
    const sentDeleted = { sets: pendingDeleted.sets.slice(), tests: pendingDeleted.tests.slice(), cards: pendingDeleted.cards.slice() };
    pendingDeleted.sets = []; pendingDeleted.tests = []; pendingDeleted.cards = [];
    try {
      const res = await rpc('ling_sync', { p_token: st.token, p_payload: buildPayload() });
      if (!res || !res.ok) throw Object.assign(new Error((res && res.error) || 'unauthorized'), { code: (res && res.error) || 'unauthorized' });
      st.lastSyncAt = Date.now();
      st.status = 'synced';
      st.error = '';
      emit();
      return { ok: true };
    } catch (e) {
      pendingDeleted.sets = pendingDeleted.sets.concat(sentDeleted.sets);
      pendingDeleted.tests = pendingDeleted.tests.concat(sentDeleted.tests);
      pendingDeleted.cards = pendingDeleted.cards.concat(sentDeleted.cards);
      if (e.code === 'unauthorized') {
        st.token = ''; st.profile = null; st.status = 'guest'; st.error = 'Сессия истекла. Войдите снова.';
        saveAuth();
      } else {
        st.status = 'error';
        st.error = e.code === 'network' ? 'Нет связи с сервером.' : ('Ошибка синхронизации: ' + e.message);
      }
      emit();
      return { ok: false, error: e.message };
    } finally {
      pushing = false;
      if (pushAgain) { pushAgain = false; scheduleSync(600); }
    }
  }

  function scheduleSync(delay) {
    if (!st.token || suppress) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushTimer = null; pushNow(); }, delay == null ? 1500 : delay);
  }
  function queueDelete(kind, value) {
    if (!st.token) return;
    if (kind === 'cards' && value) pendingDeleted.cards.push({ set_id: value.set_id, term: value.term });
    else if ((kind === 'sets' || kind === 'tests') && value) pendingDeleted[kind].push(String(value));
    scheduleSync(300);
  }

  /* ---------- Вход, регистрация, синхронизация ---------- */
  async function pullMergePush() {
    const pulled = await rpc('ling_pull', { p_token: st.token });
    if (!pulled || !pulled.ok) {
      const code = (pulled && pulled.error) || 'unauthorized';
      if (code === 'unauthorized') { setSession('', null); }
      throw Object.assign(new Error(code), { code });
    }
    applyRemote(pulled);
    const pushed = await pushNow();
    return pushed;
  }

  async function register(login, password, displayName) {
    const res = await rpc('ling_register', { p_login: login, p_password: password, p_display_name: displayName || '' });
    if (!res || !res.ok) throw Object.assign(new Error((res && res.error) || 'bad_login'), { code: (res && res.error) || 'bad_login' });
    setSession(res.token, res.profile);
    await pullMergePush();
    return st.profile;
  }
  async function login(login, password) {
    const res = await rpc('ling_login', { p_login: login, p_password: password });
    if (!res || !res.ok) throw Object.assign(new Error((res && res.error) || 'bad_credentials'), { code: (res && res.error) || 'bad_credentials' });
    setSession(res.token, res.profile);
    await pullMergePush();
    return st.profile;
  }
  async function logout() {
    const token = st.token;
    if (token) { try { await rpc('ling_logout', { p_token: token }); } catch (e) { /* выходим локально в любом случае */ } }
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    pendingDeleted.sets = []; pendingDeleted.tests = []; pendingDeleted.cards = [];
    setSession('', null);
  }
  async function syncNow() {
    if (!st.token) throw Object.assign(new Error('unauthorized'), { code: 'unauthorized' });
    st.status = 'syncing'; st.error = ''; emit();
    return pullMergePush();
  }

  function init() {
    readAuth();
    if (st.token) {
      st.status = 'syncing';
      // Фоновая проверка токена и синхронизация при запуске
      rpc('ling_me', { p_token: st.token }).then(res => {
        if (!res || !res.ok) throw Object.assign(new Error((res && res.error) || 'unauthorized'), { code: (res && res.error) || 'unauthorized' });
        st.profile = res.profile || st.profile;
        saveAuth();
        return pullMergePush();
      }).catch(e => {
        if (e && e.code === 'unauthorized') { setSession('', null); }
        else { st.status = 'error'; st.error = e && e.code === 'network' ? 'Нет связи с сервером.' : ('Ошибка синхронизации: ' + (e && e.message)); emit(); }
      });
    }
    // Любое сохранение локальных данных планирует отправку в облако
    ['saveSets', 'saveProgress', 'flushProgress', 'saveStats', 'saveSettings'].forEach(name => {
      const orig = storage[name];
      storage[name] = function () {
        const r = orig.apply(storage, arguments);
        if (st.token && !suppress) scheduleSync();
        return r;
      };
    });
    window.addEventListener('pagehide', () => { if (st.token && (pushTimer || pendingDeleted.sets.length || pendingDeleted.tests.length || pendingDeleted.cards.length)) pushNow(); });
  }

  return { init, register, login, logout, syncNow, scheduleSync, queueDelete, onChange, getState: snapshot, buildPayload, rpc, token: () => st.token };
})();
