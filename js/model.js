// Модель данных: наборы и слова. Не зависит от UI.
const model = (() => {
  let seq = 0;
  function uid(prefix) {
    seq += 1;
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + seq.toString(36);
  }
  function now() { return Date.now(); }

  // Проверка слова: возвращает текст ошибки или null
  function validateWord(word) {
    if (!word) return 'Пустое слово';
    const term = typeof word.term === 'string' ? word.term.trim() : '';
    const translation = typeof word.translation === 'string' ? word.translation.trim() : '';
    if (!term) return 'Укажите слово';
    if (!translation) return 'Укажите перевод';
    if (term.length > 80) return 'Слово слишком длинное (до 80 символов)';
    if (translation.length > 120) return 'Перевод слишком длинный (до 120 символов)';
    if ((word.example || '').length > 200) return 'Пример слишком длинный (до 200 символов)';
    if ((word.transcription || '').length > 60) return 'Транскрипция слишком длинная (до 60 символов)';
    return null;
  }

  function createWord(data) {
    const d = data || {};
    const word = {
      id: (typeof d.id === 'string' && d.id) ? d.id : uid('w'),
      term: String(d.term || '').trim(),
      translation: String(d.translation || '').trim(),
      transcription: String(d.transcription || '').trim(),
      example: String(d.example || '').trim(),
      createdAt: Number(d.createdAt) || now()
    };
    if (validateWord(word)) return null;
    return word;
  }

  function createSet(data) {
    const d = data || {};
    const title = String(d.title || '').trim().slice(0, 60) || 'Новый набор';
    const t = now();
    return {
      id: uid('set'),
      title,
      description: String(d.description || '').trim().slice(0, 200),
      lang: 'en',
      locale: 'ru',
      isBuiltin: false,
      createdAt: t,
      updatedAt: t,
      words: Array.isArray(d.words) ? d.words.map(createWord).filter(Boolean) : []
    };
  }

  // Копия встроенного набора или обычного набора «себе»
  function cloneSet(set, opts) {
    const o = opts || {};
    const t = now();
    let title = String(o.title || (set.title + ' (копия)')).slice(0, 60);
    return {
      id: uid('set'),
      title,
      description: set.description || '',
      lang: 'en',
      locale: 'ru',
      isBuiltin: false,
      createdAt: t,
      updatedAt: t,
      words: (set.words || []).map(w => createWord({
        term: w.term, translation: w.translation, transcription: w.transcription || '', example: w.example || ''
      })).filter(Boolean)
    };
  }

  // Встроенные наборы разворачиваются в обычный вид: группы + плоский список слов
  function normalizeBuiltin(b) {
    const flat = [];
    const groups = (b.groups || []).map(g => {
      const gw = (g.words || []).map((w, i) => {
        const word = {
          id: 'bw_' + g.id + '_' + i,
          term: w.term,
          translation: w.translation,
          transcription: w.transcription || '',
          example: w.example || '',
          emoji: w.emoji || '',
          createdAt: 0,
          groupId: g.id
        };
        flat.push(word);
        return word;
      });
      return { id: g.id, title: g.title, icon: g.icon || '', intro: g.intro || '', words: gw };
    });
    return {
      id: b.id, title: b.title, description: b.description || '',
      lang: b.lang || 'en', locale: b.locale || 'ru', isBuiltin: true,
      createdAt: 0, updatedAt: 0, words: flat, groups
    };
  }

  return { uid, createWord, createSet, cloneSet, validateWord, normalizeBuiltin };
})();
