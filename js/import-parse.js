// Разбор списка слов «слово - перевод [- пример]» построчно.
const importParse = (() => {
  const SEPARATOR = /[-–—:;]/;

  // Одна строка → { term, translation, example } или null
  function parseLine(line) {
    const raw = String(line || '').trim();
    if (!raw) return null;
    const first = raw.search(SEPARATOR);
    if (first < 1) return null; // нет разделителя или пустое слово слева
    const term = raw.slice(0, first).trim();
    const rest = raw.slice(first + 1);
    const second = rest.search(SEPARATOR);
    let translation, example;
    if (second === -1) {
      translation = rest.trim();
      example = '';
    } else {
      translation = rest.slice(0, second).trim();
      // всё, что дальше, считаем примером (даже если там есть дефис)
      example = rest.slice(second + 1).trim().replace(/^[-–—:;]\s*/, '');
    }
    if (!term || !translation) return null;
    return { term, translation, example };
  }

  // Текст → { items: [...], errors: [{ line, text }] }
  function parseWordList(text) {
    const lines = String(text || '').split(/\r?\n/);
    const items = [];
    const errors = [];
    lines.forEach((line, i) => {
      const raw = line.trim();
      if (!raw) return; // пустые строки игнорируются
      const parsed = parseLine(raw);
      if (parsed) items.push(parsed);
      else errors.push({ line: i + 1, text: raw });
    });
    return { items, errors };
  }

  return { parseLine, parseWordList };
})();
