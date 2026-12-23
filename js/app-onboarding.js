// Онбординг: попап при входе (наш сайт и канал), вопрос «ребёнок или подросток?», согласие с политикой.
const onboarding = (() => {
  const AGE_KEY = 'lexi.age.v1';
  const WELCOME_KEY = 'lexi.welcome.shown';
  const CONSENT_KEY = 'lexi.consent.v1';
  const links = {
    site: 'https://artem-2436.github.io/Xcortex',
    channel: 'https://max.ru/join/lMchmcw8AyA-A7mHn2U8ZZdZAYlXLd2FVbPAAgMLqBE'
  };

  function ageGroup() {
    try { return localStorage.getItem(AGE_KEY) || ''; } catch (e) { return ''; }
  }
  function saveAge(v) {
    try {
      if (v) localStorage.setItem(AGE_KEY, v); else localStorage.removeItem(AGE_KEY);
    } catch (e) { /* localStorage недоступен */ }
  }
  function setAgeGroup(v) {
    saveAge(v);
    if (v === 'child') {
      if (typeof kids !== 'undefined') {
        kids.activate({ silent: true });
        router.navigate('/kids');
      }
    } else {
      if (typeof kids !== 'undefined' && kids.isActive()) kids.deactivate(true);
      try { sessionStorage.removeItem('lexi.kids.exited'); } catch (e) { /* ok */ }
      if (router.currentRoute().name === 'kids') router.navigate('/');
    }
  }
  function consent() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveConsent(login) {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ at: Date.now(), login: login || '' })); } catch (e) { /* ok */ }
  }
  function welcomeShown() {
    try { return sessionStorage.getItem(WELCOME_KEY) === '1'; } catch (e) { return false; }
  }
  function markWelcomeShown() {
    try { sessionStorage.setItem(WELCOME_KEY, '1'); } catch (e) { /* ok */ }
  }

  function showWelcome() {
    let m = null;
    function finish() {
      markWelcomeShown();
      if (m) m.close();
      setTimeout(() => { if (!ageGroup() && !(typeof kids !== 'undefined' && kids.isActive())) askAge(); }, 250);
    }
    m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">Добро пожаловать в LingoCards!</h2>' +
        '<button type="button" class="icon-btn" data-wclose aria-label="Закрыть">✕</button></div>' +
      '<div class="modal-body">' +
        '<p>Мы делаем LingoCards для вас. Загляните на наш сайт и в наш канал — там новости, идеи и обновления.</p>' +
        '<div class="welcome-links">' +
          '<a class="btn btn-primary btn-block" href="' + links.site + '" target="_blank" rel="noopener noreferrer">🌐 Наш сайт</a>' +
          '<a class="btn btn-secondary btn-block" href="' + links.channel + '" target="_blank" rel="noopener noreferrer">📣 Наш канал</a>' +
        '</div>' +
        '<p class="hint">Окно можно закрыть в любой момент. Оно не мешает пользоваться сайтом.</p>' +
      '</div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-secondary" data-wclose>Закрыть</button></div>',
      { onEsc: finish }
    );
    m.modal.querySelectorAll('[data-wclose]').forEach(b => b.addEventListener('click', finish));
  }

  function askAge() {
    let m = null;
    let done = false;
    function pick(v) {
      if (done) return;
      done = true;
      if (m) m.close();
      setAgeGroup(v);
    }
    m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">Скажи, кто ты?</h2></div>' +
      '<div class="modal-body">' +
        '<p>Это нужно, чтобы выбрать подходящий режим. Выбор можно поменять в настройках.</p>' +
        '<div class="age-choice">' +
          '<button type="button" class="age-card age-child" data-age="child"><span class="age-emoji" aria-hidden="true">🧒</span><span class="bold">Я ребёнок</span><span class="muted small">6–10 лет · детский режим с героем и играми</span></button>' +
          '<button type="button" class="age-card age-teen" data-age="teen"><span class="age-emoji" aria-hidden="true">🧑</span><span class="bold">Я подросток</span><span class="muted small">Обычный режим: слова, тесты, лента и чаты</span></button>' +
        '</div>' +
      '</div>',
      { onEsc: () => { done = true; m.close(); } }
    );
    m.modal.querySelectorAll('[data-age]').forEach(b => b.addEventListener('click', () => pick(b.getAttribute('data-age'))));
  }

  // Запускается после первой отрисовки. В детском режиме попапы не показываем.
  function init() {
    if (typeof kids !== 'undefined' && kids.isActive()) return;
    if (!welcomeShown()) { showWelcome(); return; }
    if (!ageGroup()) askAge();
  }

  return { init, ageGroup, setAgeGroup, consent, saveConsent, showWelcome, askAge, markWelcomeShown, links };
})();
