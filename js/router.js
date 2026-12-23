// Свой хеш-роутер: #/, #/set/:id, #/train/:setId/:mode, #/result/:sessionId, #/stats, #/settings
const router = (() => {
  const routes = [
    { name: 'home', pattern: /^\/?$/ },
    { name: 'set', pattern: /^\/set\/([^/]+)\/?$/ },
    { name: 'train', pattern: /^\/train\/([^/]+)\/([^/]+)\/?$/ },
    { name: 'result', pattern: /^\/result\/([^/]+)\/?$/ },
    { name: 'stats', pattern: /^\/stats\/?$/ },
    { name: 'settings', pattern: /^\/settings\/?$/ },
    { name: 'learn', pattern: /^\/learn\/?$/ },
    { name: 'lesson', pattern: /^\/learn\/([^/]+)\/?$/ },
    { name: 'tests', pattern: /^\/tests\/?$/ },
    { name: 'test-edit', pattern: /^\/test-edit(?:\/([^/]+))?\/?$/ },
    { name: 'test-run', pattern: /^\/test-run\/([^/]+)\/?$/ },
    { name: 'test-result', pattern: /^\/test-result\/([^/]+)\/?$/ },
    { name: 'cards', pattern: /^\/cards\/?$/ },
    { name: 'profile', pattern: /^\/profile\/?$/ },
    { name: 'games', pattern: /^\/games\/?$/ },
    { name: 'feed', pattern: /^\/feed\/?$/ },
    { name: 'groups', pattern: /^\/groups\/?$/ },
    { name: 'group', pattern: /^\/group\/([^/]+)\/?$/ },
    { name: 'class', pattern: /^\/class\/?$/ },
    { name: 'class-join', pattern: /^\/class\/join\/([^/]+)\/?$/ },
    { name: 'classroom', pattern: /^\/class\/([^/]+)\/?$/ },
    { name: 'class-result', pattern: /^\/class\/([^/]+)\/a\/([^/]+)\/?$/ },
    { name: 'class-student', pattern: /^\/class\/([^/]+)\/a\/([^/]+)\/u\/([^/]+)\/?$/ },
    { name: 'messages', pattern: /^\/messages\/?$/ },
    { name: 'chat', pattern: /^\/chat\/([^/]+)\/?$/ },
    { name: 'test-shared', pattern: /^\/test-shared\/([^/]+)\/?$/ },
    { name: 'privacy', pattern: /^\/privacy\/?$/ },
    { name: 'kids', pattern: /^\/kids\/?$/ }
  ];
  const paramNames = {
    set: ['id'],
    train: ['setId', 'mode'],
    result: ['sessionId'],
    lesson: ['lessonId'],
    'test-edit': ['id'],
    'test-run': ['id'],
    'test-result': ['attemptId'],
    group: ['id'],
    'class-join': ['code'],
    classroom: ['id'],
    'class-result': ['id', 'aid'],
    'class-student': ['id', 'aid', 'uid'],
    chat: ['id'],
    'test-shared': ['code']
  };
  let handler = null;

  function parse(hash) {
    let h = String(hash || '');
    if (h.charAt(0) === '#') h = h.slice(1);
    if (!h) h = '/';
    const qi = h.indexOf('?');
    let path = qi === -1 ? h : h.slice(0, qi);
    const query = {};
    if (qi !== -1) {
      h.slice(qi + 1).split('&').forEach(pair => {
        if (!pair) return;
        const kv = pair.split('=');
        try {
          query[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' '));
        } catch (e) { /* пропускаем битый параметр */ }
      });
    }
    if (path.charAt(0) !== '/') path = '/' + path;
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      const m = path.match(r.pattern);
      if (m) {
        const params = {};
        const names = paramNames[r.name] || [];
        names.forEach((n, idx) => {
          const raw = m[idx + 1];
          if (raw === undefined) return; // необязательный параметр отсутствует (например, /test-edit)
          try { params[n] = decodeURIComponent(raw); } catch (e) { params[n] = raw; }
        });
        return { name: r.name, path, params, query };
      }
    }
    return { name: 'notfound', path, params: {}, query };
  }

  function currentRoute() { return parse(window.location.hash); }

  function navigate(path) {
    const target = '#' + (path.charAt(0) === '/' ? path : '/' + path);
    if (window.location.hash === target) {
      // Хеш не изменился — перерисовываем экран вручную
      if (handler) handler(currentRoute());
    } else {
      window.location.hash = target;
    }
  }

  function replace(path) {
    const target = '#' + (path.charAt(0) === '/' ? path : '/' + path);
    try {
      history.replaceState(null, '', target);
    } catch (e) {
      window.location.hash = target;
      return;
    }
    if (handler) handler(currentRoute());
  }

  function build(name, params) {
    const p = params || {};
    if (name === 'set') return '/set/' + encodeURIComponent(p.id);
    if (name === 'train') return '/train/' + encodeURIComponent(p.setId) + '/' + encodeURIComponent(p.mode) + (p.groupId ? '?group=' + encodeURIComponent(p.groupId) : '');
    if (name === 'result') return '/result/' + encodeURIComponent(p.sessionId);
    if (name === 'stats') return '/stats';
    if (name === 'settings') return '/settings';
    if (name === 'learn') return '/learn';
    if (name === 'lesson') return '/learn/' + encodeURIComponent(p.lessonId || p.id || '');
    if (name === 'tests') return '/tests';
    if (name === 'test-edit') return '/test-edit' + (p.id ? '/' + encodeURIComponent(p.id) : '');
    if (name === 'test-run') return '/test-run/' + encodeURIComponent(p.id);
    if (name === 'test-result') return '/test-result/' + encodeURIComponent(p.attemptId || p.id || '');
    if (name === 'cards') return '/cards';
    if (name === 'profile') return '/profile';
    if (name === 'games') return '/games';
    if (name === 'feed') return '/feed';
    if (name === 'groups') return '/groups';
    if (name === 'group') return '/group/' + encodeURIComponent(p.id);
    if (name === 'class') return '/class';
    if (name === 'class-join') return '/class/join/' + encodeURIComponent(p.code || '');
    if (name === 'classroom') return '/class/' + encodeURIComponent(p.id);
    if (name === 'class-result') return '/class/' + encodeURIComponent(p.id) + '/a/' + encodeURIComponent(p.aid);
    if (name === 'class-student') return '/class/' + encodeURIComponent(p.id) + '/a/' + encodeURIComponent(p.aid) + '/u/' + encodeURIComponent(p.uid);
    if (name === 'messages') return '/messages';
    if (name === 'chat') return '/chat/' + encodeURIComponent(p.id);
    if (name === 'test-shared') return '/test-shared/' + encodeURIComponent(p.code || '');
    if (name === 'privacy') return '/privacy';
    if (name === 'kids') return '/kids';
    return '/';
  }

  function start(fn) {
    handler = fn;
    window.addEventListener('hashchange', () => {
      if (handler) handler(currentRoute());
    });
  }

  return { parse, currentRoute, navigate, replace, build, start };
})();
