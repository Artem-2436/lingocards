// 11 типов блоков конструктора тестов: описание и сборка вопросов.
const testTypes = (() => {
  const defs = {
    choice4: { icon: '🔤', title: 'Выбор перевода', desc: 'Дано английское слово — выберите перевод из 4 вариантов.', defaultCount: 10 },
    typing: { icon: '⌨️', title: 'Ввод перевода', desc: 'Дано английское слово — напишите перевод по-русски.', defaultCount: 10 },
    listening: { icon: '🎧', title: 'Аудирование', desc: 'Слово звучит — выберите его перевод. Нужна озвучка.', defaultCount: 8 },
    gap: { icon: '🧩', title: 'Вставь пропуск', desc: 'Вставьте английское слово в предложение (пример из словаря или простая фраза).', defaultCount: 8 },
    letters: { icon: '🔡', title: 'Собери слово', desc: 'Соберите английское слово из перемешанных букв по переводу.', defaultCount: 8 },
    truefalse: { icon: '⚖️', title: 'Верно или неверно', desc: 'Проверьте, верный ли перевод показан у слова.', defaultCount: 10 },
    match: { icon: '🔗', title: 'Подбери пару', desc: 'Соедините до 4 английских слов с их переводами. Один вопрос — одна четвёрка слов.', defaultCount: 8 },
    order: { icon: '🧱', title: 'Расставь слова по порядку', desc: 'Соберите английское предложение из слов (берутся примеры из словаря).', defaultCount: 6 },
    transcription: { icon: '🔊', title: 'Транскрипция', desc: 'Узнайте слово по транскрипции и выберите его из 4 вариантов.', defaultCount: 8 },
    timed: { icon: '⏱️', title: 'Диктант на время', desc: 'Пишите английские слова по переводу на скорость. Работает ограничение времени блока.', defaultCount: 10 },
    listenwrite: { icon: '🎧', title: 'Диктант на слух', desc: 'Слово звучит по-английски — напишите его. Слово не показывается, нужна озвучка.', defaultCount: 8 }
  };
  const orderList = ['choice4', 'typing', 'listening', 'gap', 'letters', 'truefalse', 'match', 'order', 'transcription', 'timed', 'listenwrite'];
  function has(type) { return Object.prototype.hasOwnProperty.call(defs, type); }
  function title(type) { return defs[type] ? defs[type].title : type; }
  function icon(type) { return defs[type] ? defs[type].icon : '❓'; }

  function norm(s) { return String(s || '').trim().toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' '); }
  function translationVariants(translation) {
    const out = [];
    String(translation || '').split(/[,;/]/).forEach(part => {
      const v = norm(part);
      if (v && out.indexOf(v) === -1) out.push(v);
      if (v.indexOf('to ') === 0) { const w = v.slice(3).trim(); if (w && out.indexOf(w) === -1) out.push(w); }
    });
    return out;
  }
  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function distractors(word, words, pool, need, field) {
    const seen = new Set([norm(word[field])]);
    const out = [];
    const push = list => {
      for (let i = 0; i < list.length && out.length < need; i++) {
        const v = list[i][field];
        if (!v) continue;
        const k = norm(v);
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(v);
      }
    };
    push(srs.shuffle(words.filter(w => w.term !== word.term)));
    if (out.length < need) push(srs.shuffle((pool || []).filter(w => w.term !== word.term)));
    return out;
  }

  function splitSentence(example, term) {
    const m = String(example || '').match(new RegExp('(^|[^A-Za-z])(' + escapeRe(term) + ')(?=$|[^A-Za-z])', 'i'));
    if (!m) return null;
    const idx = m.index + m[1].length;
    return { pre: example.slice(0, idx), post: example.slice(idx + term.length) };
  }

  // Собрать вопросы блока. pool — слова для дистракторов.
  function build(block, pool) {
    const all = (block.words || []).slice();
    let limit = Math.max(1, Math.min(100, Number(block.count) || 10));
    const shuffle = block.shuffle !== false;
    const picked = shuffle ? srs.shuffle(all) : all;
    const qs = [];

    if (block.type === 'order') {
      // Берём только слова с примерами, иначе предложение не собрать
      const withEx = all.filter(w => w.example && w.example.trim());
      const src = shuffle ? srs.shuffle(withEx) : withEx;
      src.slice(0, limit).forEach(w => {
        const tokens = String(w.example).trim().split(/\s+/).filter(Boolean);
        qs.push({ type: 'order', word: w, tokens: srs.shuffle(tokens), answerTokens: tokens, prompt: w.translation, example: w.example });
      });
      return qs;
    }

    if (block.type === 'match') {
      const groups = Math.max(1, Math.ceil(limit / 4));
      let list = picked.slice(0, groups * 4);
      if (list.length < 2) return [];
      for (let i = 0; i < list.length; i += 4) {
        const chunk = list.slice(i, i + 4);
        if (chunk.length >= 2) qs.push({ type: 'match', pairs: chunk.map(w => ({ term: w.term, translation: w.translation })) });
      }
      return qs;
    }

    let words = picked.slice(0, limit);
    if (block.type === 'order') {
      // Для порядка слов нужны примеры; если их нет, используем простую фразу-подсказку
      words = words.filter(w => w.example && w.example.trim());
    }
    words.forEach(w => {
      if (block.type === 'choice4') {
        const opts = srs.shuffle([w.translation].concat(distractors(w, all, pool, 3, 'translation')));
        qs.push({ type: 'choice4', word: w, options: opts, answer: w.translation, prompt: w.term });
      } else if (block.type === 'typing') {
        qs.push({ type: 'typing', word: w, accept: translationVariants(w.translation), prompt: w.translation });
      } else if (block.type === 'listening') {
        const opts = srs.shuffle([w.translation].concat(distractors(w, all, pool, 3, 'translation')));
        qs.push({ type: 'listening', word: w, options: opts, answer: w.translation, prompt: w.term });
      } else if (block.type === 'gap') {
        const parts = splitSentence(w.example, w.term) || { pre: 'I know the word ', post: '.' };
        qs.push({ type: 'gap', word: w, pre: parts.pre, post: parts.post, accept: [norm(w.term)], prompt: w.translation });
      } else if (block.type === 'letters') {
        const letters = String(w.term).replace(/\s+/g, '').split('');
        qs.push({ type: 'letters', word: w, letters: srs.shuffle(letters), prompt: w.translation });
      } else if (block.type === 'truefalse') {
        const wrong = distractors(w, all, pool, 1, 'translation');
        const useWrong = wrong.length > 0 && Math.random() < 0.5;
        qs.push({ type: 'truefalse', word: w, shown: useWrong ? wrong[0] : w.translation, isTrue: !useWrong, prompt: w.term });
      } else if (block.type === 'order') {
        const tokens = String(w.example).trim().split(/\s+/).filter(Boolean);
        if (tokens.length < 3) tokens.push('(' + w.term + ')');
        qs.push({ type: 'order', word: w, tokens: srs.shuffle(tokens), answerTokens: tokens, prompt: w.translation, example: w.example });
      } else if (block.type === 'transcription') {
        const enOpts = distractors(w, all, pool, 3, 'term');
        const opts = srs.shuffle([w.term].concat(enOpts));
        qs.push({ type: 'transcription', word: w, options: opts, answer: w.term, prompt: w.transcription || w.translation, useTranslation: !w.transcription });
      } else if (block.type === 'timed') {
        qs.push({ type: 'timed', word: w, accept: translationVariants(w.translation), prompt: w.translation });
      } else if (block.type === 'listenwrite') {
        qs.push({ type: 'listenwrite', word: w, accept: [norm(w.term)], prompt: '' });
      }
    });
    return qs;
  }

  // Сколько вопросов реально получится из блока (для подсказки в конструкторе)
  function estimate(block) {
    if (!block || !Array.isArray(block.words) || !block.words.length) return 0;
    const count = Math.max(1, Number(block.count) || 10);
    if (block.type === 'match') return Math.max(1, Math.ceil(Math.min(block.words.length, count) / 4));
    if (block.type === 'order') {
      const ex = block.words.filter(w => w.example && w.example.trim()).length;
      return ex ? Math.min(ex, count) : 0;
    }
    return Math.min(block.words.length, count);
  }

  return { defs, orderList, has, title, icon, build, estimate, norm, translationVariants };
})();
