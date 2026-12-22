// Озвучка через Web Speech API. Без внешних сервисов и ключей.
const speech = (() => {
  const synth = (typeof window !== 'undefined' && window.speechSynthesis) ? window.speechSynthesis : null;
  const Utter = (typeof window !== 'undefined' && window.SpeechSynthesisUtterance) ? window.SpeechSynthesisUtterance : null;
  let rate = 0.9;
  let voices = [];
  let voice = null;
  let enabled = true;

  function canSpeak() {
    return !!(synth && Utter && typeof synth.speak === 'function');
  }

  // Выбор голоса: сначала en-US, затем любой en-*, иначе голос по умолчанию
  function pickVoice() {
    if (!canSpeak()) return null;
    try {
      voices = synth.getVoices() || [];
    } catch (e) {
      voices = [];
    }
    voice = voices.find(v => /^en[-_]US/i.test(v.lang)) ||
      voices.find(v => /^en[-_]/i.test(v.lang)) ||
      voices.find(v => /^en[-_]/i.test(v.lang || '')) || null;
    return voice;
  }

  if (canSpeak()) {
    pickVoice();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', pickVoice);
    } else {
      synth.onvoiceschanged = pickVoice;
    }
  }

  function setRate(r) {
    const n = Number(r);
    if (!isNaN(n)) rate = Math.min(1.2, Math.max(0.6, n));
  }

  function setEnabled(v) { enabled = !!v; }

  function speak(text, opts) {
    if (!canSpeak()) return false;
    const o = opts || {};
    if (!enabled && !o.force) return false;
    const str = String(text || '').trim();
    if (!str) return false;
    try {
      synth.cancel(); // перед новой фразой отменяем старую
      const u = new Utter(str);
      u.lang = 'en-US';
      if (!voice) pickVoice();
      if (voice) u.voice = voice;
      u.rate = (o.rate != null) ? o.rate : rate;
      u.pitch = 1;
      u.volume = 1;
      synth.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  function cancel() {
    if (!canSpeak()) return;
    try { synth.cancel(); } catch (e) { /* игнорируем */ }
  }

  return { canSpeak, speak, cancel, setRate, setEnabled, pickVoice };
})();
