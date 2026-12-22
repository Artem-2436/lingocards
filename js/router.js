// Свой хеш-роутер: #/, #/set/:id, #/train/:setId/:mode, #/result/:sessionId, #/stats, #/settings
const router = (() => {
  const routes = [
    { name: 'home', pattern: /^\/?$/ },
    { name: 'set', pattern: /^\/set\/([^/]+)\/?$/ },
    { name: 'train', pattern: /^\/train\/([^/]+)\/([^/]+)\/?$/ },
    { name: 'result', pattern: /^\/result\/([^/]+)\/?$/ },
    { name: 'stats', pattern: /^\/stats\/?$/ },
    { name: 'settings', pattern: /^\/settings\/?$/ }
  ];
  const paramNames = {
    set: ['id'],
    train: ['setId', 'mode'],
    result: ['sessionId']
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
          try { params[n] = decodeURIComponent(m[idx + 1]); } catch (e) { params[n] = m[idx + 1]; }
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
