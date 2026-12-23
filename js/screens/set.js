// Экран набора: прогресс, плитки режимов, список слов, группы, редактирование.
const screenSet = {
  render(root, route) {
    const setId = route.params.id;
    const set = app.getSet(setId);
    if (!set) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Набор не найден</div>' +
        '<p>Возможно, он был удалён.</p><a class="btn btn-primary" href="#/">На главную</a></div>';
      return;
    }

    let editing = false;
    let draft = null;
    const openGroups = new Set();
    if (set.isBuiltin && set.groups && set.groups.length) openGroups.add(set.groups[0].id);

    const MODES = [
      { id: 'flashcards', icon: '🃏', primary: true },
      { id: 'choice', icon: '✅' },
      { id: 'dictation', icon: '⌨️' },
      { id: 'listen', icon: '🎧' },
      { id: 'pairs', icon: '🧩' },
      { id: 'mistakes', icon: '🔁' },
      { id: 'timed', icon: '⏱️' }
    ];

    function startEdit() {
      draft = {
        title: set.title,
        description: set.description || '',
        words: set.words.map(w => ({ id: w.id, term: w.term, translation: w.translation, transcription: w.transcription || '', example: w.example || '', createdAt: w.createdAt }))
      };
      editing = true;
      render();
    }

    function wordRow(w) {
      const st = app.wordStatus(set.id, w.term);
      return '<div class="word-row">' +
        '<div class="word-main">' +
          '<div class="word-head"><span class="word-term">' + app.esc(w.term) + '</span>' +
            (w.transcription ? '<span class="word-tr">' + app.esc(w.transcription) + '</span>' : '') +
          '</div>' +
          '<div class="word-trans">' + app.esc(w.translation) + '</div>' +
          (w.example ? '<div class="word-ex">' + app.esc(w.example) + '</div>' : '') +
        '</div>' +
        '<div class="word-side">' +
          '<button type="button" class="speak-btn speak-btn-sm" data-speak-term="' + app.esc(w.term) + '" aria-label="Произнести слово ' + app.esc(w.term) + '">🔊</button>' +
          '<span class="chip chip-' + st + '">' + app.esc(app.statusLabel(st)) + '</span>' +
        '</div>' +
      '</div>';
    }

    function renderView() {
      const info = app.setInfo(set.id);
      const pct = info.total ? Math.round(info.learned / info.total * 100) : 0;
      const size = Number(state.settings.sessionSize) || 0;
      const weakCount = srs.weakTerms(set.words, state.progress, set.id).length;

      let html =
        '<div class="page-head">' +
          '<a class="btn btn-ghost btn-sm" href="#/" style="align-self:flex-start">← Все наборы</a>' +
          '<div class="row" style="gap:8px">' +
            '<h1 class="wrap-anywhere">' + app.esc(set.title) + '</h1>' +
            (set.isBuiltin ? '<span class="chip chip-accent">Встроенный</span>' : '') +
          '</div>' +
          (set.description ? '<p class="page-sub wrap-anywhere">' + app.esc(set.description) + '</p>' : '') +
          '<div class="row-between" style="margin-top:6px">' +
            '<span class="muted">' + info.learned + ' из ' + info.total + ' выучено</span>' +
            '<span class="muted small">' + app.wordsLabel(info.total) + '</span>' +
          '</div>' +
          '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Выучено слов"><div class="progress-bar success" style="width:' + pct + '%"></div></div>' +
        '</div>';

      if (!info.total) {
        html +=
          '<div class="empty" style="margin-bottom:16px">' +
            '<div class="empty-emoji" aria-hidden="true">📭</div>' +
            '<div class="empty-title">' + app.esc(i18n.t('msg.emptySet')) + '</div>' +
            '<div class="row" style="justify-content:center">' +
              '<button type="button" class="btn btn-primary" data-act="add-words">Добавить слова</button>' +
              '<button type="button" class="btn btn-secondary" data-act="edit">Редактировать</button>' +
            '</div>' +
          '</div>';
      } else {
        // Размер сессии
        html +=
          '<div class="row-between card" style="margin-bottom:12px;padding:10px 14px">' +
            '<span class="small bold">Слов в сессии</span>' +
            '<div class="segmented" role="group" aria-label="Размер сессии">' +
              '<button type="button" data-size="10" class="' + (size === 10 ? 'is-active' : '') + '">10</button>' +
              '<button type="button" data-size="20" class="' + (size === 20 ? 'is-active' : '') + '">20</button>' +
              '<button type="button" data-size="0" class="' + (size === 0 ? 'is-active' : '') + '">Все</button>' +
            '</div>' +
          '</div>';

        // Плитки режимов
        html += '<div class="mode-grid" style="margin-bottom:16px">' + MODES.map(m => {
          let desc = i18n.t('mode.' + m.id + '.desc');
          if (m.id === 'mistakes') desc = weakCount ? ('Слов с ошибками: ' + weakCount) : i18n.t('mode.mistakes.desc');
          return '<button type="button" class="mode-tile' + (m.primary ? ' mode-primary' : '') + '" data-mode="' + m.id + '">' +
            '<span class="mode-icon" aria-hidden="true">' + m.icon + '</span>' +
            '<span class="mode-name">' + app.esc(i18n.t('mode.' + m.id)) + '</span>' +
            '<span class="mode-desc">' + app.esc(desc) + '</span>' +
          '</button>';
        }).join('') + '</div>';
      }

      // Действия
      if (set.isBuiltin) {
        html +=
          '<div class="row" style="margin-bottom:16px">' +
            '<button type="button" class="btn btn-secondary" data-act="copy-builtin">📋 Скопировать себе</button>' +
            '<span class="hint">Встроенный набор нельзя изменить или удалить. Копия станет вашим набором.</span>' +
          '</div>';
      } else {
        html +=
          '<div class="row" style="margin-bottom:16px">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-act="edit">✏️ Редактировать</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-act="add-words">➕ Добавить слова</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-act="import">📋 Импорт списка</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-act="delete" style="color:var(--danger)">🗑️ Удалить набор</button>' +
          '</div>';
      }

      // Слова
      if (info.total) {
        html += '<div class="section-head" style="margin-top:8px"><h2>' + (set.isBuiltin ? 'Группы и слова' : 'Слова') + '</h2></div>';
        if (set.isBuiltin && set.groups) {
          html += set.groups.map(g => {
            const gInfo = app.setInfo(set.id, g.words);
            const open = openGroups.has(g.id) ? ' open' : '';
            return '<details class="group" data-group="' + app.esc(g.id) + '"' + open + '>' +
              '<summary>' +
                '<span class="group-title">' + app.esc(g.title) +
                  '<span class="chip">' + g.words.length + '</span>' +
                  '<span class="chip chip-learned">' + gInfo.learned + ' / ' + gInfo.total + '</span>' +
                '</span>' +
              '</summary>' +
              '<div class="group-body">' +
                '<button type="button" class="btn btn-primary btn-sm" data-train-group="' + app.esc(g.id) + '">Тренировать группу</button>' +
                '<div class="word-list">' + g.words.map(wordRow).join('') + '</div>' +
              '</div>' +
            '</details>';
          }).join('');
        } else {
          html += '<div class="word-list">' + set.words.map(wordRow).join('') + '</div>';
        }
      }
      root.innerHTML = html;
    }

    function draftRow(w, i) {
      return '<div class="card stack edit-word" data-wid="' + i + '" style="gap:8px;padding:12px">' +
        '<div class="row-between">' +
          '<span class="bold small">Слово ' + (i + 1) + '</span>' +
          '<button type="button" class="icon-btn" data-del-word="' + i + '" aria-label="Удалить слово ' + (i + 1) + '">✕</button>' +
        '</div>' +
        '<div class="edit-word-grid">' +
          '<input class="input" data-f="term" aria-label="Английское слово" placeholder="Слово (английский)" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + app.esc(w.term) + '">' +
          '<input class="input" data-f="translation" aria-label="Перевод" placeholder="Перевод" maxlength="120" autocomplete="off" value="' + app.esc(w.translation) + '">' +
          '<input class="input" data-f="transcription" aria-label="Транскрипция" placeholder="Транскрипция" maxlength="60" autocomplete="off" value="' + app.esc(w.transcription) + '">' +
          '<input class="input" data-f="example" aria-label="Пример" placeholder="Пример (необязательно)" maxlength="200" autocomplete="off" value="' + app.esc(w.example) + '">' +
        '</div>' +
      '</div>';
    }

    function renderEdit() {
      root.innerHTML =
        '<div class="page-head">' +
          '<a class="btn btn-ghost btn-sm" href="#/" style="align-self:flex-start">← Все наборы</a>' +
          '<h1>Редактирование набора</h1>' +
        '</div>' +
        '<div class="stack">' +
          '<div class="field"><label for="ed-title">Название (до 60 символов)</label>' +
          '<input class="input" id="ed-title" maxlength="60" autocomplete="off" value="' + app.esc(draft.title) + '"></div>' +
          '<div class="field"><label for="ed-desc">Описание (до 200 символов)</label>' +
          '<textarea class="textarea" id="ed-desc" maxlength="200" style="min-height:72px">' + app.esc(draft.description) + '</textarea></div>' +
          '<div class="row-between" style="margin-top:6px">' +
            '<h2>Слова (' + draft.words.length + ')</h2>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-add-word>+ Добавить слово</button>' +
          '</div>' +
          '<p class="error-text" id="ed-error" hidden></p>' +
          '<p class="hint" id="ed-dup" hidden></p>' +
          '<p class="hint">В поле «Слово» можно писать не только слово, но и фразу или предложение — они работают в карточках и диктанте.</p>' +
          '<div class="stack" id="ed-words">' +
            (draft.words.length ? draft.words.map(draftRow).join('') : '<p class="hint">Слов пока нет. Нажмите «Добавить слово» или сохраните набор и импортируйте список.</p>') +
          '</div>' +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn btn-primary btn-big" data-save>Сохранить</button>' +
            '<button type="button" class="btn btn-secondary btn-big" data-cancel-edit>Отмена</button>' +
          '</div>' +
        '</div>';
      updateDupHint();
    }

    function updateDupHint() {
      const el = root.querySelector('#ed-dup');
      if (!el || !draft) return;
      const counts = {};
      draft.words.forEach(w => {
        const k = w.term.trim().toLowerCase();
        if (!k) return;
        counts[k] = (counts[k] || 0) + 1;
      });
      const dups = Object.keys(counts).filter(k => counts[k] > 1);
      if (dups.length) {
        el.hidden = false;
        el.textContent = 'Повторяющиеся слова: ' + dups.join(', ') + '. Сохранить можно, но лучше оставить одно.';
      } else {
        el.hidden = true;
        el.textContent = '';
      }
    }

    function saveEdit() {
      const titleEl = root.querySelector('#ed-title');
      const descEl = root.querySelector('#ed-desc');
      const errEl = root.querySelector('#ed-error');
      const title = (titleEl.value || '').trim().slice(0, 60);
      if (!title) {
        errEl.textContent = 'Укажите название набора';
        errEl.hidden = false;
        titleEl.focus();
        return;
      }
      const now = Date.now();
      const words = [];
      for (let i = 0; i < draft.words.length; i++) {
        const d = draft.words[i];
        const term = (d.term || '').trim();
        const translation = (d.translation || '').trim();
        if (!term && !translation) continue; // полностью пустую строку пропускаем
        if (!term || !translation) {
          errEl.textContent = 'Слово ' + (i + 1) + ': заполните и английское слово, и перевод';
          errEl.hidden = false;
          const row = root.querySelector('[data-wid="' + i + '"]');
          const inp = row ? row.querySelector('[data-f="' + (term ? 'translation' : 'term') + '"]') : null;
          if (inp) inp.focus();
          return;
        }
        const w = model.createWord({
          id: d.id, term, translation,
          transcription: d.transcription, example: d.example,
          createdAt: d.createdAt || now
        });
        if (!w) {
          errEl.textContent = 'Слово ' + (i + 1) + ': ' + model.validateWord({ term, translation, transcription: d.transcription, example: d.example });
          errEl.hidden = false;
          return;
        }
        words.push(w);
      }
      const counts = {};
      words.forEach(w => { const k = w.term.toLowerCase(); counts[k] = (counts[k] || 0) + 1; });
      const dups = Object.keys(counts).filter(k => counts[k] > 1);
      set.title = title;
      set.description = (descEl.value || '').trim().slice(0, 200);
      set.words = words;
      set.updatedAt = now;
      storage.saveSets(state.sets);
      editing = false;
      draft = null;
      app.toast(dups.length ? ('Сохранено. Повторяются: ' + dups.join(', ')) : 'Набор сохранён', dups.length ? 3500 : 2500);
      render();
    }

    function render() {
      if (editing) renderEdit(); else renderView();
    }

    function onClick(e) {
      if (editing) {
        if (e.target.closest('[data-add-word]')) {
          draft.words.push({ id: '', term: '', translation: '', transcription: '', example: '', createdAt: 0 });
          renderEdit();
          const rows = root.querySelectorAll('.edit-word');
          const last = rows[rows.length - 1];
          if (last) { const inp = last.querySelector('[data-f="term"]'); if (inp) inp.focus(); }
          return;
        }
        const del = e.target.closest('[data-del-word]');
        if (del) {
          const i = Number(del.getAttribute('data-del-word'));
          draft.words.splice(i, 1);
          renderEdit();
          return;
        }
        if (e.target.closest('[data-save]')) { saveEdit(); return; }
        if (e.target.closest('[data-cancel-edit]') || e.target.closest('a[href="#/"]')) {
          if (e.target.closest('[data-cancel-edit]')) {
            editing = false; draft = null; render();
          }
          return;
        }
        return;
      }
      const sp = e.target.closest('[data-speak-term]');
      if (sp) { app.speak(sp.getAttribute('data-speak-term')); return; }
      const sizeBtn = e.target.closest('[data-size]');
      if (sizeBtn) {
        app.setSetting('sessionSize', Number(sizeBtn.getAttribute('data-size')));
        render();
        return;
      }
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        app.startSession(set.id, modeBtn.getAttribute('data-mode'));
        return;
      }
      const tg = e.target.closest('[data-train-group]');
      if (tg) {
        app.startSession(set.id, 'flashcards', { groupId: tg.getAttribute('data-train-group') });
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.getAttribute('data-act');
        if (a === 'edit') startEdit();
        else if (a === 'add-words' || a === 'import') app.openImportModal({ setId: set.id });
        else if (a === 'copy-builtin') {
          const copy = model.cloneSet(set, { title: (set.title + ' — моя копия').slice(0, 60) });
          state.sets.push(copy);
          storage.saveSets(state.sets);
          app.toast('Копия создана: ' + app.wordsLabel(copy.words.length));
          router.navigate('/set/' + encodeURIComponent(copy.id));
        } else if (a === 'delete') {
          app.confirm({ title: 'Удалить набор?', text: i18n.t('msg.deleteSet'), okText: 'Удалить', danger: true }).then(ok => {
            if (!ok) return;
            app.deleteSet(set.id);
            app.toast('Набор удалён');
            router.navigate('/');
          });
        }
      }
    }

    function onInput(e) {
      if (!editing || !draft) return;
      const t = e.target;
      if (t.id === 'ed-title') { draft.title = t.value; return; }
      if (t.id === 'ed-desc') { draft.description = t.value; return; }
      const row = t.closest('[data-wid]');
      const f = t.getAttribute('data-f');
      if (row && f) {
        const i = Number(row.getAttribute('data-wid'));
        if (draft.words[i]) {
          draft.words[i][f] = t.value;
          if (f === 'term') updateDupHint();
        }
      }
    }

    function onToggle(e) {
      const d = e.target;
      if (!d || !d.matches || !d.matches('details.group')) return;
      const gid = d.getAttribute('data-group');
      if (d.open) openGroups.add(gid); else openGroups.delete(gid);
    }

    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('toggle', onToggle, true);

    if (route.query && route.query.edit === '1' && !set.isBuiltin) editing = true;
    if (editing) startEdit(); else render();

    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('toggle', onToggle, true);
      speech.cancel();
    };
  }
};
