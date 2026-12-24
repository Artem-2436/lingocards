// Экран настроек: озвучка, тема, размер сессии, данные (экспорт/импорт), сброс всего.
const screenSettings = {
  render(root) {
    const canSpeak = speech.canSpeak();
    const s = state.settings;

    function render() {
      const st = state.settings;
      const can = speech.canSpeak();
      // подсказка про язык в блоке озвучки ниже
      const age = (typeof onboarding !== 'undefined' && onboarding.ageGroup) ? onboarding.ageGroup() : '';
      root.innerHTML =
        '<div class="page-head">' +
          '<h1>Настройки</h1>' +
          '<p class="page-sub">Озвучка, тема, размер сессии и резервные копии данных.</p>' +
        '</div>' +
        '<div class="stack" style="max-width:760px">' +

          '<section class="card" id="set-lang">' +
            '<h2 style="margin-bottom:4px">Язык обучения</h2>' +
            '<p class="hint" style="margin:6px 0 10px">Меняет слова, темы, обучение, карточки, тесты, диктант и детский режим. Интерфейс остаётся на русском.</p>' +
            '<div class="lang-grid" role="group" aria-label="Язык обучения">' +
              (window.LINGO_LANGS || []).map(l =>
                '<button type="button" class="lang-btn' + ((st.learnLang || 'en') === l.id ? ' is-active' : '') + '" data-learn-lang="' + app.esc(l.id) + '"><span class="lang-flag" aria-hidden="true">' + l.flag + '</span><span>' + app.esc(l.name) + '</span></button>'
              ).join('') +
            '</div>' +
            '<p class="hint" style="margin-bottom:0">Сейчас: <b>' + app.esc(app.langInfo().name) + '</b>. Встроенный набор и уроки откроются на этом языке.</p>' +
          '</section>' +

          '<section class="card">' +
            '<h2 style="margin-bottom:4px">Озвучка</h2>' +
            (!can ? '<p class="hint" style="margin:6px 0 10px">' + app.esc(i18n.t('msg.noSpeech')) + '</p>' : '<p class="hint" style="margin:6px 0 10px">Используется системный голос браузера (Web Speech API), без интернета и ключей.</p>') +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Озвучка слов</div><div class="setting-desc">Кнопки 🔊 произносят слова на выбранном языке</div></div>' +
              '<div class="setting-control"><label class="switch"><input type="checkbox" id="set-speech"' + (st.speechEnabled ? ' checked' : '') + (can ? '' : ' disabled') + '><span class="switch-track"></span><span class="sr-only">Озвучка слов</span></label></div>' +
            '</div>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Скорость речи: <span id="rate-val">' + Number(st.rate).toFixed(2) + '</span></div><div class="setting-desc">От 0.6 до 1.2. По умолчанию 0.9</div></div>' +
              '<div class="setting-control"><input class="range" type="range" id="set-rate" min="0.6" max="1.2" step="0.05" value="' + Number(st.rate) + '" aria-label="Скорость речи"' + (can ? '' : ' disabled') + '></div>' +
            '</div>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Автоозвучка ответа</div><div class="setting-desc">Диктант сам произносит слово после верного ответа</div></div>' +
              '<div class="setting-control"><label class="switch"><input type="checkbox" id="set-autospeak"' + (st.autoSpeak ? ' checked' : '') + (can ? '' : ' disabled') + '><span class="switch-track"></span><span class="sr-only">Автоозвучка ответа</span></label></div>' +
            '</div>' +
            '<div class="row" style="margin-top:10px">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="test-voice"' + (can ? '' : ' disabled') + '>🔊 Проверить голос</button>' +
            '</div>' +
          '</section>' +

          '<section class="card">' +
            '<h2 style="margin-bottom:10px">Тема</h2>' +
            '<div class="segmented" role="group" aria-label="Тема оформления" style="width:100%">' +
              '<button type="button" data-theme="light" class="' + (st.theme === 'light' ? 'is-active' : '') + '">☀️ Светлая</button>' +
              '<button type="button" data-theme="dark" class="' + (st.theme === 'dark' ? 'is-active' : '') + '">🌙 Тёмная</button>' +
              '<button type="button" data-theme="system" class="' + (st.theme === 'system' ? 'is-active' : '') + '">⚙️ Как в системе</button>' +
            '</div>' +
          '</section>' +

          '<section class="card">' +
            '<h2 style="margin-bottom:10px">Тренировка</h2>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Размер сессии</div><div class="setting-desc">Сколько слов брать за одну тренировку</div></div>' +
              '<div class="setting-control"><div class="segmented" role="group" aria-label="Размер сессии">' +
                '<button type="button" data-size="10" class="' + (Number(st.sessionSize) === 10 ? 'is-active' : '') + '">10</button>' +
                '<button type="button" data-size="20" class="' + (Number(st.sessionSize) === 20 ? 'is-active' : '') + '">20</button>' +
                '<button type="button" data-size="0" class="' + (Number(st.sessionSize) === 0 ? 'is-active' : '') + '">Все</button>' +
              '</div></div>' +
            '</div>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Перемешивать слова</div><div class="setting-desc">Случайный порядок слов в начале сессии</div></div>' +
              '<div class="setting-control"><label class="switch"><input type="checkbox" id="set-shuffle"' + (st.shuffle !== false ? ' checked' : '') + '><span class="switch-track"></span><span class="sr-only">Перемешивать слова</span></label></div>' +
            '</div>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Автопереход</div><div class="setting-desc">Выбор перевода и диктант сами переходят дальше после верного ответа</div></div>' +
              '<div class="setting-control"><label class="switch"><input type="checkbox" id="set-autonext"' + (st.autoNext !== false ? ' checked' : '') + '><span class="switch-track"></span><span class="sr-only">Автопереход</span></label></div>' +
            '</div>' +
          '</section>' +

          '<section class="card stack">' +
            '<h2>Данные</h2>' +
            '<p class="muted small">Прогресс хранится только в этом браузере. Сделайте экспорт, чтобы перенести его на другое устройство.</p>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="exp-sets">⬇️ Экспорт наборов</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="exp-progress">⬇️ Экспорт прогресса</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="exp-all">⬇️ Экспорт всего</button>' +
            '</div>' +
            '<div class="row">' +
              '<input type="file" id="import-file" accept=".json,application/json" class="sr-only">' +
              '<label class="btn btn-secondary btn-sm" for="import-file">📂 Импорт из файла</label>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="import-text">📝 Импорт из текста JSON</button>' +
            '</div>' +
            '<p class="hint">При импорте можно выбрать «Заменить» или «Объединить». Неверный файл не изменит ваши данные.</p>' +
          '</section>' +

          '<section class="card" id="set-teacher-card">' +
            '<h2 style="margin-bottom:4px">Режим учителя</h2>' +
            '<p class="hint" style="margin:6px 0 10px">Для учителей: комнаты класса, задания ученикам и результаты. Ученикам включать не нужно — они вступают в класс по коду или ссылке от учителя.</p>' +
            '<div class="setting-row">' +
              '<div class="setting-info"><div class="setting-title">Я учитель</div><div class="setting-desc">Открывает раздел «Класс»: комнаты, задания, результаты учеников</div></div>' +
              '<div class="setting-control"><label class="switch"><input type="checkbox" id="set-teacher"' + (st.teacherMode === true ? ' checked' : '') + '><span class="switch-track"></span><span class="sr-only">Я учитель</span></label></div>' +
            '</div>' +
            '<p class="hint" style="margin-bottom:0">Включение и выключение нужно подтвердить, чтобы ученик не включил режим случайно.</p>' +
          '</section>' +

          '<section class="card stack" id="set-mode">' +
            '<h2>Режим</h2>' +
            '<p class="muted small">Выберите, как вы пользуетесь сайтом. Выбор можно поменять в любой момент.</p>' +
            '<div class="segmented" role="group" aria-label="Режим" style="width:100%">' +
              '<button type="button" data-age="child" class="' + (age === 'child' ? 'is-active' : '') + '">🧒 Ребёнок (6–10 лет)</button>' +
              '<button type="button" data-age="teen" class="' + (age === 'teen' ? 'is-active' : '') + '">🧑 Подросток / взрослый</button>' +
            '</div>' +
            '<p class="hint">' + (age === 'child'
              ? 'Сейчас выбран детский режим: простой экран с героем, игры и награды, без ленты и чатов.'
              : 'Обычный режим: слова, тесты, лента, группы и чаты.') + '</p>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-primary btn-sm" id="open-kids">🧒 Войти в детский режим</button>' +
            '</div>' +
            '<p class="hint">Вход и выход из детского режима — по PIN родителя. Всё в детском режиме хранится только в этом браузере.</p>' +
          '</section>' +

          '<section class="card stack">' +
            '<h2>Политика конфиденциальности</h2>' +
            '<p class="muted small">Какие данные хранит сайт, зачем они нужны и кому передаются.</p>' +
            '<div class="row"><a class="btn btn-secondary btn-sm" href="#/privacy">📄 Открыть политику конфиденциальности</a></div>' +
          '</section>' +

          '<section class="card stack">' +
            '<h2>Сбросить всё</h2>' +
            '<p class="muted small">Удаляет все наборы, прогресс, историю сессий и настройки из этого браузера.</p>' +
            '<div><button type="button" class="btn btn-danger" id="reset-all">Сбросить всё</button></div>' +
          '</section>' +

          '<section class="card small muted">' +
            '<div><b>LingoCards</b> · версия 1.0</div>' +
            '<div>Исходный код: <a href="https://github.com/Artem-2436/lingocards" target="_blank" rel="noopener noreferrer">github.com/Artem-2436/lingocards</a></div>' +
          '</section>' +

        '</div>';

      bind();
    }

    function exportPayload(kind) {
      const base = { schemaVersion: 1, exportedAt: new Date().toISOString(), kind };
      if (kind === 'sets') return Object.assign(base, { sets: state.sets });
      if (kind === 'progress') return Object.assign(base, { progress: state.progress, stats: state.stats });
      return Object.assign(base, { sets: state.sets, progress: state.progress, stats: state.stats, settings: state.settings });
    }

    function bind() {
      root.querySelectorAll('[data-theme]').forEach(btn => {
        btn.addEventListener('click', () => {
          app.setSetting('theme', btn.getAttribute('data-theme'));
          render();
        });
      });
      root.querySelectorAll('[data-learn-lang]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-learn-lang');
          app.setSetting('learnLang', id);
          app.applySettings();
          const info = app.langInfo(id);
          app.toast('Язык обучения: ' + info.name);
          render();
        });
      });
      root.querySelectorAll('[data-size]').forEach(btn => {
        btn.addEventListener('click', () => {
          app.setSetting('sessionSize', Number(btn.getAttribute('data-size')));
          render();
        });
      });
      root.querySelectorAll('[data-age]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-age');
          const apply = () => {
            if (typeof onboarding !== 'undefined') onboarding.setAgeGroup(val);
            render();
          };
          if (val === 'child') {
            app.confirm({ title: 'Включить детский режим?', text: 'Откроется простой детский экран с героем и играми. Выйти можно только по PIN родителя.', okText: 'Включить', cancelText: 'Отмена' }).then(ok => { if (ok) apply(); });
          } else {
            app.confirm({ title: 'Перейти в обычный режим?', text: 'Детский режим выключится. Его герой, звёзды и наклейки сохранятся в этом браузере.', okText: 'Перейти', cancelText: 'Отмена' }).then(ok => { if (ok) apply(); });
          }
        });
      });
      const teacherEl = root.querySelector('#set-teacher');
      if (teacherEl) {
        teacherEl.addEventListener('change', () => {
          const want = teacherEl.checked;
          teacherEl.checked = !want;
          const isOn = state.settings.teacherMode === true;
          if (want && !isOn) {
            app.confirm({
              title: 'Включить режим учителя?',
              text: 'В меню появится раздел «Класс»: вы сможете создавать комнаты класса, давать задания ученикам и смотреть их результаты. Это режим для учителя.',
              okText: 'Да, я учитель',
              cancelText: 'Отмена'
            }).then(ok => {
              if (!ok) return;
              app.setSetting('teacherMode', true);
              app.toast('Режим учителя включён. Раздел «Класс» — в меню.');
              render();
            });
          } else if (!want && isOn) {
            app.confirm({
              title: 'Выключить режим учителя?',
              text: 'Формы создания комнат и заданий скроются. Созданные классы, задания и результаты сохранятся.',
              okText: 'Выключить',
              cancelText: 'Отмена'
            }).then(ok => {
              if (!ok) return;
              app.setSetting('teacherMode', false);
              app.toast('Режим учителя выключен');
              render();
            });
          }
        });
      }
      const kidsBtn = root.querySelector('#open-kids');
      if (kidsBtn) kidsBtn.addEventListener('click', () => { if (typeof kids !== 'undefined') kids.requestEnter(); });
      const speechEl = root.querySelector('#set-speech');
      if (speechEl) speechEl.addEventListener('change', () => app.setSetting('speechEnabled', speechEl.checked));
      const autoEl = root.querySelector('#set-autospeak');
      if (autoEl) autoEl.addEventListener('change', () => app.setSetting('autoSpeak', autoEl.checked));
      const shuffleEl = root.querySelector('#set-shuffle');
      if (shuffleEl) shuffleEl.addEventListener('change', () => app.setSetting('shuffle', shuffleEl.checked));
      const autoNextEl = root.querySelector('#set-autonext');
      if (autoNextEl) autoNextEl.addEventListener('change', () => app.setSetting('autoNext', autoNextEl.checked));
      const rateEl = root.querySelector('#set-rate');
      if (rateEl) {
        rateEl.addEventListener('input', () => {
          const val = Number(rateEl.value);
          app.setSetting('rate', val);
          const lbl = root.querySelector('#rate-val');
          if (lbl) lbl.textContent = val.toFixed(2);
        });
      }
      const testBtn = root.querySelector('#test-voice');
      if (testBtn) {
        testBtn.addEventListener('click', () => {
          if (!speech.canSpeak()) { app.toast(i18n.t('msg.noSpeech')); return; }
          if (!state.settings.speechEnabled) app.setSetting('speechEnabled', true);
          const ls = app.langSet();
          const w = ls && ls.words && ls.words[0];
          speech.speak(w ? w.term : 'Hello! This is a voice test.');
        });
      }
      root.querySelector('#exp-sets').addEventListener('click', () => {
        storage.exportJson(exportPayload('sets'), 'lexi-sets-' + storage.todayStr() + '.json');
        app.toast('Файл сохранён');
      });
      root.querySelector('#exp-progress').addEventListener('click', () => {
        storage.exportJson(exportPayload('progress'), 'lexi-progress-' + storage.todayStr() + '.json');
        app.toast('Файл сохранён');
      });
      root.querySelector('#exp-all').addEventListener('click', () => {
        storage.exportJson(exportPayload('all'), 'lexi-all-' + storage.todayStr() + '.json');
        app.toast('Файл сохранён');
      });
      const fileEl = root.querySelector('#import-file');
      fileEl.addEventListener('change', () => {
        const file = fileEl.files && fileEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || '');
          fileEl.value = '';
          app.openJsonImportModal(text);
        };
        reader.onerror = () => {
          fileEl.value = '';
          app.toast(i18n.t('msg.badImport'), 3500);
        };
        try {
          reader.readAsText(file);
        } catch (e) {
          fileEl.value = '';
          app.toast(i18n.t('msg.badImport'), 3500);
        }
      });
      root.querySelector('#import-text').addEventListener('click', () => app.openJsonTextModal());
      root.querySelector('#reset-all').addEventListener('click', () => {
        app.confirm({
          title: 'Сбросить всё?',
          text: 'Будут удалены все наборы, прогресс, история сессий и настройки. Это действие нельзя отменить.',
          okText: 'Сбросить всё',
          danger: true,
          inputWord: 'удалить'
        }).then(ok => {
          if (!ok) return;
          storage.clearAll();
          state.sets = [];
          state.progress = {};
          state.stats = { totalSessions: 0, lastTrainingAt: 0, sessions: [] };
          state.settings = Object.assign({}, storage.DEFAULT_SETTINGS);
          state.current = null;
          state.session = null;
          app.applySettings();
          storage.saveSettings(state.settings);
          app.toast('Все данные удалены');
          render();
        });
      });
    }

    render();
  }
};
