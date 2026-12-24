// LingoCards: тесты — хранение, шаблоны, экспорт/импорт JSON, ссылка-шаринг, попытки.
// Расширяет объект extras из js/extras.js.
Object.assign(extras, (() => {
  const I = extras._internals;
  const data = extras.data;
  const save = I.save, mergePart = I.mergePart, cleanTest = I.cleanTest;
  const now = extras.now, MAX_ATTEMPTS = I.MAX_ATTEMPTS;

function tests() { return data.tests; }
function getTest(id) { return data.tests.find(t => t.id === id) || null; }
function saveTest(test) {
  const t = cleanTest(test, { keepId: true });
  if (!t) return null;
  t.updatedAt = now();
  const i = data.tests.findIndex(x => x.id === t.id);
  if (i === -1) data.tests.unshift(t); else data.tests[i] = t;
  data.tests = data.tests.slice(0, 100);
  save();
  return t;
}
function deleteTest(id) {
  data.tests = data.tests.filter(t => t.id !== id);
  if (typeof cloud !== 'undefined' && cloud.queueDelete) cloud.queueDelete('tests', id);
  save();
}
function newTest() { return { id: model.uid('test'), title: '', description: '', sourceSetId: '', blocks: [], createdAt: now(), updatedAt: now() }; }
function newBlock(type) {
  const def = (typeof testTypes !== 'undefined') ? testTypes.defs[type] : null;
  return { id: model.uid('blk'), type, sourceSetId: '', words: [], count: 10, timeLimit: type === 'timed' ? 60 : 0, shuffle: true, _defaultCount: def ? def.defaultCount : 10 };
}

function fromSetWords(set, words, extra) {
  const list = (words || set.words).map(w => ({ term: w.term, translation: w.translation, transcription: w.transcription || '', example: w.example || '' }));
  return Object.assign({ sourceSetId: set.id, words: list }, extra || {});
}
function templates() {
  const builtin = app.langSet();
  if (!builtin) return [];
  const groups = builtin.groups || [];
  const g1 = groups[0] || { title: 'Тема 1', words: builtin.words.slice(0, 12) };
  const g2 = groups[1] || g1;
  const pairWords = g1.words.concat(g2 !== g1 ? g2.words : []);
  const withEx = builtin.words.filter(w => w.example && w.example.trim());
  const mixBlocks = [
    fromSetWords(builtin, builtin.words, { type: 'listening', count: 6, timeLimit: 0, shuffle: true }),
    fromSetWords(builtin, builtin.words, { type: 'letters', count: 5, timeLimit: 0, shuffle: true })
  ];
  if (withEx.length) mixBlocks.push(fromSetWords(builtin, withEx, { type: 'order', count: 4, timeLimit: 0, shuffle: true }));
  else mixBlocks.push(fromSetWords(builtin, builtin.words, { type: 'gap', count: 4, timeLimit: 0, shuffle: true }));
  mixBlocks.push(fromSetWords(builtin, builtin.words, { type: 'transcription', count: 6, timeLimit: 0, shuffle: true }));
  const pairTitle = 'Диктант: ' + g1.title + (g2 !== g1 ? ' и ' + g2.title.toLowerCase() : '');
  return [
    {
      id: 'tpl_warmup', icon: '🔥', title: 'Разминка перед диктантом', desc: 'Выбор перевода и верно/неверно по всем словам набора. 3–5 минут.',
      create() {
        return cleanTest({ title: 'Разминка перед диктантом', description: 'Быстрая проверка всех слов перед диктантом', sourceSetId: builtin.id,
          blocks: [fromSetWords(builtin, builtin.words, { type: 'choice4', count: 10, timeLimit: 0, shuffle: true }), fromSetWords(builtin, builtin.words, { type: 'truefalse', count: 6, timeLimit: 0, shuffle: true })] }, { keepId: false });
      }
    },
    {
      id: 'tpl_school', icon: '🏫', title: pairTitle, desc: 'Ввод перевода и диктант на время по первым темам выбранного языка.',
      create() {
        return cleanTest({ title: pairTitle, description: 'Слова из первых тем: перевод и скорость', sourceSetId: builtin.id,
          blocks: [fromSetWords(builtin, pairWords, { type: 'typing', count: 10, timeLimit: 0, shuffle: true }), fromSetWords(builtin, pairWords, { type: 'timed', count: 10, timeLimit: 90, shuffle: true })] }, { keepId: false });
      }
    },
    {
      id: 'tpl_mix', icon: '🎧', title: 'Слушаем и собираем', desc: 'Аудирование, буквы, порядок слов и транскрипция.',
      create() {
        return cleanTest({ title: 'Слушаем и собираем', description: 'Четыре разных задания на слух, буквы и предложения', sourceSetId: builtin.id,
          blocks: mixBlocks }, { keepId: false });
      }
    }
  ];
}

function exportTest(test) {
  storage.exportJson({ schemaVersion: 1, kind: 'lingotest', exportedAt: new Date().toISOString(), test }, 'lingocards-test-' + storage.todayStr() + '.json');
}
function importTest(input) {
  let obj = input;
  if (typeof input === 'string') {
    try { obj = JSON.parse(input); } catch (e) { throw new Error('bad-json'); }
  }
  if (!obj || typeof obj !== 'object') throw new Error('bad-json');
  const raw = obj.test && typeof obj.test === 'object' ? obj.test : (obj.kind === 'lingotest' && obj.test ? obj.test : obj);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.blocks)) throw new Error('bad-json');
  const t = cleanTest(raw, { keepId: false });
  if (!t || !t.blocks.length) throw new Error('bad-json');
  t.title = (t.title || 'Импортированный тест').slice(0, 80);
  data.tests.unshift(t);
  data.tests = data.tests.slice(0, 100);
  save();
  return t;
}
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64decode(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function encodeShare(test) {
  const pack = {
    n: test.title, d: test.description || '', s: test.sourceSetId || '',
    b: test.blocks.map(b => [b.type, b.sourceSetId || '', b.count, b.timeLimit || 0, b.shuffle ? 1 : 0,
      b.words.map(w => [w.term, w.translation, w.transcription || '', w.example || ''])])
  };
  return b64encode(JSON.stringify(pack));
}
function decodeShare(code) {
  let pack;
  try { pack = JSON.parse(b64decode(code)); } catch (e) { throw new Error('bad-share'); }
  if (!pack || typeof pack !== 'object' || !Array.isArray(pack.b)) throw new Error('bad-share');
  const test = {
    title: String(pack.n || 'Тест по ссылке').slice(0, 80), description: String(pack.d || '').slice(0, 200), sourceSetId: String(pack.s || ''),
    blocks: pack.b.map(arr => {
      if (!Array.isArray(arr)) return null;
      return {
        type: arr[0], sourceSetId: arr[1], count: arr[2], timeLimit: arr[3], shuffle: !!arr[4],
        words: (Array.isArray(arr[5]) ? arr[5] : []).map(w => Array.isArray(w) ? { term: w[0], translation: w[1], transcription: w[2] || '', example: w[3] || '' } : null).filter(Boolean)
      };
    })
  };
  return cleanTest(test, { keepId: false });
}


/* ---------- Попытки тестов ---------- */
function addAttempt(attempt) {
  data.attempts.unshift(attempt);
  data.attempts = data.attempts.slice(0, MAX_ATTEMPTS);
  save();
}
function getAttempt(id) { return data.attempts.find(a => a.id === id) || null; }
function attemptsFor(testId) { return data.attempts.filter(a => a.testId === testId); }


function exportData() {
  return {
    tests: JSON.parse(JSON.stringify(data.tests)),
    cards: Object.keys(data.cards).map(k => Object.assign({ key: k }, data.cards[k])),
    learning: JSON.parse(JSON.stringify(data.learning)),
    activity: JSON.parse(JSON.stringify(data.activity)),
    attempts: JSON.parse(JSON.stringify(data.attempts)),
    achievements: Object.assign({}, data.achievements),
    games: Object.assign({}, data.games)
  };
}
function applyImport(part, replace) {
  if (!part || typeof part !== 'object') return;
  if (Array.isArray(part.cards)) {
    // формат экспорта: [{key, favorite, difficult}]
    const arr = part.cards.map(c => {
      if (!c) return null;
      if (!c.set_id && c.key) { const i = String(c.key).indexOf('::'); if (i < 1) return null; return { set_id: String(c.key).slice(0, i), term: String(c.key).slice(i + 2), favorite: !!c.favorite, difficult: !!c.difficult }; }
      return c;
    }).filter(Boolean);
    mergePart(Object.assign({}, part, { cards: arr }), replace);
  } else mergePart(part, replace);
  save({ silent: true });
}


  return { tests, getTest, saveTest, deleteTest, newTest, newBlock, templates, exportTest, importTest, encodeShare, decodeShare, addAttempt, getAttempt, attemptsFor, exportData, applyImport };
})());
