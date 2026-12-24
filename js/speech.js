// Озвучка через Web Speech API. Без внешних сервисов и ключей.
// Язык озвучки берётся из настроек обучения: en-US, ko-KR, es-ES, fr-FR, de-DE, zh-CN, ja-JP.
const speech = (() => {
  const synth = (typeof window !== 'undefined' && window.speechSynthesis) ? window.speechSynthesis : null;
  const Utter = (typeof window !== 'undefined' && window.SpeechSynthesisUtterance) ? window.SpeechSynthesisUtterance : null;
  const BCP47 = { en: 'en-US', ko: 'ko-KR', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', zh: 'zh-CN', ja: 'ja-JP' };
  let rate = 0.9;
  let voices = [];
  let voice = null;
  let enabled = true;
  let lang = 'en';

  function canSpeak() {
    return !!(synth && Utter && typeof synth.speak === 'function');
  }

  function bcp(code) {
    const id = String(code || 'en').toLowerCase();
    return BCP47[id] || id;
  }

  // Выбор голоса под текущий язык: сначала точный (ko-KR), затем любой этого языка
  function pickVoice() {
    if (!canSpeak()) return null;
    try {
      voices = synth.getVoices() || [];
    } catch (e) {
      voices = [];
    }
    const pref = bcp(lang);
    const prefix = pref.split('-')[0];
    voice = voices.find(v => String(v.lang || '').toLowerCase() === pref.toLowerCase()) ||
      voices.find(v => String(v.lang || '').toLowerCase().indexOf(prefix) === 0) || null;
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

  function setLang(code) {
    lang = String(code || 'en').toLowerCase();
    pickVoice();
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
      const target = o.lang ? bcp(o.lang) : bcp(lang);
      u.lang = target;
      if (!voice) pickVoice();
      // Голос используем только если он подходит к нужному языку
      const prefix = target.split('-')[0].toLowerCase();
      if (voice && String(voice.lang || '').toLowerCase().indexOf(prefix) === 0) u.voice = voice;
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

  return { canSpeak, speak, cancel, setRate, setEnabled, setLang, pickVoice };
})();
