// Настройки: озвучка, темп, тема, размер сессии, перемешивание, авто-переход, режим учителя, данные, о приложении.
const screenSettings = {
  render(root) {
    function paint() {
      const s = state.settings;
      const canSpeak = speech.canSpeak();
      root.innerHTML =
        '<section class="stack" aria-label="Настройки">' +
          '<div class="row"><div><div class="section-title" style="margin:0">⚙️ Настройки</div><div class="small muted">Всё хранится на этом устройстве</div></div></div>' +

          '<div class="card stack">' +
            '<div class="card-title">Озвучка</div>' +
            '<label class="row-between"><span>Озвучивать слова</span>' +
              '<input type="checkbox" id="set-speech" class="switch" ' + (s.speechEnabled ? 'checked' : '') + '></label>' +
            '<div class="small muted">' + (canSpeak ? 'Голос устройства доступен. На разных устройствах голоса отличаются.' : 'В этом браузере нет озвучки. Включите её в настройках устройства или откройте сайт в Chrome / Safari.') + '</div>' +
            '<label class="field"><span>Скорость речи: <b id="rate-val">' + Number(s.rate).toFixed(2) + '</b>×</span>' +
              '<input type="range" id="set-rate" min="0.5" max="1.5" step="0.05" value="' + Number(s.rate) + '"></label>' +
            '<label class="row-between"><span>Автоматически озвучивать на слух</span>' +
              '<input type="checkbox" id="set-autospeak" class="switch" ' + (s.autoSpeak ? 'checked' : '') + '></label>' +
          '</div>' +

          '<div class="card stack">' +
            '<div class="card-title">Интерфейс и тренировка</div>' +
            '<label class="field"><span>Тема</span>' +
              '<select id="set-theme">' +
                '<option value="system"' + (s.theme === 'system' ? ' selected' : '') + '>Как в системе</option>' +
                '<option value="light"' + (s.theme === 'light' ? ' selected' : '') + '>Светлая</option>' +
                '<option value="dark"' + (s.theme === 'dark' ? ' selected' : '') + '>Тёмная</option>' +
              '</select></label>' +
            '<label class="field"><span>Слов за тренировку</span>' +
              '<select id="set-size">' +
                '<option value="10"' + (Number(s.sessionSize) === 10 ? ' selected' : '') + '>10</option>' +
                '<option value="20"' + (Number(s.sessionSize) === 20 ? ' selected' : '') + '>20</option>' +
                '<option value="0"' + (Number(s.sessionSize) === 0 ? ' selected' : '') + '>Все слова набора</option>' +
              '</select></label>' +
            '<label class="row-between"><span>Перемешивать слова</span>' +
              '<input type="checkbox" id="set-shuffle" class="switch" ' + (s.shuffle !== false ? 'checked' : '') + '></label>' +
            '<label class="row-between"><span>Автоматически переходить дальше</span>' +
              '<input type="checkbox" id="set-autonext" class="switch" ' + (s.autoNext !== false ? 'checked' : '') + '></label>' +
          '</div>' +

          '<div class="card stack" id="teacher-card">' +
            '<div class="card-title">🏫 Режим учителя</div>' +
            '<label class="row-between"><span>Я учитель</span>' +
              '<input type="checkbox" id="set-teacher" class="switch" ' + (s.teacherMode ? 'checked' : '') + '></label>' +
            '<div class="small muted">Режим учителя открывает раздел «Класс»: комнаты, задания и результаты учеников. Включите, если вы преподаватель и хотите вести классы. Переключатель действует только на этом устройстве.</div>' +
            (s.teacherMode ? '<a class="btn btn-secondary" href="#/class">Открыть раздел «Класс»</a>' : '') +
          '</div>' +

          '<div class="card stack">' +
            '<div class="card-title">Данные</div>' +
            '<div class="row wrap">' +
              '<button type="button" class="btn btn-secondary" id="set-export">Экспорт</button>' +
              '<button type="button" class="btn btn-secondary" id="set-import">Импорт</button>' +
              '<button type="button" class="btn btn-secondary" id="set-json-import">Вставить JSON</button>' +
            '</div>' +
            '<button type="button" class="btn btn-primary" id="set-reset">Сбросить весь прогресс</button>' +
          '</div>' +

          '<div class="card stack">' +
            '<div class="card-title">О приложении</div>' +
            '<p class="small">LingoCards — тренажёр английских слов. Работает офлайн после первого открытия, данные не уходят на сервер без вашего действия.</p>' +
            '<div class="row wrap"><a class="btn btn-secondary" href="#/privacy">Политика конфиденциальности</a></div>' +
            '<button type="button" class="btn btn-secondary" id="set-help">Как пользоваться</button>' +
          '</div>' +
        '</section>';

      root.querySelector('#set-speech').addEventListener('change', e => {
        app.setSetting('speechEnabled', e.target.checked);
        if (e.target.checked && !speech.canSpeak()) app.toast(i18n.t('msg.noSpeech'));
      });
      root.querySelector('#set-rate').addEventListener('input', e => {
        const v = Number(e.target.value);
        root.querySelector('#rate-val').textContent = v.toFixed(2);
        app.setSetting('rate', v);
      });
      root.querySelector('#set-autospeak').addEventListener('change', e => app.setSetting('autoSpeak', e.target.checked));
      root.querySelector('#set-theme').addEventListener('change', e => app.setSetting('theme', e.target.value));
      root.querySelector('#set-size').addEventListener('change', e => app.setSetting('sessionSize', Number(e.target.value)));
      root.querySelector('#set-shuffle').addEventListener('change', e => app.setSetting('shuffle', e.target.checked));
      root.querySelector('#set-autonext').addEventListener('change', e => app.setSetting('autoNext', e.target.checked));

      // Режим учителя: переключатель с подтверждением
      root.querySelector('#set-teacher').addEventListener('change', e => {
        const cb = e.target;
        const want = cb.checked;
        cb.checked = !!state.settings.teacherMode;
        if (want === !!state.settings.teacherMode) return;
        app.confirm({
          title: want ? 'Включить режим учителя?' : 'Выключить режим учителя?',
          text: want
            ? 'В разделе «Класс» вы сможете создавать комнаты классов, давать задания и смотреть результаты учеников.'
            : 'Раздел «Класс» останется доступным, но формы создания комнат и заданий будут скрыты. Комнаты и результаты сохранятся.',
          okText: want ? 'Да, я учитель' : 'Выключить',
          cancelText: 'Отмена'
        }).then(ok => {
          if (!ok) return;
          app.setSetting('teacherMode', want);
          app.toast(want ? 'Режим учителя включён' : 'Режим учителя выключен');
          paint();
        });
      });

      root.querySelector('#set-export').addEventListener('click', () => {
        const data = {
          schemaVersion: storage.SCHEMA,
          sets: state.sets,
          progress: state.progress,
          stats: state.stats,
          settings: state.settings
        };
        if (typeof extras !== 'undefined' && extras.exportData) {
          const ex = extras.exportData();
          if (ex) data.extras = ex;
        }
        const name = storage.exportJson(data, 'lingocards-' + storage.todayStr() + '.json');
        app.toast('Файл ' + name + ' сохранён');
      });
      root.querySelector('#set-import').addEventListener('click', () => app.openImportModal());
      root.querySelector('#set-json-import').addEventListener('click', () => app.openJsonTextModal());
      root.querySelector('#set-reset').addEventListener('click', () => {
        app.confirm({
          title: 'Сбросить весь прогресс?',
          text: 'Все ваши наборы, прогресс, статистика и настройки на этом устройстве будут удалены. Встроенные наборы останутся. Сделайте экспорт перед сбросом.',
          okText: 'Сбросить', cancelText: 'Отмена', danger: true
        }).then(ok => {
          if (!ok) return;
          storage.clearAll();
          if (typeof extras !== 'undefined') { extras.resetAll(); extras.load(); }
          if (typeof cloud !== 'undefined' && cloud.forgetLocal) cloud.forgetLocal();
          state.sets = [];
          state.progress = {};
          state.stats = { totalSessions: 0, lastTrainingAt: 0, sessions: [] };
          state.settings = Object.assign({}, storage.DEFAULT_SETTINGS);
          state.current = null;
          state.session = null;
          app.applySettings();
          app.toast('Прогресс сброшен');
          paint();
        });
      });
      root.querySelector('#set-help').addEventListener('click', () => {
        app.openModal({
          title: 'Как пользоваться',
          html: '<div class="stack small">' +
            '<p><b>Наборы.</b> На главной — встроенные и ваши наборы. Открыть набор → выбрать режим: флеш-карточки, выбор перевода, диктант, на слух, пары, на время.</p>' +
            '<p><b>Обучение.</b> Идём по шагам: новые слова → короткие тренировки → контроль.</p>' +
            '<p><b>Тесты.</b> Собирайте тесты из наборов и решайте их. В разделе «Класс» учитель даёт задания, ученик проходит их и видит свои ошибки.</p>' +
            '<p><b>Интервальное повторение.</b> Правильный ответ повышает коробку слова, ошибка — понижает. В наборе есть режим «Повторение» и «Ошибки».</p>' +
            '<p><b>Офлайн.</b> После первого открытия сайт работает без интернета; прогресс хранится на устройстве.</p>' +
            '</div>'
        });
      });
    }

    paint();
  }
};
