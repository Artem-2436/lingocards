// LingoCards: обучение (уроки), мини-игры и достижения. Расширяет объект extras из js/extras.js.
Object.assign(extras, (() => {
  const I = extras._internals;
  const data = extras.data;
  const save = I.save, saveSoon = I.saveSoon;
  const addDaily = extras.addDaily, now = extras.now, streak = extras.streak;

/* ---------- Обучение ---------- */
const LESSON_META = {
  g_school: { icon: '🏫', intro: 'Эти слова часто встречаются в школьных диктантах. Обратите внимание на двойные буквы и окончания.' },
  g_home: { icon: '🏠', intro: 'Слова о доме и вещах. Учите их парами: предмет и его перевод.' },
  g_food: { icon: '🍎', intro: 'Еда и напитки. Слова короткие, но в них легко перепутать буквы.' },
  g_nature: { icon: '🌿', intro: 'Природа и погода. Проговаривайте слова вслух — так проще запомнить написание.' },
  g_people: { icon: '👨‍👩‍👧', intro: 'Люди и семья. Следите за буквой e в середине и за окончаниями.' },
  g_verbs: { icon: '🏃', intro: 'Глаголы действия. К каждому есть пример — прочитайте его вслух.' }
};
function lessonDefs() {
  const builtin = app.langSet();
  if (!builtin) return [];
  const out = [];
  (builtin.groups || []).forEach(g => {
    const meta = LESSON_META[g.id] || { icon: g.icon || '📘', intro: g.intro || 'Короткий урок по словам этой группы.' };
    out.push({ id: 'les_' + g.id, groupId: g.id, setId: builtin.id, title: g.title, icon: meta.icon, intro: meta.intro, words: g.words });
  });
  const mixed = [];
  (builtin.groups || []).forEach(g => { g.words.slice(0, 2).forEach(w => mixed.push(w)); });
  if (mixed.length) out.push({ id: (builtin.lang === 'en' ? 'les_final' : 'les_final_' + builtin.lang), groupId: '', setId: builtin.id, title: 'Финальное повторение', icon: '🏁', intro: 'Слова из всех групп вместе. Проверьте себя перед диктантом.', words: mixed });
  return out;
}
function lessonState(id) { return data.learning.lessons[id] || { step: 0, done: false, score: 0, updatedAt: 0 }; }
function patchLesson(id, patch) {
  const cur = Object.assign({ step: 0, done: false, score: 0, updatedAt: 0 }, data.learning.lessons[id] || {});
  const wasDone = cur.done;
  Object.assign(cur, patch || {});
  cur.updatedAt = now();
  data.learning.lessons[id] = cur;
  if (cur.done && !wasDone) { addDaily('lessons', 1); }
  save();
  return cur;
}
function courseProgress() {
  const defs = lessonDefs();
  let done = 0;
  let next = null;
  defs.forEach(l => {
    const st = lessonState(l.id);
    if (st.done) done++;
    else if (!next) next = l;
  });
  return { total: defs.length, done, pct: defs.length ? Math.round(done / defs.length * 100) : 0, next: next || defs[0] || null };
}

/* ---------- Мини-игры ---------- */
function recordGame(kind, score) {
  if (!data.games || typeof data.games !== 'object') data.games = { lightning: 0, hangman: 0 };
  if ((Number(score) || 0) > (data.games[kind] || 0)) { data.games[kind] = Number(score) || 0; save(); }
}

/* ---------- Достижения ---------- */
const ACH = [
  { id: 'first_session', icon: '🚀', title: 'Первые шаги', desc: 'Пройти первую тренировку', test: c => c.sessions >= 1 },
  { id: 'streak3', icon: '🔥', title: 'Три дня подряд', desc: 'Заниматься 3 дня подряд', test: c => c.streak >= 3 },
  { id: 'streak7', icon: '📅', title: 'Неделя без пропусков', desc: 'Заниматься 7 дней подряд', test: c => c.streak >= 7 },
  { id: 'correct100', icon: '💯', title: 'Сотня ответов', desc: 'Дать 100 верных ответов', test: c => c.correct >= 100 },
  { id: 'learned50', icon: '🏆', title: '50 слов', desc: 'Выучить 50 слов', test: c => c.learned >= 50 },
  { id: 'learned_all', icon: '👑', title: 'Все слова', desc: 'Выучить все слова в наборах', test: c => c.total > 0 && c.learned >= c.total },
  { id: 'first_test', icon: '🧩', title: 'Тест собран', desc: 'Пройти первый тест', test: c => c.tests >= 1 },
  { id: 'tests5', icon: '🎯', title: 'Пять тестов', desc: 'Пройти 5 тестов', test: c => c.tests >= 5 },
  { id: 'lesson1', icon: '🎓', title: 'Первый урок', desc: 'Завершить первый урок', test: c => c.lessons >= 1 },
  { id: 'course_done', icon: '📜', title: 'Курс пройден', desc: 'Пройти все уроки обучения', test: c => c.lessonsTotal > 0 && c.lessons >= c.lessonsTotal },
  { id: 'favorites10', icon: '⭐', title: 'Копилка слов', desc: 'Добавить 10 слов в избранное', test: c => c.favorites >= 10 },
  { id: 'lightning', icon: '⚡', title: 'Молния', desc: 'Набрать 20 очков в «Слово-молнии»', test: c => (data.games.lightning || 0) >= 20 }
];
function counters() {
  let learned = 0, total = 0, correct = 0;
  app.allSets().forEach(s => { const i = app.setInfo(s.id); total += i.total; learned += i.learned; });
  Object.keys(data.activity.days).forEach(k => { correct += data.activity.days[k].correct || 0; });
  let lessons = 0;
  const defs = lessonDefs();
  defs.forEach(l => { if (lessonState(l.id).done) lessons++; });
  let favorites = 0;
  Object.keys(data.cards).forEach(k => { if (data.cards[k].favorite) favorites++; });
  return { sessions: state.stats.totalSessions || 0, streak: streak(), correct, learned, total, tests: data.attempts.length, lessons, lessonsTotal: defs.length, favorites };
}
function checkAchievements(silent) {
  const c = counters();
  const newly = [];
  ACH.forEach(a => {
    if (data.achievements[a.id]) return;
    let ok = false;
    try { ok = !!a.test(c); } catch (e) { ok = false; }
    if (ok) { data.achievements[a.id] = now(); newly.push(a); }
  });
  if (newly.length) {
    save();
    if (!silent && typeof app !== 'undefined' && app.toast) app.toast('🏆 Достижение: ' + newly.map(a => a.title).join(', '), 3500);
  }
  return newly;
}
function allAchievements() {
  return ACH.map(a => ({ id: a.id, icon: a.icon, title: a.title, desc: a.desc, unlockedAt: data.achievements[a.id] || 0 }));
}


  return { lessonDefs, lessonState, patchLesson, courseProgress, recordGame, checkAchievements, allAchievements, counters };
})());
