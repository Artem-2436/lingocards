// Хранилище: localStorage, экспорт и импорт JSON. Не зависит от UI.
const storage = (() => {
  const KEYS = {
    sets: 'lexi.sets.v1',
    progress: 'lexi.progress.v1',
    stats: 'lexi.stats.v1',
    settings: 'lexi.settings.v1',
    current: 'lexi.current.v1'
  };
  const SCHEMA = 1;
  const MAX_SESSIONS = 50;
  let errorHandler = null;

  const DEFAULT_SETTINGS = {
    speechEnabled: true,
    rate: 0.9,
    autoSpeak: true,
    theme: 'system',
    sessionSize: 20,
    shuffle: true,
    autoNext: true,
    teacherMode: false,
    learnLang: 'en'
  };

  // Безопасное чтение: любая ошибка возвращает запасное значение
  function readRaw(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return undefined;
      return JSON.parse(raw);
    } catch (e) {
      return undefined;
    }
  }

  // Безопасная запись: при ошибке сообщаем наверх (плашка «Не удалось сохранить прогресс…»)
  function writeRaw(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      if (errorHandler) errorHandler(e);
      return false;
    }
  }

  // Проверка версии схемы: чужая или будущая версия — безопасный отказ
  function checkSchema(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (obj.schemaVersion === undefined) return true; // старые данные без версии = v1
    return obj.schemaVersion === SCHEMA;
  }

  function loadAll() {
    let ok = true;
    const setsRaw = readRaw(KEYS.sets);
    let sets = [];
    if (setsRaw !== undefined) {
      if (checkSchema(setsRaw) && Array.isArray(setsRaw.sets)) sets = setsRaw.sets;
      else ok = false;
    }
    const progRaw = readRaw(KEYS.progress);
    let progress = {};
    if (progRaw !== undefined) {
      if (checkSchema(progRaw) && progRaw.progress && typeof progRaw.progress === 'object') progress = progRaw.progress;
      else ok = false;
    }
    const statsRaw = readRaw(KEYS.stats);
    let stats = { totalSessions: 0, lastTrainingAt: 0, sessions: [] };
    if (statsRaw !== undefined) {
      if (checkSchema(statsRaw)) {
        stats = {
          totalSessions: Number(statsRaw.totalSessions) || (Array.isArray(statsRaw.sessions) ? statsRaw.sessions.length : 0),
          lastTrainingAt: Number(statsRaw.lastTrainingAt) || 0,
          sessions: Array.isArray(statsRaw.sessions) ? statsRaw.sessions.slice(0, MAX_SESSIONS) : []
        };
      } else ok = false;
    }
    const setRaw = readRaw(KEYS.settings);
    let settings = Object.assign({}, DEFAULT_SETTINGS);
    if (setRaw !== undefined) {
      if (checkSchema(setRaw) && typeof setRaw === 'object') {
        settings = Object.assign(settings, setRaw.settings || setRaw);
        delete settings.schemaVersion;
      } else ok = false;
    }
    const curRaw = readRaw(KEYS.current);
    const current = (curRaw && checkSchema(curRaw) && curRaw.session) ? curRaw.session : null;
    return { sets, progress, stats, settings, current, ok };
  }

  function saveSets(sets) {
    return writeRaw(KEYS.sets, { schemaVersion: SCHEMA, sets });
  }

  // Прогресс пишется не чаще одного раза в 500 мс (отложенная запись)
  let pendingProgress = null;
  let progressTimer = null;
  let lastWriteAt = 0;
  function flushProgress() {
    if (progressTimer) { clearTimeout(progressTimer); progressTimer = null; }
    if (pendingProgress) {
      const p = pendingProgress;
      pendingProgress = null;
      lastWriteAt = Date.now();
      writeRaw(KEYS.progress, { schemaVersion: SCHEMA, progress: p });
    }
  }
  function saveProgress(progress) {
    pendingProgress = progress;
    const wait = Math.max(0, 500 - (Date.now() - lastWriteAt));
    if (wait === 0) flushProgress();
    else if (!progressTimer) progressTimer = setTimeout(flushProgress, wait);
  }

  function saveStats(stats) {
    const trimmed = {
      totalSessions: stats.totalSessions || 0,
      lastTrainingAt: stats.lastTrainingAt || 0,
      sessions: (stats.sessions || []).slice(0, MAX_SESSIONS)
    };
    return writeRaw(KEYS.stats, Object.assign({ schemaVersion: SCHEMA }, trimmed));
  }

  function saveSettings(settings) {
    return writeRaw(KEYS.settings, Object.assign({ schemaVersion: SCHEMA }, settings));
  }

  function saveCurrent(session) {
    if (!session) {
      try { localStorage.removeItem(KEYS.current); } catch (e) { if (errorHandler) errorHandler(e); }
      return;
    }
    writeRaw(KEYS.current, { schemaVersion: SCHEMA, session });
  }

  function clearAll() {
    try {
      Object.keys(KEYS).forEach(k => localStorage.removeItem(KEYS[k]));
      return true;
    } catch (e) {
      if (errorHandler) errorHandler(e);
      return false;
    }
  }

  function todayStr() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  // Скачивание JSON через Blob + URL.createObjectURL
  function exportJson(data, filename) {
    const name = filename || ('lexi-sets-' + todayStr() + '.json');
    const text = JSON.stringify(data, null, 2);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  }

  function cleanWord(w) {
    if (!w || typeof w !== 'object') return null;
    const term = typeof w.term === 'string' ? w.term.trim().slice(0, 80) : '';
    const translation = typeof w.translation === 'string' ? w.translation.trim().slice(0, 120) : '';
    if (!term || !translation) return null;
    return {
      id: typeof w.id === 'string' && w.id ? w.id.slice(0, 64) : ('w_' + Math.random().toString(36).slice(2, 10)),
      term,
      translation,
      transcription: typeof w.transcription === 'string' ? w.transcription.trim().slice(0, 60) : '',
      example: typeof w.example === 'string' ? w.example.trim().slice(0, 200) : '',
      createdAt: Number(w.createdAt) || Date.now()
    };
  }

  function cleanSet(s) {
    if (!s || typeof s !== 'object') return null;
    const title = typeof s.title === 'string' ? s.title.trim().slice(0, 60) : '';
    if (!title || !Array.isArray(s.words)) return null;
    const words = [];
    const seen = new Set();
    s.words.forEach(w => {
      const cw = cleanWord(w);
      if (cw && !seen.has(cw.id)) { seen.add(cw.id); words.push(cw); }
    });
    const now = Date.now();
    return {
      id: typeof s.id === 'string' && s.id ? s.id.slice(0, 64) : ('set_' + Math.random().toString(36).slice(2, 10)),
      title,
      description: typeof s.description === 'string' ? s.description.trim().slice(0, 200) : '',
      lang: 'en',
      locale: 'ru',
      isBuiltin: false,
      createdAt: Number(s.createdAt) || now,
      updatedAt: Number(s.updatedAt) || now,
      words
    };
  }

  function cleanProgress(p) {
    const out = {};
    if (!p || typeof p !== 'object') return out;
    Object.keys(p).forEach(k => {
      const r = p[k];
      if (!r || typeof r !== 'object') return;
      out[k] = {
        box: Math.min(5, Math.max(0, Number(r.box) || 0)),
        correctStreak: Math.max(0, Number(r.correctStreak) || 0),
        wrongTotal: Math.max(0, Number(r.wrongTotal) || 0),
        correctTotal: Math.max(0, Number(r.correctTotal) || 0),
        lastSeenAt: Number(r.lastSeenAt) || 0,
        dueAt: Number(r.dueAt) || 0,
        learned: !!r.learned
      };
    });
    return out;
  }

  // Разбор и проверка JSON для импорта. Бросает ошибку, если файл не подходит.
  function importJson(text) {
    let obj;
    try {
      obj = JSON.parse(text);
    } catch (e) {
      throw new Error('bad-json');
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('bad-json');
    if (obj.schemaVersion !== undefined && obj.schemaVersion !== SCHEMA) throw new Error('bad-schema');
    const hasSets = Array.isArray(obj.sets);
    const hasProgress = obj.progress && typeof obj.progress === 'object' && !Array.isArray(obj.progress);
    const hasStats = obj.stats && typeof obj.stats === 'object' && Array.isArray(obj.stats.sessions);
    const hasSettings = obj.settings && typeof obj.settings === 'object';
    const hasSessions = Array.isArray(obj.sessions); // история сессий в старом формате
    const hasExtras = obj.extras && typeof obj.extras === 'object' && !Array.isArray(obj.extras);
    if (!hasSets && !hasProgress && !hasStats && !hasSettings && !hasSessions && !hasExtras) throw new Error('bad-json');
    const result = { schemaVersion: SCHEMA, sets: null, progress: null, stats: null, settings: null, extras: null };
    if (hasSets) {
      result.sets = obj.sets.map(cleanSet).filter(Boolean);
    }
    if (hasProgress) result.progress = cleanProgress(obj.progress);
    if (hasStats) {
      result.stats = {
        totalSessions: Number(obj.stats.totalSessions) || obj.stats.sessions.length,
        lastTrainingAt: Number(obj.stats.lastTrainingAt) || 0,
        sessions: obj.stats.sessions.filter(s => s && typeof s === 'object' && Array.isArray(s.answers)).slice(0, MAX_SESSIONS)
      };
    } else if (hasSessions) {
      result.stats = { totalSessions: obj.sessions.length, lastTrainingAt: 0, sessions: obj.sessions.slice(0, MAX_SESSIONS) };
    }
    if (hasSettings) {
      const s = Object.assign({}, DEFAULT_SETTINGS, obj.settings);
      delete s.schemaVersion;
      result.settings = s;
    }
    if (hasExtras) result.extras = obj.extras;
    return result;
  }

  return {
    KEYS, SCHEMA, DEFAULT_SETTINGS, MAX_SESSIONS,
    loadAll, saveSets, saveProgress, flushProgress, saveStats, saveSettings, saveCurrent,
    clearAll, exportJson, importJson, todayStr,
    setErrorHandler(fn) { errorHandler = fn; }
  };
})();
