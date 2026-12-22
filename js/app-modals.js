// Модальные окна: openModal, confirmDialog, promptSet.
/* ---------- Модальные окна ---------- */
function openModal(html, opts) {
  const o = opts || {};
  const root = document.getElementById('modal-root');
  const prevFocus = document.activeElement;
  root.innerHTML = '<div class="modal-backdrop"><div class="modal ' + (o.wide ? 'modal-wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">' + html + '</div></div>';
  const backdrop = root.firstElementChild;
  const modal = backdrop.querySelector('.modal');
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    root.innerHTML = '';
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try { prevFocus.focus(); } catch (e) { /* игнорируем */ }
    }
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (o.onEsc) o.onEsc(); else close();
      return;
    }
    if (e.key === 'Tab') {
      const nodes = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const list = Array.prototype.filter.call(nodes, el => !el.disabled && el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  }
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('mousedown', e => {
    if (e.target === backdrop) { if (o.onEsc) o.onEsc(); else close(); }
  });
  setTimeout(() => {
    const target = modal.querySelector('[data-autofocus]') || modal.querySelector('button, input, textarea, select') || modal;
    try { target.focus(); } catch (e) { /* игнорируем */ }
  }, 20);
  return { modal, close };
}

function confirmDialog(opts) {
  return new Promise(resolve => {
    const o = Object.assign({ title: 'Подтвердите действие', text: '', okText: 'ОК', cancelText: 'Отмена', danger: false, inputWord: '' }, opts);
    let done = false;
    const needWord = !!o.inputWord;
    const m = openModal(
      '<div class="modal-head"><h2 id="modal-title">' + esc(o.title) + '</h2></div>' +
      '<div class="modal-body">' +
        (o.text ? '<p class="wrap-anywhere">' + esc(o.text) + '</p>' : '') +
        (needWord
          ? '<div class="field"><label for="confirm-word-input">Введите слово «' + esc(o.inputWord) + '», чтобы подтвердить</label>' +
            '<input class="input" id="confirm-word-input" data-autofocus autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>'
          : '') +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-cancel>' + esc(o.cancelText) + '</button>' +
        '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-ok ' + (needWord ? 'disabled' : 'data-autofocus') + '>' + esc(o.okText) + '</button>' +
      '</div>',
      { onEsc: () => finish(false) }
    );
    function finish(val) {
      if (done) return;
      done = true;
      m.close();
      resolve(val);
    }
    const okBtn = m.modal.querySelector('[data-ok]');
    const cancelBtn = m.modal.querySelector('[data-cancel]');
    const wordInput = m.modal.querySelector('#confirm-word-input');
    cancelBtn.addEventListener('click', () => finish(false));
    okBtn.addEventListener('click', () => finish(true));
    if (wordInput) {
      wordInput.addEventListener('input', () => {
        okBtn.disabled = wordInput.value.trim().toLowerCase() !== o.inputWord.toLowerCase();
      });
      wordInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!okBtn.disabled) finish(true);
        }
      });
    }
  });
}

// Диалог создания/переименования набора
function promptSet(opts) {
  const o = Object.assign({ title: 'Новый набор', okText: 'Создать', titleValue: '', descValue: '' }, opts);
  return new Promise(resolve => {
    let done = false;
    const m = openModal(
      '<div class="modal-head"><h2 id="modal-title">' + esc(o.title) + '</h2></div>' +
      '<div class="modal-body">' +
        '<div class="field"><label for="ps-title">Название (до 60 символов)</label>' +
        '<input class="input" id="ps-title" data-autofocus maxlength="60" autocomplete="off" value="' + esc(o.titleValue) + '" placeholder="Например, Диктант 23 декабря"></div>' +
        '<div class="field"><label for="ps-desc">Описание (необязательно)</label>' +
        '<textarea class="textarea" id="ps-desc" maxlength="200" placeholder="Коротко о наборе">' + esc(o.descValue) + '</textarea></div>' +
        '<p class="error-text" id="ps-error" hidden></p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
        '<button type="button" class="btn btn-primary" data-ok>' + esc(o.okText) + '</button>' +
      '</div>',
      { onEsc: () => finish(null) }
    );
    function finish(val) {
      if (done) return;
      done = true;
      m.close();
      resolve(val);
    }
    const titleEl = m.modal.querySelector('#ps-title');
    const descEl = m.modal.querySelector('#ps-desc');
    const errEl = m.modal.querySelector('#ps-error');
    function submit() {
      const title = titleEl.value.trim().slice(0, 60);
      if (!title) {
        errEl.textContent = 'Укажите название набора';
        errEl.hidden = false;
        titleEl.focus();
        return;
      }
      finish({ title, description: descEl.value.trim().slice(0, 200) });
    }
    m.modal.querySelector('[data-cancel]').addEventListener('click', () => finish(null));
    m.modal.querySelector('[data-ok]').addEventListener('click', submit);
    titleEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  });
}

/* ---------- Импорт списка слов (вставка текста) ---------- */

