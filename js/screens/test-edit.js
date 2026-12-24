// Конструктор теста: название, блоки 10 типов, слова из наборов, число вопросов, перемешивание.
const screenTestEdit = {
  render(root, route) {
    // Без id (например, #/test-edit) открываем пустой конструктор нового теста.
    // «Тест не найден» показываем только для реально несуществующего id.
    let id = route.params.id || '';
    if (id === 'undefined' || id === 'null') id = '';
    let test, isNew = false;
    if (id) {
      const ex = extras.getTest(id);
      if (!ex) {
        root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Тест не найден</div><a class="btn btn-primary" href="#/tests">К тестам</a></div>';
        return;
      }
      test = JSON.parse(JSON.stringify(ex));
    } else {
      test = extras.newTest();
      isNew = true;
    }

    function srcValue(block) {
      return block.sourceSetId || '';
    }
    function parseSrc(v) {
      const parts = String(v || '').split('::');
      return { setId: parts[0] || '', groupId: parts[1] || '' };
    }
    function sourceWords(v) {
      const { setId, groupId } = parseSrc(v);
      const set = app.getSet(setId);
      if (!set) return [];
      return app.resolveSetWords(set, groupId || undefined).map(w => extras.cleanTestWord(w)).filter(Boolean);
    }
    function defaultSource() {
      const cur = app.langSet();
      const bid = cur ? cur.id + '::' : '';
      return bid || (state.sets[0] ? state.sets[0].id + '::' : '');
    }
    function sourceOptionsHtml(selected) {
      let html = '<option value="">— выберите набор —</option>';
      const list = app.langSets().concat(state.sets);
      const selSet = selected ? app.getSet(parseSrc(selected).setId) : null;
      if (selSet && list.indexOf(selSet) === -1) list.unshift(selSet);
      list.forEach(s => {
        const allVal = s.id + '::';
        html += '<option value="' + app.esc(allVal) + '"' + (selected === allVal ? ' selected' : '') + '>' + app.esc(s.title) + ' — все слова (' + s.words.length + ')</option>';
        (s.groups || []).forEach(g => {
          const v = s.id + '::' + g.id;
          html += '<option value="' + app.esc(v) + '"' + (selected === v ? ' selected' : '') + '>' + app.esc('   — ' + g.title) + ' (' + g.words.length + ')</option>';
        });
      });
      if (selected && !app.getSet(parseSrc(selected).setId)) {
        html = '<option value="' + app.esc(selected) + '" selected>Набор не найден</option>' + html;
      }
      return html;
    }
    function sourceLabel(block) {
      const { setId, groupId } = parseSrc(srcValue(block));
      const set = app.getSet(setId);
      if (!set) return 'набор не выбран';
      if (groupId && set.groups) {
        const g = set.groups.find(x => x.id === groupId);
        if (g) return set.title + ' · ' + g.title;
      }
      return set.title;
    }

    function blockHtml(b, i) {
      const n = b.words.length;
      const est = testTypes.estimate(b);
      const def = testTypes.defs[b.type] || { desc: '' };
      return '<article class="card stack block-card" data-block="' + app.esc(b.id) + '">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div class="grow">' +
            '<div class="row" style="gap:8px"><span class="test-ico" aria-hidden="true">' + testTypes.icon(b.type) + '</span>' +
              '<h2 class="wrap-anywhere" style="margin:0;font-size:var(--fs-md)">' + (i + 1) + '. ' + app.esc(testTypes.title(b.type)) + '</h2></div>' +
            '<p class="muted small" style="margin-top:4px">' + app.esc(def.desc || '') + '</p>' +
          '</div>' +
          '<div class="row" style="gap:4px;flex-wrap:nowrap">' +
            '<button type="button" class="icon-btn" data-blk-up="' + app.esc(b.id) + '" aria-label="Поднять блок" title="Выше"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="icon-btn" data-blk-down="' + app.esc(b.id) + '" aria-label="Опустить блок" title="Ниже"' + (i === test.blocks.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="icon-btn" data-blk-del="' + app.esc(b.id) + '" aria-label="Удалить блок" title="Удалить">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="block-fields">' +
          '<div class="field"><label for="bs-' + app.esc(b.id) + '">Слова из набора</label>' +
            '<select class="select" id="bs-' + app.esc(b.id) + '" data-blk-source="' + app.esc(b.id) + '">' + sourceOptionsHtml(srcValue(b)) + '</select></div>' +
          '<div class="field"><label for="bc-' + app.esc(b.id) + '">Число вопросов</label>' +
            '<input class="input" id="bc-' + app.esc(b.id) + '" type="number" inputmode="numeric" min="1" max="100" value="' + app.esc(b.count) + '" data-blk-count="' + app.esc(b.id) + '"></div>' +
          (b.type === 'timed'
            ? '<div class="field"><label for="bt-' + app.esc(b.id) + '">Время, секунд</label>' +
              '<input class="input" id="bt-' + app.esc(b.id) + '" type="number" inputmode="numeric" min="0" max="900" value="' + app.esc(b.timeLimit || 0) + '" data-blk-time="' + app.esc(b.id) + '"></div>'
            : '') +
        '</div>' +
        '<div class="row-between" style="align-items:center">' +
          '<span class="small muted">Слов: <b class="block-words-n">' + n + '</b> · вопросов получится: <b class="block-est">' + est + '</b>' + (n ? '' : ' · <span class="error-text">добавьте слова</span>') + '</span>' +
          '<label class="switch-label small" style="display:inline-flex;align-items:center;gap:8px;min-height:44px">' +
            '<input type="checkbox" data-blk-shuffle="' + app.esc(b.id) + '"' + (b.shuffle ? ' checked' : '') + '> Перемешать</label>' +
        '</div>' +
        '<div class="row">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-blk-pick="' + app.esc(b.id) + '">Выбрать слова</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-blk-all="' + app.esc(b.id) + '">Взять все из набора</button>' +
        '</div>' +
        (n ? '<p class="hint wrap-anywhere">' + app.esc(b.words.slice(0, 8).map(w => w.term).join(', ') + (n > 8 ? ' …' : '')) + '</p>' : '') +
      '</article>';
    }

    function addMenuHtml() {
      return '<section class="card stack">' +
        '<h2>Добавить блок</h2>' +
        '<p class="muted small">Выберите тип задания. Слова можно сразу поменять в блоке.</p>' +
        '<div class="add-block-grid">' +
          testTypes.orderList.map(type =>
            '<button type="button" class="add-block-btn" data-add-type="' + app.esc(type) + '">' +
              '<span class="test-ico" aria-hidden="true">' + testTypes.icon(type) + '</span>' +
              '<span class="wrap-anywhere">' + app.esc(testTypes.title(type)) + '</span>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</section>';
    }

    function render() {
      root.innerHTML =
        '<div class="stack" style="max-width:820px;margin:0 auto">' +
          '<div class="row-between">' +
            '<a class="btn btn-ghost btn-sm" href="#/tests">← К тестам</a>' +
            '<span class="muted small">' + (isNew ? 'Новый тест' : 'Редактирование') + '</span>' +
          '</div>' +
          '<section class="card stack">' +
            '<div class="field"><label for="te-title">Название теста</label>' +
              '<input class="input" id="te-title" maxlength="80" autocomplete="off" placeholder="Например, Диктант за декабрь" value="' + app.esc(test.title) + '"></div>' +
            '<div class="field"><label for="te-desc">Описание (необязательно)</label>' +
              '<input class="input" id="te-desc" maxlength="200" autocomplete="off" placeholder="Для кого и зачем этот тест" value="' + app.esc(test.description || '') + '"></div>' +
            '<p class="error-text" id="te-error" hidden></p>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-primary" id="te-save">💾 Сохранить</button>' +
              '<button type="button" class="btn btn-secondary" id="te-save-run">Сохранить и пройти</button>' +
            '</div>' +
          '</section>' +
          '<div class="section-head" style="margin:4px 0 0"><h2>Блоки теста</h2><span class="muted small">' + test.blocks.length + ' шт. · вопросов: ' + testQuestionCount(test) + '</span></div>' +
          (test.blocks.length
            ? '<div class="stack" style="gap:12px">' + test.blocks.map(blockHtml).join('') + '</div>'
            : '<div class="card"><p class="muted small">Блоков пока нет. Добавьте первый блок из списка ниже.</p></div>') +
          addMenuHtml() +
        '</div>';

      const titleEl = root.querySelector('#te-title');
      if (titleEl) titleEl.addEventListener('input', () => { test.title = titleEl.value; });
      const descEl = root.querySelector('#te-desc');
      if (descEl) descEl.addEventListener('input', () => { test.description = descEl.value; });
    }

    function findBlock(id) { return test.blocks.find(b => b.id === id) || null; }
    function blockIdx(id) { return test.blocks.findIndex(b => b.id === id); }

    function openPicker(block) {
      let words = sourceWords(srcValue(block));
      if (!words.length) words = app.allWordsPool().map(w => extras.cleanTestWord(w)).filter(Boolean);
      if (!words.length) { app.toast('Нет слов для выбора'); return; }
      const selected = new Set(block.words.map(w => w.term.toLowerCase()));
      // Убираем дубли слов по term
      const seen = new Set();
      words = words.filter(w => { const k = w.term.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      let preChecked = selected.size ? selected : null;
      const m = app.openModal(
        '<div class="modal-head"><h2 id="modal-title">Выбор слов</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
        '<div class="modal-body">' +
          '<div class="row"><button type="button" class="btn btn-secondary btn-sm" id="wp-all">Выбрать все</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="wp-none">Снять все</button>' +
          '<span class="hint" id="wp-count"></span></div>' +
          '<div class="pick-list" id="wp-list">' +
            words.map((w, i) =>
              '<label class="pick-row"><input type="checkbox" data-wp="' + i + '"' + (preChecked ? (preChecked.has(w.term.toLowerCase()) ? ' checked' : '') : '') + '>' +
              '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(w.term) + '</span> <span class="muted small wrap-anywhere">— ' + app.esc(w.translation) + '</span></span></label>'
            ).join('') +
          '</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
          '<button type="button" class="btn btn-primary" id="wp-ok">Применить</button>' +
        '</div>', { wide: true, onEsc: () => m.close() }
      );
      const listEl = m.modal.querySelector('#wp-list');
      const countEl = m.modal.querySelector('#wp-count');
      const boxes = () => Array.prototype.slice.call(listEl.querySelectorAll('[data-wp]'));
      function updateCount() {
        const n = boxes().filter(b => b.checked).length;
        countEl.textContent = 'Выбрано: ' + n + ' из ' + words.length;
        m.modal.querySelector('#wp-ok').disabled = n === 0;
      }
      listEl.addEventListener('change', updateCount);
      m.modal.querySelector('#wp-all').addEventListener('click', () => { boxes().forEach(b => { b.checked = true; }); updateCount(); });
      m.modal.querySelector('#wp-none').addEventListener('click', () => { boxes().forEach(b => { b.checked = false; }); updateCount(); });
      m.modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
      m.modal.querySelector('#wp-ok').addEventListener('click', () => {
        const picked = boxes().filter(b => b.checked).map(b => words[Number(b.getAttribute('data-wp'))]);
        block.words = picked.map(w => extras.cleanTestWord(w)).filter(Boolean);
        m.close();
        render();
      });
      updateCount();
    }

    function save(andRun) {
      const err = root.querySelector('#te-error');
      const titleEl = root.querySelector('#te-title');
      if (titleEl) test.title = titleEl.value;
      test.title = String(test.title || '').trim();
      if (!test.title) {
        if (err) { err.textContent = 'Укажите название теста.'; err.hidden = false; }
        if (titleEl) titleEl.focus();
        return;
      }
      if (!test.blocks.length) {
        if (err) { err.textContent = 'Добавьте хотя бы один блок.'; err.hidden = false; }
        return;
      }
      const emptyIdx = test.blocks.findIndex(b => !b.words.length);
      if (emptyIdx !== -1) {
        if (err) { err.textContent = 'В блоке ' + (emptyIdx + 1) + ' нет слов. Выберите слова из набора.'; err.hidden = false; }
        return;
      }
      const bad = test.blocks.findIndex(b => testTypes.estimate(b) === 0);
      if (bad !== -1) {
        if (err) { err.textContent = 'В блоке ' + (bad + 1) + ' получится 0 вопросов. Добавьте подходящие слова (например, с примерами для «Расставь слова»).'; err.hidden = false; }
        return;
      }
      const saved = extras.saveTest(test);
      if (!saved) {
        if (err) { err.textContent = 'Не удалось сохранить тест.'; err.hidden = false; }
        return;
      }
      app.toast('Тест сохранён');
      if (andRun) router.navigate('/test-run/' + encodeURIComponent(saved.id));
      else router.navigate('/tests');
    }

    function onClick(e) {
      const t = e.target.closest('button');
      if (!t || t.disabled) return;
      if (t.id === 'te-save') { save(false); return; }
      if (t.id === 'te-save-run') { save(true); return; }
      const addType = t.getAttribute('data-add-type');
      if (addType && testTypes.has(addType)) {
        const b = extras.newBlock(addType);
        b.count = (testTypes.defs[addType] && testTypes.defs[addType].defaultCount) || 10;
        if (addType === 'timed') b.timeLimit = 60;
        b.sourceSetId = defaultSource();
        b.words = sourceWords(b.sourceSetId);
        if (addType === 'order') {
          // Для порядка слов нужны примеры — берём сначала слова с примерами
          const withEx = b.words.filter(w => w.example);
          if (withEx.length) b.words = withEx;
        }
        test.blocks.push(b);
        render();
        const el = root.querySelector('[data-block="' + b.id + '"]');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      const upId = t.getAttribute('data-blk-up');
      if (upId) { const i = blockIdx(upId); if (i > 0) { const tmp = test.blocks[i - 1]; test.blocks[i - 1] = test.blocks[i]; test.blocks[i] = tmp; render(); } return; }
      const downId = t.getAttribute('data-blk-down');
      if (downId) { const i = blockIdx(downId); if (i !== -1 && i < test.blocks.length - 1) { const tmp = test.blocks[i + 1]; test.blocks[i + 1] = test.blocks[i]; test.blocks[i] = tmp; render(); } return; }
      const delId = t.getAttribute('data-blk-del');
      if (delId) { test.blocks = test.blocks.filter(b => b.id !== delId); render(); return; }
      const pickId = t.getAttribute('data-blk-pick');
      if (pickId) { const b = findBlock(pickId); if (b) openPicker(b); return; }
      const allId = t.getAttribute('data-blk-all');
      if (allId) {
        const b = findBlock(allId);
        if (!b) return;
        const words = sourceWords(srcValue(b));
        if (!words.length) { app.toast('Сначала выберите набор'); return; }
        b.words = words;
        render();
      }
    }

    function onChange(e) {
      const t = e.target;
      const srcId = t.getAttribute('data-blk-source');
      if (srcId) {
        const b = findBlock(srcId);
        if (!b) return;
        b.sourceSetId = t.value;
        b.words = sourceWords(t.value);
        render();
        return;
      }
      const shId = t.getAttribute('data-blk-shuffle');
      if (shId) { const b = findBlock(shId); if (b) b.shuffle = !!t.checked; return; }
    }
    function onInput(e) {
      const t = e.target;
      const cId = t.getAttribute('data-blk-count');
      if (cId) {
        const b = findBlock(cId);
        if (!b) return;
        b.count = Math.max(1, Math.min(100, Math.round(Number(t.value) || 1)));
        const card = t.closest('[data-block]');
        const est = card ? card.querySelector('.block-est') : null;
        if (est) est.textContent = String(testTypes.estimate(b));
        return;
      }
      const tmId = t.getAttribute('data-blk-time');
      if (tmId) {
        const b = findBlock(tmId);
        if (b) b.timeLimit = Math.max(0, Math.min(900, Math.round(Number(t.value) || 0)));
      }
    }

    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    render();
    return () => {
      root.removeEventListener('click', onClick);
      root.removeEventListener('change', onChange);
      root.removeEventListener('input', onInput);
    };
  }
};
