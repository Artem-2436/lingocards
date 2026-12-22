// Режим «Выбор перевода из 4 вариантов»: цифры 1–4, подсветка, автопереход через 900 мс.
const modeChoice = {
  mount(ctx) {
    const { root, words, session, set } = ctx;
    let options = [];
    let answered = false;
    let builtFor = -1;
    let timer = null;

    function currentWord() { return words[session.index]; }

    // 3 дистрактора из других слов набора, при нехватке — из общего пула
    function buildOptions(w) {
      const seen = new Set([w.translation.toLowerCase()]);
      const pool = [];
      const collect = list => {
        list.forEach(x => {
          const t = x.translation;
          if (!t) return;
          const k = t.toLowerCase();
          if (seen.has(k)) return;
          seen.add(k);
          pool.push(t);
        });
      };
      collect(srs.shuffle(set.words.filter(x => x.term !== w.term)));
      if (pool.length < 3) collect(srs.shuffle(app.allWordsPool().filter(x => x.term !== w.term)));
      return srs.shuffle([w.translation].concat(pool.slice(0, 3)));
    }

    function render() {
      const w = currentWord();
      if (!w) return;
      if (builtFor !== session.index) {
        builtFor = session.index;
        options = buildOptions(w);
        answered = false;
      }
      ctx.counter(session.index + 1, words.length);
      ctx.progress(session.index / words.length);
      root.innerHTML =
        '<div class="stack">' +
          '<div class="choice-word">' +
            '<span class="choice-term wrap-anywhere">' + app.esc(w.term) + '</span>' +
            '<button type="button" class="speak-btn" data-speak aria-label="Произнести слово ' + app.esc(w.term) + '">🔊</button>' +
          '</div>' +
          '<div class="choice-opts" role="group" aria-label="Варианты перевода">' +
            options.map((o, i) =>
              '<button type="button" class="opt-btn" data-opt="' + i + '">' +
                '<span class="opt-num" aria-hidden="true">' + (i + 1) + '</span>' +
                '<span class="wrap-anywhere">' + app.esc(o) + '</span>' +
              '</button>'
            ).join('') +
          '</div>' +
          '<div id="choice-feedback" aria-live="polite"></div>' +
          '<div id="choice-next"></div>' +
        '</div>';
    }

    function goNext() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (session.index >= words.length - 1) { ctx.finish(); return; }
      session.index += 1;
      ctx.save();
      render();
    }

    function choose(i) {
      if (answered) return;
      const w = currentWord();
      const chosen = options[i];
      if (!w || chosen === undefined) return;
      answered = true;
      const ok = chosen === w.translation;
      ctx.record(w.term, chosen, ok);
      root.querySelectorAll('[data-opt]').forEach((btn, j) => {
        btn.disabled = true;
        if (options[j] === w.translation) btn.classList.add('is-correct');
        else if (j === i) btn.classList.add('is-wrong');
        else btn.classList.add('is-dim');
      });
      const fb = root.querySelector('#choice-feedback');
      if (fb) {
        fb.innerHTML = '<p class="bold" style="color:' + (ok ? 'var(--success)' : 'var(--danger)') + '">' +
          (ok ? '✓ Верно!' : '✗ Правильный перевод: ' + app.esc(w.translation)) + '</p>';
      }
      const nextBox = root.querySelector('#choice-next');
      if (nextBox) {
        nextBox.innerHTML = '<button type="button" class="btn btn-primary btn-big btn-block" data-next>Дальше</button>';
      }
      if (state.settings.autoNext) timer = setTimeout(goNext, 900);
    }

    function onClick(e) {
      const sp = e.target.closest('[data-speak]');
      if (sp) {
        const w = currentWord();
        if (w) ctx.speak(w.term);
        return;
      }
      const opt = e.target.closest('[data-opt]');
      if (opt) { choose(Number(opt.getAttribute('data-opt'))); return; }
      if (e.target.closest('[data-next]')) goNext();
    }

    function onKey(e) {
      if (document.getElementById('modal-root').firstChild) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select')) return;
      if (e.key >= '1' && e.key <= '4') {
        if (!answered) {
          e.preventDefault();
          choose(Number(e.key) - 1);
        }
        return;
      }
      if (e.key === 'Enter' && answered) {
        if (t && t.closest && t.closest('button, a')) return;
        e.preventDefault();
        goNext();
      }
    }

    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    ctx.save();
    render();

    return {
      destroy() {
        if (timer) clearTimeout(timer);
        document.removeEventListener('keydown', onKey);
      }
    };
  }
};
