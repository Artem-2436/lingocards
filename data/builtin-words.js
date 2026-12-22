// Встроенный набор слов. Хранится в JS, а не в JSON, чтобы сайт работал и по file://.
// 72 слова A1–A2, 6 групп по 12 слов.
window.BUILTIN_SETS = [
  {
    id: 'builtin_en_a1a2',
    title: 'Английский для диктанта (A1–A2)',
    description: '72 слова с переводом и транскрипцией. 6 групп по 12 слов.',
    lang: 'en',
    locale: 'ru',
    isBuiltin: true,
    groups: [
      {
        id: 'g_school',
        title: 'Школа и учёба',
        words: [
          { term: 'school', transcription: '/skuːl/', translation: 'школа' },
          { term: 'teacher', transcription: '/ˈtiːtʃə/', translation: 'учитель' },
          { term: 'lesson', transcription: '/ˈlesn/', translation: 'урок' },
          { term: 'book', transcription: '/bʊk/', translation: 'книга' },
          { term: 'pen', transcription: '/pen/', translation: 'ручка' },
          { term: 'pencil', transcription: '/ˈpensl/', translation: 'карандаш' },
          { term: 'notebook', transcription: '/ˈnəʊtbʊk/', translation: 'тетрадь' },
          { term: 'homework', transcription: '/ˈhəʊmwɜːk/', translation: 'домашняя работа' },
          { term: 'question', transcription: '/ˈkwestʃən/', translation: 'вопрос' },
          { term: 'answer', transcription: '/ˈɑːnsə/', translation: 'ответ' },
          { term: 'mistake', transcription: '/mɪˈsteɪk/', translation: 'ошибка' },
          { term: 'exam', transcription: '/ɪɡˈzæm/', translation: 'экзамен' }
        ]
      },
      {
        id: 'g_home',
        title: 'Дом и вещи',
        words: [
          { term: 'house', transcription: '/haʊs/', translation: 'дом' },
          { term: 'room', transcription: '/ruːm/', translation: 'комната' },
          { term: 'kitchen', transcription: '/ˈkɪtʃɪn/', translation: 'кухня' },
          { term: 'window', transcription: '/ˈwɪndəʊ/', translation: 'окно' },
          { term: 'door', transcription: '/dɔː/', translation: 'дверь' },
          { term: 'table', transcription: '/ˈteɪbl/', translation: 'стол' },
          { term: 'chair', transcription: '/tʃeə/', translation: 'стул' },
          { term: 'bed', transcription: '/bed/', translation: 'кровать' },
          { term: 'lamp', transcription: '/læmp/', translation: 'лампа' },
          { term: 'mirror', transcription: '/ˈmɪrə/', translation: 'зеркало' },
          { term: 'key', transcription: '/kiː/', translation: 'ключ' },
          { term: 'clock', transcription: '/klɒk/', translation: 'часы' }
        ]
      },
      {
        id: 'g_food',
        title: 'Еда и напитки',
        words: [
          { term: 'bread', transcription: '/bred/', translation: 'хлеб' },
          { term: 'milk', transcription: '/mɪlk/', translation: 'молоко' },
          { term: 'butter', transcription: '/ˈbʌtə/', translation: 'масло' },
          { term: 'cheese', transcription: '/tʃiːz/', translation: 'сыр' },
          { term: 'apple', transcription: '/ˈæpl/', translation: 'яблоко' },
          { term: 'egg', transcription: '/eɡ/', translation: 'яйцо' },
          { term: 'meat', transcription: '/miːt/', translation: 'мясо' },
          { term: 'soup', transcription: '/suːp/', translation: 'суп' },
          { term: 'sugar', transcription: '/ˈʃʊɡə/', translation: 'сахар' },
          { term: 'tea', transcription: '/tiː/', translation: 'чай' },
          { term: 'water', transcription: '/ˈwɔːtə/', translation: 'вода' },
          { term: 'breakfast', transcription: '/ˈbrekfəst/', translation: 'завтрак' }
        ]
      },
      {
        id: 'g_nature',
        title: 'Природа и погода',
        words: [
          { term: 'sun', transcription: '/sʌn/', translation: 'солнце' },
          { term: 'rain', transcription: '/reɪn/', translation: 'дождь' },
          { term: 'snow', transcription: '/snəʊ/', translation: 'снег' },
          { term: 'wind', transcription: '/wɪnd/', translation: 'ветер' },
          { term: 'sky', transcription: '/skaɪ/', translation: 'небо' },
          { term: 'tree', transcription: '/triː/', translation: 'дерево' },
          { term: 'flower', transcription: '/ˈflaʊə/', translation: 'цветок' },
          { term: 'river', transcription: '/ˈrɪvə/', translation: 'река' },
          { term: 'forest', transcription: '/ˈfɒrɪst/', translation: 'лес' },
          { term: 'mountain', transcription: '/ˈmaʊntɪn/', translation: 'гора' },
          { term: 'cloud', transcription: '/klaʊd/', translation: 'облако' },
          { term: 'weather', transcription: '/ˈweðə/', translation: 'погода' }
        ]
      },
      {
        id: 'g_people',
        title: 'Люди и семья',
        words: [
          { term: 'family', transcription: '/ˈfæmɪli/', translation: 'семья' },
          { term: 'mother', transcription: '/ˈmʌðə/', translation: 'мама' },
          { term: 'father', transcription: '/ˈfɑːðə/', translation: 'папа' },
          { term: 'sister', transcription: '/ˈsɪstə/', translation: 'сестра' },
          { term: 'brother', transcription: '/ˈbrʌðə/', translation: 'брат' },
          { term: 'friend', transcription: '/frend/', translation: 'друг' },
          { term: 'child', transcription: '/tʃaɪld/', translation: 'ребёнок' },
          { term: 'woman', transcription: '/ˈwʊmən/', translation: 'женщина' },
          { term: 'man', transcription: '/mæn/', translation: 'мужчина' },
          { term: 'neighbour', transcription: '/ˈneɪbə/', translation: 'сосед' },
          { term: 'people', transcription: '/ˈpiːpl/', translation: 'люди' },
          { term: 'name', transcription: '/neɪm/', translation: 'имя' }
        ]
      },
      {
        id: 'g_verbs',
        title: 'Глаголы действия',
        words: [
          { term: 'go', transcription: '/ɡəʊ/', translation: 'идти', example: 'I go to school every day.' },
          { term: 'come', transcription: '/kʌm/', translation: 'приходить', example: 'Please come to my house.' },
          { term: 'write', transcription: '/raɪt/', translation: 'писать', example: 'She writes a letter.' },
          { term: 'read', transcription: '/riːd/', translation: 'читать', example: 'We read books in the evening.' },
          { term: 'speak', transcription: '/spiːk/', translation: 'говорить', example: 'Do you speak English?' },
          { term: 'listen', transcription: '/ˈlɪsn/', translation: 'слушать', example: 'Listen to the teacher.' },
          { term: 'learn', transcription: '/lɜːn/', translation: 'учить, учиться', example: 'We learn new words.' },
          { term: 'remember', transcription: '/rɪˈmembə/', translation: 'помнить', example: 'I remember your name.' },
          { term: 'forget', transcription: '/fəˈɡet/', translation: 'забывать', example: "Don't forget your homework." },
          { term: 'open', transcription: '/ˈəʊpən/', translation: 'открывать', example: 'Open the window, please.' },
          { term: 'close', transcription: '/kləʊz/', translation: 'закрывать', example: 'Close the door, please.' },
          { term: 'help', transcription: '/help/', translation: 'помогать', example: 'Can you help me?' }
        ]
      }
    ]
  }
];
