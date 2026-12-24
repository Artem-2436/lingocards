// LingoCards: простой service worker для офлайн-работы статики.
// Хеш-роутинг не трогает: все маршруты живут в #/... и приходят тем же index.html.
// Версия кеша: при любом изменении статики поднимайте номер (v9, v10, ...).
const CACHE = 'lingocards-v10';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/css/base.css',
  './assets/css/layout.css',
  './assets/css/components.css',
  './assets/css/v2.css',
  './assets/css/anim.css',
  './assets/css/social.css',
  './assets/css/kids.css',
  './data/languages.js',
  './data/builtin-words.js',
  './data/lang-ko-a.js',
  './data/lang-ko-b.js',
  './data/lang-es.js',
  './data/lang-fr.js',
  './data/lang-de.js',
  './data/lang-zh.js',
  './data/lang-ja.js',
  './data/lang-sets.js',
  './js/i18n.js',
  './js/storage.js',
  './js/model.js',
  './js/srs.js',
  './js/speech.js',
  './js/import-parse.js',
  './js/router.js',
  './js/state.js',
  './js/extras.js',
  './js/extras-tests.js',
  './js/extras-learn.js',
  './js/test-types.js',
  './js/cloud.js',
  './js/extras-social.js',
  './js/classroom-api.js',
  './js/kids-data.js',
  './js/kids-views.js',
  './js/kids.js',
  './js/app-onboarding.js',
  './js/screens/modes/flashcards.js',
  './js/screens/modes/choice.js',
  './js/screens/modes/dictation.js',
  './js/screens/modes/listen.js',
  './js/screens/modes/pairs.js',
  './js/screens/modes/timed.js',
  './js/screens/home.js',
  './js/screens/set.js',
  './js/screens/train.js',
  './js/screens/result.js',
  './js/screens/stats.js',
  './js/screens/settings.js',
  './js/screens/learn.js',
  './js/screens/cards.js',
  './js/screens/tests.js',
  './js/screens/tests-shared.js',
  './js/screens/test-edit.js',
  './js/screens/test-run-view.js',
  './js/screens/test-run.js',
  './js/screens/profile.js',
  './js/screens/games.js',
  './js/screens/feed.js',
  './js/screens/groups.js',
  './js/screens/classroom.js',
  './js/screens/class-results.js',
  './js/screens/messages.js',
  './js/screens/privacy.js',
  './js/app-modals.js',
  './js/app-modals-import.js',
  './js/app-sessions.js',
  './js/app-menu.js',
  './js/app.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(CORE.map(url => cache.add(new Request(url, { cache: 'no-cache' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Только свой сайт: Supabase и прочие внешние запросы идут мимо кеша
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Навигация: сеть, при офлайне — сохранённый index.html
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Статика: сначала сеть, чтобы новая версия JS сразу подхватывалась.
  // Кеш — только запасной вариант для офлайна.
  event.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then(cached => cached || Response.error()))
  );
});
