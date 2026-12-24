// Данные детского режима: герои, 10 тем по 10 слов (A1), наклейки. Всё локально, без сети.
const KIDS_DATA = {
  heroes: [
    { id: 'fox', name: 'Лисёнок', emoji: '🦊', color: '#FF8A3D', about: 'Хитрый и весёлый' },
    { id: 'kitten', name: 'Котёнок', emoji: '🐱', color: '#F5A524', about: 'Ласковый и смелый' },
    { id: 'owl', name: 'Совёнок', emoji: '🦉', color: '#7C5CFF', about: 'Умный и спокойный' },
    { id: 'penguin', name: 'Пингвин', emoji: '🐧', color: '#3BB4FF', about: 'Дружелюбный и стойкий' },
    { id: 'dino', name: 'Динозаврик', emoji: '🦕', color: '#22C55E', about: 'Любопытный и смелый' },
    { id: 'bunny', name: 'Зайчик', emoji: '🐰', color: '#FF7FB0', about: 'Быстрый и весёлый' }
  ],
  themes: [
    {
      id: 'animals', title: 'Животные', icon: '🐾',
      words: [
        { emoji: '🐱', term: 'cat', translation: 'кошка', phrase: 'The cat says meow.' },
        { emoji: '🐶', term: 'dog', translation: 'собака', phrase: 'The dog is big.' },
        { emoji: '🐮', term: 'cow', translation: 'корова', phrase: 'The cow gives milk.' },
        { emoji: '🦆', term: 'duck', translation: 'утка', phrase: 'The duck can swim.' },
        { emoji: '🐟', term: 'fish', translation: 'рыба', phrase: 'The fish is in the water.' },
        { emoji: '🐦', term: 'bird', translation: 'птица', phrase: 'The bird can fly.' },
        { emoji: '🐻', term: 'bear', translation: 'медведь', phrase: 'The bear likes honey.' },
        { emoji: '🐸', term: 'frog', translation: 'лягушка', phrase: 'The frog is green.' },
        { emoji: '🐴', term: 'horse', translation: 'лошадь', phrase: 'The horse can run.' },
        { emoji: '🐷', term: 'pig', translation: 'свинья', phrase: 'The pig is pink.' }
      ]
    },
    {
      id: 'food', title: 'Еда', icon: '🍎',
      words: [
        { emoji: '🍎', term: 'apple', translation: 'яблоко', phrase: 'I eat an apple.' },
        { emoji: '🍞', term: 'bread', translation: 'хлеб', phrase: 'The bread is fresh.' },
        { emoji: '🥛', term: 'milk', translation: 'молоко', phrase: 'I drink milk.' },
        { emoji: '🥚', term: 'egg', translation: 'яйцо', phrase: 'The egg is white.' },
        { emoji: '🍌', term: 'banana', translation: 'банан', phrase: 'The banana is yellow.' },
        { emoji: '🎂', term: 'cake', translation: 'торт', phrase: 'The cake is sweet.' },
        { emoji: '🧀', term: 'cheese', translation: 'сыр', phrase: 'The cheese is yellow.' },
        { emoji: '💧', term: 'water', translation: 'вода', phrase: 'I drink water.' },
        { emoji: '🍬', term: 'candy', translation: 'конфета', phrase: 'The candy is sweet.' },
        { emoji: '🍲', term: 'soup', translation: 'суп', phrase: 'The soup is hot.' }
      ]
    },
    {
      id: 'colors', title: 'Цвета', icon: '🎨',
      words: [
        { emoji: '🔴', term: 'red', translation: 'красный', phrase: 'The apple is red.' },
        { emoji: '🔵', term: 'blue', translation: 'синий', phrase: 'The sky is blue.' },
        { emoji: '🟡', term: 'yellow', translation: 'жёлтый', phrase: 'The sun is yellow.' },
        { emoji: '🟢', term: 'green', translation: 'зелёный', phrase: 'The frog is green.' },
        { emoji: '🟠', term: 'orange', translation: 'оранжевый', phrase: 'The fox is orange.' },
        { emoji: '🎀', term: 'pink', translation: 'розовый', phrase: 'The bow is pink.' },
        { emoji: '🟣', term: 'purple', translation: 'фиолетовый', phrase: 'The grape is purple.' },
        { emoji: '⚫', term: 'black', translation: 'чёрный', phrase: 'The cat is black.' },
        { emoji: '⚪', term: 'white', translation: 'белый', phrase: 'The milk is white.' },
        { emoji: '🟤', term: 'brown', translation: 'коричневый', phrase: 'The bear is brown.' }
      ]
    },
    {
      id: 'family', title: 'Семья', icon: '👨‍👩‍👧‍👦',
      words: [
        { emoji: '👩', term: 'mom', translation: 'мама', phrase: 'My mom is kind.' },
        { emoji: '👨', term: 'dad', translation: 'папа', phrase: 'My dad is strong.' },
        { emoji: '👧', term: 'sister', translation: 'сестра', phrase: 'My sister is little.' },
        { emoji: '👦', term: 'brother', translation: 'брат', phrase: 'My brother plays football.' },
        { emoji: '👵', term: 'grandma', translation: 'бабушка', phrase: 'My grandma bakes cakes.' },
        { emoji: '👴', term: 'grandpa', translation: 'дедушка', phrase: 'My grandpa tells stories.' },
        { emoji: '👶', term: 'baby', translation: 'малыш', phrase: 'The baby is sleeping.' },
        { emoji: '🧑‍🤝‍🧑', term: 'friend', translation: 'друг', phrase: 'My friend is funny.' },
        { emoji: '👩‍🦰', term: 'aunt', translation: 'тётя', phrase: 'My aunt is nice.' },
        { emoji: '🏡', term: 'family', translation: 'семья', phrase: 'I love my family.' }
      ]
    },
    {
      id: 'school', title: 'Школа', icon: '🏫',
      words: [
        { emoji: '📚', term: 'book', translation: 'книга', phrase: 'I read a book.' },
        { emoji: '🖊️', term: 'pen', translation: 'ручка', phrase: 'The pen is blue.' },
        { emoji: '✏️', term: 'pencil', translation: 'карандаш', phrase: 'I draw with a pencil.' },
        { emoji: '🎒', term: 'bag', translation: 'рюкзак', phrase: 'My bag is red.' },
        { emoji: '🏫', term: 'school', translation: 'школа', phrase: 'I go to school.' },
        { emoji: '🧑‍🏫', term: 'teacher', translation: 'учитель', phrase: 'The teacher is kind.' },
        { emoji: '🪑', term: 'chair', translation: 'стул', phrase: 'The chair is small.' },
        { emoji: '📏', term: 'ruler', translation: 'линейка', phrase: 'The ruler is long.' },
        { emoji: '📓', term: 'notebook', translation: 'тетрадь', phrase: 'My notebook is clean.' },
        { emoji: '🕐', term: 'clock', translation: 'часы', phrase: 'The clock is on the wall.' }
      ]
    },
    {
      id: 'body', title: 'Тело', icon: '✋',
      words: [
        { emoji: '✋', term: 'hand', translation: 'рука', phrase: 'This is my hand.' },
        { emoji: '👁️', term: 'eye', translation: 'глаз', phrase: 'I see with my eyes.' },
        { emoji: '👃', term: 'nose', translation: 'нос', phrase: 'My nose is small.' },
        { emoji: '👂', term: 'ear', translation: 'ухо', phrase: 'I hear with my ears.' },
        { emoji: '👄', term: 'mouth', translation: 'рот', phrase: 'My mouth is open.' },
        { emoji: '🦶', term: 'foot', translation: 'ступня', phrase: 'My foot is big.' },
        { emoji: '🦵', term: 'leg', translation: 'нога', phrase: 'My leg can run.' },
        { emoji: '🙂', term: 'face', translation: 'лицо', phrase: 'My face is clean.' },
        { emoji: '🦷', term: 'tooth', translation: 'зуб', phrase: 'My tooth is white.' },
        { emoji: '💇', term: 'hair', translation: 'волосы', phrase: 'Her hair is long.' }
      ]
    },
    {
      id: 'toys', title: 'Игрушки', icon: '🧸',
      words: [
        { emoji: '⚽', term: 'ball', translation: 'мяч', phrase: 'I play with a ball.' },
        { emoji: '🧸', term: 'teddy', translation: 'мишка', phrase: 'My teddy is soft.' },
        { emoji: '🪆', term: 'doll', translation: 'кукла', phrase: 'The doll is pretty.' },
        { emoji: '🚗', term: 'car', translation: 'машинка', phrase: 'The car is fast.' },
        { emoji: '🤖', term: 'robot', translation: 'робот', phrase: 'The robot can walk.' },
        { emoji: '🚂', term: 'train', translation: 'поезд', phrase: 'The train is long.' },
        { emoji: '🧱', term: 'blocks', translation: 'кубики', phrase: 'I build with blocks.' },
        { emoji: '🧩', term: 'puzzle', translation: 'пазл', phrase: 'The puzzle is fun.' },
        { emoji: '🥁', term: 'drum', translation: 'барабан', phrase: 'I play the drum.' },
        { emoji: '🎈', term: 'balloon', translation: 'шарик', phrase: 'The balloon is red.' }
      ]
    },
    {
      id: 'house', title: 'Дом', icon: '🏠',
      words: [
        { emoji: '🏠', term: 'house', translation: 'дом', phrase: 'This is my house.' },
        { emoji: '🚪', term: 'door', translation: 'дверь', phrase: 'Open the door.' },
        { emoji: '🪟', term: 'window', translation: 'окно', phrase: 'The window is big.' },
        { emoji: '🛏️', term: 'bed', translation: 'кровать', phrase: 'I sleep in my bed.' },
        { emoji: '🛋️', term: 'sofa', translation: 'диван', phrase: 'The sofa is soft.' },
        { emoji: '💡', term: 'lamp', translation: 'лампа', phrase: 'The lamp is bright.' },
        { emoji: '🍳', term: 'kitchen', translation: 'кухня', phrase: 'The kitchen is small.' },
        { emoji: '🛁', term: 'bath', translation: 'ванна', phrase: 'The bath is warm.' },
        { emoji: '🔑', term: 'key', translation: 'ключ', phrase: 'The key is small.' },
        { emoji: '📺', term: 'tv', translation: 'телевизор', phrase: 'I watch TV.' }
      ]
    },
    {
      id: 'nature', title: 'Природа', icon: '🌳',
      words: [
        { emoji: '☀️', term: 'sun', translation: 'солнце', phrase: 'The sun is bright.' },
        { emoji: '🌙', term: 'moon', translation: 'луна', phrase: 'The moon is at night.' },
        { emoji: '⭐', term: 'star', translation: 'звезда', phrase: 'The star is small.' },
        { emoji: '🌳', term: 'tree', translation: 'дерево', phrase: 'The tree is tall.' },
        { emoji: '🌸', term: 'flower', translation: 'цветок', phrase: 'The flower is pink.' },
        { emoji: '🌧️', term: 'rain', translation: 'дождь', phrase: 'I like rain.' },
        { emoji: '❄️', term: 'snow', translation: 'снег', phrase: 'The snow is white.' },
        { emoji: '☁️', term: 'cloud', translation: 'облако', phrase: 'The cloud is white.' },
        { emoji: '🌊', term: 'sea', translation: 'море', phrase: 'The sea is blue.' },
        { emoji: '🌿', term: 'grass', translation: 'трава', phrase: 'The grass is green.' }
      ]
    },
    {
      id: 'transport', title: 'Транспорт', icon: '🚌',
      words: [
        { emoji: '🚗', term: 'car', translation: 'машина', phrase: 'The car is red.' },
        { emoji: '🚌', term: 'bus', translation: 'автобус', phrase: 'The bus is big.' },
        { emoji: '🚲', term: 'bike', translation: 'велосипед', phrase: 'I ride a bike.' },
        { emoji: '🚂', term: 'train', translation: 'поезд', phrase: 'The train is fast.' },
        { emoji: '✈️', term: 'plane', translation: 'самолёт', phrase: 'The plane can fly.' },
        { emoji: '🚢', term: 'ship', translation: 'корабль', phrase: 'The ship is big.' },
        { emoji: '🚕', term: 'taxi', translation: 'такси', phrase: 'The taxi is yellow.' },
        { emoji: '⛵', term: 'boat', translation: 'лодка', phrase: 'The boat is on the water.' },
        { emoji: '🚚', term: 'truck', translation: 'грузовик', phrase: 'The truck is long.' },
        { emoji: '🚁', term: 'helicopter', translation: 'вертолёт', phrase: 'The helicopter is in the sky.' }
      ]
    }
  ],
  stickers: [
    { id: 'first', icon: '🌟', title: 'Первый шаг', desc: 'Сыграть первую игру' },
    { id: 'games5', icon: '🎈', title: 'Пять игр', desc: 'Сыграть 5 игр' },
    { id: 'games20', icon: '🎠', title: 'Чемпион игр', desc: 'Сыграть 20 игр' },
    { id: 'stars10', icon: '✨', title: 'Десять звёзд', desc: 'Собрать 10 звёзд' },
    { id: 'stars50', icon: '🌈', title: 'Звёздный дождь', desc: 'Собрать 50 звёзд' },
    { id: 'stars150', icon: '🚀', title: 'Космос', desc: 'Собрать 150 звёзд' },
    { id: 'correct20', icon: '🧠', title: 'Умник', desc: 'Верно ответить 20 раз' },
    { id: 'correct100', icon: '🏅', title: 'Знаток', desc: 'Верно ответить 100 раз' },
    { id: 'streak3', icon: '🔥', title: 'Три дня подряд', desc: 'Заниматься 3 дня подряд' },
    { id: 'streak7', icon: '👑', title: 'Неделя подряд', desc: 'Заниматься 7 дней подряд' }
  ],
  games: [
    { id: 'pairs', icon: '🧩', title: 'Найди пару', desc: 'Соедини слово и картинку' },
    { id: 'choose', icon: '👆', title: 'Выбери из трёх', desc: 'Выбери правильный перевод' },
    { id: 'build', icon: '🔤', title: 'Собери слово', desc: 'Поставь буквы по порядку' },
    { id: 'listen', icon: '👂', title: 'Услышь и нажми', desc: 'Послушай слово и найди картинку' },
    { id: 'write', icon: '✍️', title: 'Пропиши слово', desc: 'Напиши слово по буквам' }
  ]
};

// Темы детского режима для выбранного языка:
// для английского — готовые темы KIDS_DATA, для остальных — темы встроенного набора языка.
const KIDS_EN_THEMES = KIDS_DATA.themes;
Object.defineProperty(KIDS_DATA, 'themes', {
  configurable: true,
  get() {
    const lang = (typeof app !== 'undefined' && app.langInfo) ? app.langInfo().id : 'en';
    return kidsThemesFor(lang);
  }
});
function kidsThemesFor(lang) {
  if (!lang || lang === 'en') return KIDS_EN_THEMES;
  const set = (typeof app !== 'undefined' && app.langSet) ? app.langSet(lang) : null;
  if (!set || !set.groups || !set.groups.length) return KIDS_EN_THEMES;
  return set.groups.map(g => ({
    id: g.id,
    title: g.title,
    icon: g.icon || '📘',
    words: (g.words || []).map(w => ({
      emoji: w.emoji || '📘',
      term: w.term,
      translation: w.translation,
      transcription: w.transcription || '',
      phrase: w.example || ''
    }))
  }));
}
