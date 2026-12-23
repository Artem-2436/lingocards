// Раздел «Класс» (XCO-17): комнаты учителя, вступление по коду и ссылке, задания класса.
const screenClass = {
  render(root) {
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head"><h1>Класс</h1><p class="page-sub">Комнаты класса, задания учителя и результаты.</p></div>' +
        social.gateHtml('Раздел «Класс» доступен после входа в аккаунт.');
      return;
    }
    root.innerHTML = '<div class="page-head"><h1>Класс</h1><p class="page-sub">Комнаты класса, задания учителя и ваши результаты.</p></div>' +
      '<div id="class-root" class="stack" style="max-width:820px"><div class="card"><p class="muted small">Загружаем классы…</p></div></div>';
    const host = root.querySelector('#class-root');
    let destroyed = false;
    let data = { classrooms: [], studies: [] };
    let busy = false;

    function isTeacher() { return state.settings.teacherMode === true; }

    function render() {
      if (destroyed) return;
      const isT = isTeacher();
      const ownerRooms = data.classrooms.filter(c => c.role === 'owner');
      const joinedRooms = data.classrooms.filter(c => c.role !== 'owner');
      const roomCard = c => {
        const href = '#/class/' + encodeURIComponent(c.id);
        const owner = c.owner || {};
        return '<article class="card stack">' +
          '<div class="grow">' +
            '<a class="bold wrap-anywhere" href="' + href + '" style="font-size:var(--fs-lg)">' + (c.role === 'owner' ? '🏫 ' : '👨‍🏫 ') + app.esc(c.name) + '</a>' +
            '<div class="muted small wrap-anywhere">' + (c.role === 'owner'
              ? 'Вы учитель · Код: <b>' + app.esc(c.invite_code) + '</b>'
              : 'Учитель: ' + app.esc(owner.display_name || owner.login || '—')) + '</div>' +
            '<div class="muted small">Учеников: ' + (c.members || 0) + ' · Заданий: ' + (c.assignments || 0) + '</div>' +
          '</div>' +
          '<div class="row"><a class="btn btn-primary btn-sm" href="' + href + '">Открыть класс</a></div>' +
        '</article>';
      };
      const studiesHtml = data.studies.length
        ? data.studies.map(a => {
            const meta = classApi.kindMeta(a.kind);
            const r = a.result;
            const resLine = r
              ? '<div class="small">Ваш результат: <b>' + r.score + ' из ' + r.total + '</b> (' + r.best_pct + '%) · ' + app.fmtDateTime(Date.parse(r.last_at)) + (r.attempts > 1 ? ' · попыток: ' + r.attempts : '') + '</div>'
              : '<div class="muted small">Ещё не выполнено</div>';
            const teacher = a.teacher ? (a.teacher.display_name || a.teacher.login) : '—';
            return '<article class="card stack">' +
              '<div class="row" style="gap:8px;align-items:flex-start">' +
                '<span style="font-size:1.5em" aria-hidden="true">' + meta.icon + '</span>' +
                '<div class="grow">' +
                  '<div class="bold wrap-anywhere">' + app.esc(a.title) + '</div>' +
                  '<div class="muted small wrap-anywhere">' + meta.label + ' · ' + app.esc(a.classroom_name) + ' · учитель: ' + app.esc(teacher) + ' · ' + app.fmtDateTime(Date.parse(a.created_at)) + '</div>' +
                  (a.description ? '<div class="small wrap-anywhere" style="margin-top:4px">' + app.esc(a.description) + '</div>' : '') +
                  '<div style="margin-top:6px">' + resLine + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="row">' +
                '<button type="button" class="btn btn-primary btn-sm" data-open-study="' + app.esc(a.id) + '" data-cid="' + app.esc(a.classroom_id) + '">' + (r ? '▶ Пройти ещё раз' : '▶ Выполнить') + '</button>' +
                (r ? '<a class="btn btn-secondary btn-sm" href="#/class/' + encodeURIComponent(a.classroom_id) + '/a/' + encodeURIComponent(a.id) + '">Мои ошибки</a>' : '') +
              '</div>' +
            '</article>';
          }).join('')
        : '<div class="card"><p class="muted small" style="margin:0">Заданий от учителя пока нет. Вступите в класс по коду или ссылке — задания появятся здесь.</p></div>';

      host.innerHTML =
        (isT
          ? '<section class="card stack">' +
              '<h2>Создать комнату класса</h2>' +
              '<div class="field"><label for="cls-name">Название класса</label><input class="input" id="cls-name" maxlength="60" autocomplete="off" placeholder="Например, Английский 7Б"></div>' +
              '<p class="error-text" id="cls-err" hidden></p>' +
              '<div class="row"><button type="button" class="btn btn-primary" id="cls-create">Создать комнату</button></div>' +
              '<p class="hint">После создания появится код из 6 символов и ссылка для учеников. Комнат может быть несколько.</p>' +
            '</section>'
          : '<section class="card stack">' +
              '<h2>Режим учителя</h2>' +
              '<p class="muted small">Вы в обычном режиме. Если вы учитель и хотите создавать классы и давать задания, включите «Я учитель» в настройках.</p>' +
              '<div class="row"><a class="btn btn-secondary btn-sm" href="#/settings">⚙️ Открыть настройки</a></div>' +
            '</section>') +
        '<section class="card stack">' +
          '<h2>Вступить в класс по коду</h2>' +
          '<div class="row" style="align-items:flex-end">' +
            '<div class="field grow"><label for="cls-code">Код приглашения</label><input class="input code-input" id="cls-code" maxlength="8" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Например, A1B2C3"></div>' +
            '<button type="button" class="btn btn-secondary" id="cls-join">Вступить</button>' +
          '</div>' +
          '<p class="hint">Код или ссылку даёт учитель. Регистр букв не важен.</p>' +
        '</section>' +
        (ownerRooms.length ? '<div class="section-head"><h2>Мои классы</h2><span class="muted small">' + ownerRooms.length + ' шт.</span></div><div class="stack" style="gap:12px">' + ownerRooms.map(roomCard).join('') + '</div>' : '') +
        (joinedRooms.length ? '<div class="section-head"><h2>Классы, где я учусь</h2><span class="muted small">' + joinedRooms.length + ' шт.</span></div><div class="stack" style="gap:12px">' + joinedRooms.map(roomCard).join('') + '</div>' : '') +
        '<div class="section-head"><h2>Задания моих классов</h2><span class="muted small">' + data.studies.length + ' шт.</span></div>' +
        '<div class="stack" style="gap:12px">' + studiesHtml + '</div>';
    }

    function load() {
      return classApi.list().then(res => {
        if (destroyed) return;
        data = {
          classrooms: Array.isArray(res.classrooms) ? res.classrooms : [],
          studies: Array.isArray(res.studies) ? res.studies : []
        };
        render();
      }).catch(err => {
        if (destroyed) return;
        host.innerHTML = '<div class="card"><p class="error-text">' + app.esc(classApi.errText(err.code || 'http')) + '</p></div>';
      });
    }

    function create() {
      if (busy) return;
      const nameEl = host.querySelector('#cls-name');
      const errEl = host.querySelector('#cls-err');
      if (!nameEl) return;
      const name = String(nameEl.value || '').trim();
      if (name.length < 2) {
        if (errEl) { errEl.textContent = 'Название класса — от 2 символов.'; errEl.hidden = false; }
        nameEl.focus();
        return;
      }
      busy = true;
      const btn = host.querySelector('#cls-create');
      if (btn) { btn.disabled = true; btn.textContent = 'Создаём…'; }
      classApi.create(name).then(res => {
        busy = false;
        if (destroyed) return;
        const c = res.classroom || {};
        app.toast('Класс создан. Код приглашения: ' + (c.invite_code || ''), 3500);
        router.navigate('/class/' + encodeURIComponent(c.id));
      }).catch(err => {
        busy = false;
        if (destroyed) return;
        if (btn) { btn.disabled = false; btn.textContent = 'Создать комнату'; }
        if (errEl) { errEl.textContent = classApi.errText(err.code || 'http'); errEl.hidden = false; }
      });
    }

    function join() {
      if (busy) return;
      const codeEl = host.querySelector('#cls-code');
      if (!codeEl) return;
      const code = String(codeEl.value || '').trim().toUpperCase();
      if (!code) { app.toast('Введите код приглашения'); codeEl.focus(); return; }
      busy = true;
      classApi.join(code).then(res => {
        busy = false;
        if (destroyed) return;
        const c = res.classroom || {};
        app.toast('Вы вступили в класс «' + (c.name || '') + '»');
        router.navigate('/class/' + encodeURIComponent(c.id));
      }).catch(err => {
        busy = false;
        if (destroyed) return;
        app.toast(err.code === 'not_found' ? 'Класс с таким кодом не найден. Проверьте код.' : classApi.errText(err.code || 'http'), 3500);
      });
    }

    function openStudy(cid, aid) {
      classApi.get(cid).then(res => {
        if (destroyed) return;
        const a = (res.assignments || []).find(x => x.id === aid);
        if (!a) { app.toast('Задание не найдено'); return; }
        const r = classApi.openAssignment(a, (res.classroom || {}).name || '');
        if (!r.ok) app.toast(r.msg, 3500);
      }).catch(err => app.toast(classApi.errText(err.code || 'http')));
    }

    function onClick(e) {
      const t = e.target.closest('button');
      if (!t || t.disabled) return;
      if (t.id === 'cls-create') { create(); return; }
      if (t.id === 'cls-join') { join(); return; }
      const sid = t.getAttribute('data-open-study');
      if (sid) { openStudy(t.getAttribute('data-cid'), sid); return; }
    }
    root.addEventListener('click', onClick);
    render();
    load();
    return () => { destroyed = true; root.removeEventListener('click', onClick); };
  }
};

const screenClassJoin = {
  render(root, route) {
    const code = String(route.params.code || '').trim().toUpperCase();
    const back = '<a class="btn btn-ghost btn-sm" href="#/class" style="align-self:flex-start">← Класс</a>';
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head">' + back + '<h1>Приглашение в класс</h1></div>' +
        social.gateHtml('Войдите или зарегистрируйтесь, чтобы вступить в класс' + (code ? ' по коду ' + code : '') + '. После входа введите код в разделе «Класс».');
      return;
    }
    root.innerHTML = '<div class="page-head">' + back + '<h1>Приглашение в класс</h1></div>' +
      '<div class="stack" style="max-width:560px">' +
        '<section class="card stack">' +
          '<p class="bold" style="margin:0">Вас приглашают в класс по коду <span class="chip chip-accent">' + app.esc(code || '—') + '</span></p>' +
          '<p class="muted small">Нажмите «Вступить», чтобы видеть задания учителя и сдавать их.</p>' +
          '<p class="error-text" id="cj-err" hidden></p>' +
          '<div class="row"><button type="button" class="btn btn-primary" id="cj-join">Вступить в класс</button></div>' +
        '</section>' +
      '</div>';
    const btn = root.querySelector('#cj-join');
    const err = root.querySelector('#cj-err');
    btn.addEventListener('click', () => {
      if (!code) { err.textContent = 'В ссылке нет кода приглашения.'; err.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'Вступаем…';
      classApi.join(code).then(res => {
        const c = res.classroom || {};
        app.toast('Вы вступили в класс «' + (c.name || '') + '»');
        router.navigate('/class/' + encodeURIComponent(c.id));
      }).catch(e => {
        btn.disabled = false; btn.textContent = 'Вступить в класс';
        err.textContent = e.code === 'not_found' ? 'Класс с таким кодом не найден. Проверьте ссылку или код.' : classApi.errText(e.code || 'http');
        err.hidden = false;
      });
    });
  }
};

const screenClassroom = {
  render(root, route) {
    const cid = route.params.id;
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head"><h1>Класс</h1></div>' + social.gateHtml('Раздел «Класс» доступен после входа в аккаунт.');
      return;
    }
    root.innerHTML = '<div id="cr-root" class="stack" style="max-width:820px"><div class="card"><p class="muted small">Загружаем класс…</p></div></div>';
    const host = root.querySelector('#cr-root');
    let destroyed = false;
    let room = null;

    function copyText(text, okMsg) {
      const done = () => app.toast(okMsg);
      const fail = () => app.toast('Не удалось скопировать. Скопируйте вручную: ' + text, 4000);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fail);
      else fail();
    }

    function renameModal() {
      const c = room.classroom;
      const m = app.openModal(
        '<div class="modal-head"><h2 id="modal-title">Переименовать класс</h2></div>' +
        '<div class="modal-body">' +
          '<div class="field"><label for="cr-rn">Название класса</label><input class="input" id="cr-rn" maxlength="60" autocomplete="off" data-autofocus value="' + app.esc(c.name) + '"></div>' +
          '<p class="error-text" id="cr-rn-err" hidden></p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
          '<button type="button" class="btn btn-primary" data-ok>Сохранить</button>' +
        '</div>'
      );
      const inp = m.modal.querySelector('#cr-rn');
      const err = m.modal.querySelector('#cr-rn-err');
      m.modal.querySelector('[data-cancel]').addEventListener('click', () => m.close());
      m.modal.querySelector('[data-ok]').addEventListener('click', () => {
        const name = String(inp.value || '').trim();
        if (name.length < 2) { err.textContent = 'Название класса — от 2 символов.'; err.hidden = false; return; }
        classApi.rename(cid, name).then(() => {
          m.close();
          app.toast('Класс переименован');
          load();
        }).catch(e => { err.textContent = classApi.errText(e.code || 'http'); err.hidden = false; });
      });
    }

    function openAssignModal() {
      const initialKind = extras.tests().length ? 'test' : (app.allSets().length ? 'set' : 'test');
      let kind = initialKind;
      let sources = [];
      let prevAuto = '';
      const m = app.openModal(
        '<div class="modal-head"><h2 id="modal-title">Дать задание классу</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
        '<div class="modal-body">' +
          '<div class="field"><label>Тип задания</label><div class="segmented" role="group" aria-label="Тип задания" style="width:100%;flex-wrap:wrap">' +
            ['test', 'set', 'dictation', 'cards'].map(k => '<button type="button" data-kind="' + k + '" class="' + (k === kind ? 'is-active' : '') + '">' + classApi.kindMeta(k).icon + ' ' + classApi.kindMeta(k).label + '</button>').join('') +
          '</div></div>' +
          '<div class="field" id="ca-src-field"></div>' +
          '<div class="field"><label for="ca-title">Название задания</label><input class="input" id="ca-title" maxlength="120" autocomplete="off" placeholder="Например, Тест: Present Simple"></div>' +
          '<div class="field"><label for="ca-desc">Комментарий для учеников (необязательно)</label><textarea class="textarea" id="ca-desc" maxlength="400" placeholder="Срок, что повторить и т.п."></textarea></div>' +
          '<p class="error-text" id="ca-err" hidden></p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
          '<button type="button" class="btn btn-primary" id="ca-ok">Дать задание</button>' +
        '</div>', { wide: true }
      );
      const body = m.modal;
      const err = body.querySelector('#ca-err');
      const titleEl = body.querySelector('#ca-title');
      function fail(t) { err.textContent = t; err.hidden = false; }

      function refreshSources() {
        sources = classApi.sourceOptions(kind);
        const box = body.querySelector('#ca-src-field');
        const meta = classApi.kindMeta(kind);
        if (!sources.length) {
          box.innerHTML = '<label>' + meta.label + '</label><p class="hint">' + (kind === 'test'
            ? 'У вас пока нет тестов. Создайте тест в разделе «Тесты», затем вернитесь сюда.'
            : 'У вас пока нет наборов слов. Создайте набор в разделе «Наборы», затем вернитесь сюда.') + '</p>';
          return;
        }
        const label = kind === 'test' ? 'Какой тест дать?' : (kind === 'dictation' ? 'Из какого набора сделать диктант?' : 'Из какого набора взять слова?');
        box.innerHTML = '<label for="ca-src">' + label + '</label>' +
          '<select class="input" id="ca-src">' + sources.map((s, i) => '<option value="' + i + '">' + app.esc(s.label) + '</option>').join('') + '</select>' +
          '<p class="hint">' + (kind === 'set' ? 'Ученик пройдёт выбор перевода по словам набора.'
            : (kind === 'dictation' ? 'Ученик напишет слова на слух.'
              : (kind === 'cards' ? 'Ученик повторит карточки: «знаю / не знаю».' : 'Ученик пройдёт тест как обычно, результат придёт вам.'))) + '</p>';
      }

      function updateTitle() {
        const sel = body.querySelector('#ca-src');
        if (!sel) return;
        const s = sources[Number(sel.value)];
        if (!s) return;
        const cur = titleEl.value.trim();
        if (!cur || cur === prevAuto) { titleEl.value = s.title; prevAuto = s.title; }
      }

      body.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
        kind = b.getAttribute('data-kind');
        body.querySelectorAll('[data-kind]').forEach(x => x.classList.toggle('is-active', x === b));
        err.hidden = true;
        refreshSources();
        updateTitle();
      }));
      body.addEventListener('change', e => { if (e.target && e.target.id === 'ca-src') updateTitle(); });
      body.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
      body.querySelector('#ca-ok').addEventListener('click', () => {
        const sel = body.querySelector('#ca-src');
        const src = sel ? sources[Number(sel.value)] : null;
        if (!src) { fail('Нет материала для задания. Сначала создайте ' + (kind === 'test' ? 'тест' : 'набор') + '.'); return; }
        const title = titleEl.value.trim() || src.title;
        if (!title) { fail('Укажите название задания.'); return; }
        const desc = body.querySelector('#ca-desc').value.trim();
        const okBtn = body.querySelector('#ca-ok');
        okBtn.disabled = true; okBtn.textContent = 'Отправляем…';
        classApi.addAssignment(cid, { kind, title, description: desc, data: classApi.buildData(kind, src) }).then(() => {
          m.close();
          app.toast('Задание отправлено классу', 3000);
          load();
        }).catch(e => {
          okBtn.disabled = false; okBtn.textContent = 'Дать задание';
          fail(classApi.errText(e.code || 'http'));
        });
      });

      refreshSources();
      updateTitle();
    }

    function render() {
      if (destroyed || !room) return;
      const c = room.classroom || {};
      const isOwner = c.role === 'owner';
      const members = Array.isArray(room.members) ? room.members : [];
      const list = Array.isArray(room.assignments) ? room.assignments : [];
      const ownerName = (c.owner && (c.owner.display_name || c.owner.login)) || '—';
      let html = '<div class="page-head"><a class="btn btn-ghost btn-sm" href="#/class" style="align-self:flex-start">← Класс</a>' +
        '<h1 class="wrap-anywhere">🏫 ' + app.esc(c.name) + '</h1>' +
        '<p class="page-sub">' + (isOwner ? 'Вы учитель этого класса' : 'Учитель: ' + app.esc(ownerName)) + '</p></div>';

      if (isOwner) {
        const link = classApi.joinLink(c.invite_code);
        html += '<section class="card stack">' +
          '<h2>Код и ссылка для учеников</h2>' +
          '<div class="row" style="align-items:center;gap:10px">' +
            '<span class="chip chip-accent" style="font-size:var(--fs-lg);font-weight:700;letter-spacing:.08em">' + app.esc(c.invite_code) + '</span>' +
            '<span class="muted small">Ученик вводит код в разделе «Класс» или открывает ссылку.</span>' +
          '</div>' +
          '<div class="field"><label for="cr-link">Ссылка для входа</label><input class="input" id="cr-link" readonly value="' + app.esc(link) + '"></div>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-primary btn-sm" data-act="copy-code">Скопировать код</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-act="copy-link">Скопировать ссылку</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-act="rename">✏️ Переименовать</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-act="delete">🗑 Удалить класс</button>' +
          '</div>' +
        '</section>';
        html += '<section class="card stack"><h2>Ученики <span class="muted small">' + members.length + '</span></h2>' +
          (members.length
            ? '<div class="member-list">' + members.map(m => {
                const name = m.display_name || m.login;
                return '<div class="user-row">' +
                  '<span class="avatar" aria-hidden="true">' + app.esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
                  '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(name) + '</span>' +
                    '<span class="muted small" style="display:block">@' + app.esc(m.login) + ' · заходил(а): ' + (m.last_seen_at ? app.fmtDateTime(Date.parse(m.last_seen_at)) : '—') + '</span></span>' +
                  '<button type="button" class="btn btn-ghost btn-sm" data-act="remove-member" data-uid="' + app.esc(m.id) + '" data-name="' + app.esc(name) + '">Убрать</button>' +
                '</div>';
              }).join('') + '</div>'
            : '<p class="muted small" style="margin:0">Пока никого. Отправьте ученикам код <b>' + app.esc(c.invite_code) + '</b> или ссылку.</p>') +
        '</section>';
      }

      html += '<section class="card stack"><div class="row-between"><h2 style="margin:0">Задания <span class="muted small">' + list.length + '</span></h2>' +
        (isOwner ? '<button type="button" class="btn btn-primary btn-sm" data-act="add">＋ Дать задание</button>' : '') + '</div>';
      if (!list.length) {
        html += '<p class="muted small" style="margin:0">' + (isOwner ? 'Заданий пока нет. Нажмите «Дать задание» и выберите тест, набор слов, диктант или карточки.' : 'Учитель ещё не дал заданий.') + '</p>';
      }
      list.forEach(a => {
        const meta = classApi.kindMeta(a.kind);
        const created = app.fmtDateTime(Date.parse(a.created_at));
        if (isOwner) {
          const s = a.summary || {};
          html += '<article class="card stack" style="box-shadow:none">' +
            '<div class="row" style="gap:8px;align-items:flex-start"><span style="font-size:1.4em" aria-hidden="true">' + meta.icon + '</span><div class="grow">' +
              '<div class="bold wrap-anywhere">' + app.esc(a.title) + '</div>' +
              '<div class="muted small">' + meta.label + ' · ' + created + '</div>' +
              (a.description ? '<div class="small wrap-anywhere" style="margin-top:4px">' + app.esc(a.description) + '</div>' : '') +
              '<div class="small" style="margin-top:6px">Прошли: <b>' + (s.passed || 0) + ' из ' + (s.members || members.length) + '</b>' + (s.avg_pct != null ? ' · средний балл: <b>' + s.avg_pct + '%</b>' : '') + '</div>' +
            '</div></div>' +
            '<div class="row">' +
              '<a class="btn btn-primary btn-sm" href="#/class/' + encodeURIComponent(cid) + '/a/' + encodeURIComponent(a.id) + '">📊 Результаты</a>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-act="del-asg" data-aid="' + app.esc(a.id) + '" data-title="' + app.esc(a.title) + '">🗑 Удалить</button>' +
            '</div>' +
          '</article>';
        } else {
          const r = a.result;
          html += '<article class="card stack" style="box-shadow:none">' +
            '<div class="row" style="gap:8px;align-items:flex-start"><span style="font-size:1.4em" aria-hidden="true">' + meta.icon + '</span><div class="grow">' +
              '<div class="bold wrap-anywhere">' + app.esc(a.title) + '</div>' +
              '<div class="muted small">' + meta.label + ' · ' + created + '</div>' +
              (a.description ? '<div class="small wrap-anywhere" style="margin-top:4px">' + app.esc(a.description) + '</div>' : '') +
              '<div class="small" style="margin-top:6px">' + (r
                ? 'Ваш результат: <b>' + r.score + ' из ' + r.total + '</b> (' + r.best_pct + '%) · ' + app.fmtDateTime(Date.parse(r.last_at)) + (r.attempts > 1 ? ' · попыток: ' + r.attempts : '')
                : '<span class="muted">Ещё не выполнено</span>') + '</div>' +
            '</div></div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-primary btn-sm" data-act="open-asg" data-aid="' + app.esc(a.id) + '">' + (r ? '▶ Пройти ещё раз' : '▶ Выполнить') + '</button>' +
              (r ? '<a class="btn btn-secondary btn-sm" href="#/class/' + encodeURIComponent(cid) + '/a/' + encodeURIComponent(a.id) + '">Мои ошибки</a>' : '') +
            '</div>' +
          '</article>';
        }
      });
      html += '</section>';
      host.innerHTML = html;
    }

    function load() {
      return classApi.get(cid).then(res => {
        if (destroyed) return;
        room = res;
        render();
      }).catch(err => {
        if (destroyed) return;
        host.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">' + (err.code === 'not_found' ? 'Класс не найден' : app.esc(classApi.errText(err.code || 'http'))) + '</div><a class="btn btn-primary" href="#/class">К разделу «Класс»</a></div>';
      });
    }

    function onClick(e) {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || !room) return;
      const act = b.getAttribute('data-act');
      const c = room.classroom || {};
      if (act === 'copy-code') { copyText(c.invite_code || '', 'Код скопирован: ' + c.invite_code); return; }
      if (act === 'copy-link') { copyText(classApi.joinLink(c.invite_code || ''), 'Ссылка скопирована'); return; }
      if (act === 'rename') { renameModal(); return; }
      if (act === 'delete') {
        app.confirm({ title: 'Удалить класс?', text: 'Комната «' + c.name + '», её задания и результаты учеников будут удалены. Это действие нельзя отменить.', okText: 'Удалить', danger: true }).then(ok => {
          if (!ok) return;
          classApi.remove(cid).then(() => { app.toast('Класс удалён'); router.navigate('/class'); }).catch(err => app.toast(classApi.errText(err.code || 'http')));
        });
        return;
      }
      if (act === 'remove-member') {
        const uid = b.getAttribute('data-uid');
        const name = b.getAttribute('data-name') || 'ученика';
        app.confirm({ title: 'Убрать ученика из класса?', text: name + ' больше не будет видеть задания класса. Результаты, которые он уже сдал, останутся у вас.', okText: 'Убрать', danger: true }).then(ok => {
          if (!ok) return;
          classApi.removeMember(cid, uid).then(() => { app.toast('Ученик убран из класса'); load(); }).catch(err => app.toast(classApi.errText(err.code || 'http')));
        });
        return;
      }
      if (act === 'add') { openAssignModal(); return; }
      if (act === 'del-asg') {
        const aid = b.getAttribute('data-aid');
        const title = b.getAttribute('data-title') || 'задание';
        app.confirm({ title: 'Удалить задание?', text: '«' + title + '» и результаты учеников по нему будут удалены.', okText: 'Удалить', danger: true }).then(ok => {
          if (!ok) return;
          classApi.deleteAssignment(aid).then(() => { app.toast('Задание удалено'); load(); }).catch(err => app.toast(classApi.errText(err.code || 'http')));
        });
        return;
      }
      if (act === 'open-asg') {
        const aid = b.getAttribute('data-aid');
        const a = (room.assignments || []).find(x => x.id === aid);
        if (!a) { app.toast('Задание не найдено'); return; }
        const r = classApi.openAssignment(a, c.name || '');
        if (!r.ok) app.toast(r.msg, 3500);
      }
    }

    root.addEventListener('click', onClick);
    load();
    return () => { destroyed = true; root.removeEventListener('click', onClick); };
  }
};
