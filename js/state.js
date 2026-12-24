// Единый объект состояния приложения. Экраны его читают, экшены в app.js его меняют.
const state = {
  builtinSets: [],      // встроенные наборы (уже нормализованные)
  sets: [],             // пользовательские наборы
  progress: {},         // прогресс по словам: "setId::term" -> запись Лейтнера
  stats: { totalSessions: 0, lastTrainingAt: 0, sessions: [] },
  settings: {
    speechEnabled: true,
    rate: 0.9,
    autoSpeak: true,
    theme: 'system',
    sessionSize: 20,
    shuffle: true,
    autoNext: true,
    teacherMode: false,
    learnLang: 'en'
  },
  current: null,        // незавершённая сессия (для блока «Продолжить»)
  session: null,        // активная сессия в памяти
  route: { name: 'home', path: '/', params: {}, query: {} },
  ui: {}                // временные данные экранов (не сохраняются)
};
