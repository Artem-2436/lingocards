// Собирает встроенные наборы для всех языков из window.LINGO_WORDS.
// Английский набор остаётся в data/builtin-words.js и идёт первым.
(function () {
  const sets = Array.isArray(window.BUILTIN_SETS) ? window.BUILTIN_SETS : [];
  const meta = window.LINGO_LANGS || [];
  Object.keys(window.LINGO_WORDS || {}).forEach(lang => {
    const m = meta.find(x => x.id === lang) || { id: lang, setTitle: lang, setDesc: '' };
    sets.push({
      id: 'builtin_' + lang + '_a1',
      title: m.setTitle,
      description: m.setDesc,
      lang,
      locale: 'ru',
      isBuiltin: true,
      groups: window.LINGO_WORDS[lang]
    });
  });
  window.BUILTIN_SETS = sets;
})();
