// Тексты интерфейса. Модель данных не зависит от языка: здесь только строки UI.
const i18n = (() => {
  const locale = 'ru';
  const strings = {
    'app.name': 'LingoCards',
    'app.tagline': 'Тренажёр иностранных слов',
    'nav.sets': 'Наборы',
    'nav.stats': 'Статистика',
    'nav.settings': 'Настройки',
    'nav.home': '← Все наборы',
    'nav.back': '← Назад',
    'theme.toggle': 'Переключить тему',
    'mode.flashcards': 'Карточки',
    'mode.choice': 'Выбор перевода',
    'mode.dictation': 'Диктант',
    'mode.pairs': 'Пары',
    'mode.mistakes': 'Повторить ошибки',
    'mode.timed': 'Диктант на время',
    'mode.listen': 'Диктант на слух',
    'mode.review': 'Повторение по коробкам',
    'mode.flashcards.desc': 'Переворачивайте карточки и отмечайте, знаете ли слово',
    'mode.choice.desc': 'Выберите правильный перевод из четырёх вариантов',
    'mode.dictation.desc': 'Печатайте слова на изучаемом языке по переводу',
    'mode.pairs.desc': 'Найдите пары «слово — перевод»',
    'mode.mistakes.desc': 'Короткая сессия только по словам с ошибками',
    'mode.timed.desc': '20 слов за 5 минут и оценка 2–5',
    'mode.listen.desc': 'Сайт читает слово или фразу вслух — напишите её на изучаемом языке',
    'mode.review.desc': 'Карточки по коробкам Лейтнера: сначала то, что пора повторить',
    'status.new': 'Новое',
    'status.progress': 'В процессе',
    'status.learned': 'Выучено',
    'grade.5': 'Отлично!',
    'grade.4': 'Хорошо!',
    'grade.3': 'Неплохо, но стоит повторить.',
    'grade.2': 'Нужно ещё потренироваться.',
    // Обязательные сообщения из Приложения C ТЗ
    'msg.noLearned': 'Пока нет выученных слов. Пройдите тренировку.',
    'msg.noMistakes': 'Ошибок нет. Отличная работа!',
    'msg.emptySet': 'В наборе нет слов. Добавьте слова или импортируйте список.',
    'msg.saveError': 'Не удалось сохранить прогресс. Сделайте экспорт данных.',
    'msg.noSpeech': 'Озвучка недоступна в этом браузере.',
    'msg.badImport': 'Не удалось прочитать файл. Проверьте, что это JSON из этого сайта.',
    'msg.deleteSet': 'Удалить набор и его прогресс?',
    'msg.timeUp': 'Время вышло!',
    'msg.emptyHome': 'Создайте первый набор или начните со встроенного'
  };
  // Простой шаблон: t('key', {n: 5}) подставит {n}
  function t(key, vars) {
    let s = Object.prototype.hasOwnProperty.call(strings, key) ? strings[key] : key;
    if (vars) {
      Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
    }
    return s;
  }
  return { locale, strings, t };
})();
