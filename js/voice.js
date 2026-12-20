// voice.js — reads the story aloud. With an ElevenLabs key in Settings the
// Dungeon Master, Pip, heroes and monsters each get a lifelike voice (eleven.js).
// Without one, or if ElevenLabs fails, the browser's built-in speech (the Web
// Speech API) reads instead: free, no key, the iPad's own voices.
//
// iPad Safari only allows speech after a person taps something, so the first
// tap anywhere "unlocks" the voice. After that the narrator can speak freely.

const voice = {
  unlocked: false,
  voices: [],
  supported: 'speechSynthesis' in window,
};

function loadVoices() {
  if (!voice.supported) return;
  // English voices only, since the story is in English.
  voice.voices = speechSynthesis.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang));
}

if (voice.supported) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

// Pick a voice: the one chosen in Settings, otherwise a good storyteller default.
function pickVoice(name) {
  if (!voice.voices.length) loadVoices();
  const byName = voice.voices.find(v => v.name === name);
  if (byName) return byName;
  const favourites = ['Daniel', 'Arthur', 'Oliver', 'Gordon', 'Karen', 'Serena', 'Samantha'];
  for (const fav of favourites) {
    const v = voice.voices.find(x => x.name.startsWith(fav));
    if (v) return v;
  }
  return voice.voices[0] || null;
}

// Called on every tap. Speaking a silent utterance inside a tap is what tells
// iPad Safari "the person wants sound". ElevenLabs' player is woken up too.
function unlockVoice() {
  if (typeof elevenUnlock === 'function') elevenUnlock();
  if (!voice.supported || voice.unlocked) return;
  const hello = new SpeechSynthesisUtterance(' ');
  hello.volume = 0;
  speechSynthesis.speak(hello);
  voice.unlocked = true;
}

// ---- The line-up of things to say ------------------------------------------------
//
// Everything spoken goes into one queue, so voices take turns: the story, then a
// hero's line, then a monster's. Each part is played by ElevenLabs when it's set up
// (see eleven.js), otherwise by the iPad's own voice. stopSpeaking() empties the queue.

const speech = { token: 0, chain: Promise.resolve(), waiters: new Set() };

function stopSpeaking() {
  speech.token++;
  speech.chain = Promise.resolve();
  if (voice.supported) speechSynthesis.cancel();
  if (typeof elevenStop === 'function') elevenStop();
  speech.waiters.forEach(done => done());
  speech.waiters.clear();
}

// Turn story text into something nice to listen to: no emoji, no "(1 damage)" brackets read awkwardly.
function cleanForSpeech(text) {
  return String(text)
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[“”"]/g, '')
    .replace(/\bHP\b/g, 'hit points')
    .replace(/\bDC\b/g, 'difficulty')
    .replace(/\s+/g, ' ')
    .trim();
}

// Split text into pieces of up to `max` characters, breaking between sentences.
function chunkSentences(text, max) {
  const sentences = text.match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [];
  const chunks = [];
  let current = '';
  for (const s of sentences) {
    if ((current + s).length > max && current) { chunks.push(current.trim()); current = ''; }
    current += s;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

// A part = one stretch of speech by one speaker:
//   { text, role: 'dm'|'pip'|'hero'|'monster', elevenVoice, device: { name, pitch, rate } }
function queueParts(parts) {
  const token = speech.token;
  parts = parts.filter(p => p.text);
  if (!parts.length) return;
  speech.chain = speech.chain.then(async () => {
    for (let i = 0; i < parts.length; i++) {
      if (token !== speech.token) return;
      if (parts[i + 1]) startClip(parts[i + 1]); // fetch the next clip while this one plays
      await playPart(parts[i], token);
    }
  }).catch(err => console.warn('Voice queue', err?.name || 'error'));
}

function startClip(part) {
  if (!part.elevenVoice || part.clip || !elevenActive()) return part.clip;
  part.clip = elevenClip(part.text, part.elevenVoice, part.role);
  part.clip.catch(() => {}); // handled when the part is played
  return part.clip;
}

async function playPart(part, token) {
  if (part.elevenVoice && elevenActive()) {
    try {
      const buffer = await startClip(part);
      if (token !== speech.token) return;
      await elevenPlay(buffer);
      return;
    } catch (err) {
      if (token !== speech.token) return;
      elevenFailed(err);
    }
  }
  await deviceSay(part, token);
}

// Read a part with the iPad's built-in voice and wait until it's finished.
function deviceSay(part, token) {
  if (!voice.supported || token !== speech.token) return Promise.resolve();
  const d = part.device || {};
  const chosen = pickVoice(d.name || loadSettings().voiceName);
  const chunks = chunkSentences(part.text, 200); // some browsers cut off long speeches
  if (!chunks.length) return Promise.resolve();
  return new Promise(resolve => {
    let finished = false;
    const done = () => { if (finished) return; finished = true; clearTimeout(timer); speech.waiters.delete(done); resolve(); };
    speech.waiters.add(done);
    // iPad Safari sometimes forgets to say "finished", so don't wait forever.
    const timer = setTimeout(done, 4000 + part.text.length * 110);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
      u.rate = d.rate || 0.95;
      u.pitch = d.pitch || 1;
      if (i === chunks.length - 1) { u.onend = done; u.onerror = done; }
      speechSynthesis.speak(u);
    });
  });
}

// The monster in the scene that a story line belongs to (the latest scene heading
// at or before that line), or null.
function sceneMonster(logIndex) {
  const log = (typeof game !== 'undefined' && game && game.log) || [];
  for (let i = Math.min(logIndex ?? log.length - 1, log.length - 1); i >= 0; i--) {
    if (log[i].kind === 'scene') return log[i].monster && log[i].monster !== 'none' ? log[i].monster : null;
  }
  return null;
}

// Split the Dungeon Master's text into story and quoted speech.
function splitQuotes(text) {
  const parts = [];
  const re = /“[^”]+”|"[^"]+"/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), quote: false });
    parts.push({ text: m[0], quote: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), quote: false });
  return parts;
}

// Speak text aloud, interrupting anything being said. `who` is 'dm' (the
// storyteller) or 'pip' (a perkier owl). Pass { monster: id } for a story line in
// a monster's scene: with ElevenLabs on, words in quotes are read in that monster's
// voice.
function speak(text, who = 'dm', options = {}) {
  const settings = loadSettings();
  if (!settings.voiceOn || !text) return;
  stopSpeaking();
  const rate = Number(settings.voiceRate) || 0.95;
  const useEleven = elevenActive(settings);
  if (who === 'pip') {
    queueParts([{ text: cleanForSpeech(text), role: 'pip', elevenVoice: useEleven ? elevenPipVoice(settings) : null, device: { name: settings.voiceName, pitch: 1.45, rate: rate * 1.08 } }]);
    return;
  }
  const dmDevice = { name: settings.voiceName, pitch: 0.85, rate };
  if (!useEleven) {
    queueParts([{ text: cleanForSpeech(text), role: 'dm', device: dmDevice }]);
    return;
  }
  // Words in quotes: the scene's monster speaks them, otherwise a townsfolk voice
  // (your Merchants collection or the pick in Settings) if there is one.
  const monster = options.monster || null;
  const townsfolk = monster ? '' : elevenTownsfolkVoice(settings);
  const pieces = monster || townsfolk ? splitQuotes(String(text)) : [{ text: String(text), quote: false }];
  const parts = [];
  for (const piece of pieces) {
    const clean = cleanForSpeech(piece.text);
    if (!clean || !/[\p{L}\p{N}]/u.test(clean)) continue;
    if (piece.quote) {
      parts.push(monster
        ? { text: clean, role: 'monster', elevenVoice: elevenMonsterVoice(monster, settings), device: { name: settings.voiceName, pitch: 0.6, rate } }
        : { text: clean, role: 'hero', elevenVoice: townsfolk, device: dmDevice });
    } else {
      // Longer pieces mean fewer calls and smoother reading.
      chunkSentences(clean, 450).forEach(c => parts.push({ text: c, role: 'dm', elevenVoice: elevenDmVoice(settings), device: dmDevice }));
    }
  }
  queueParts(parts);
}

// ---- Each hero's own voice ------------------------------------------------------
//
// A hero's voice is saved with the hero as { provider, name, pitch, eleven }.
//   name    one of the iPad's built-in voices ('' = the narrator's voice), used
//           when ElevenLabs isn't set up or can't be reached.
//   pitch   'low', 'normal' or 'high' (iPad voice only).
//   eleven  an ElevenLabs voice id ('' = picked automatically, see eleven.js).

const VOICE_PITCHES = { low: 0.7, normal: 1, high: 1.35 };

function heroVoice(hero) {
  const v = hero?.voice || {};
  return {
    provider: v.provider || 'device',
    name: v.name || '',
    pitch: VOICE_PITCHES[v.pitch] ? v.pitch : 'normal',
    eleven: typeof v.eleven === 'string' ? v.eleven : '',
  };
}

// Speak a line as a hero. Unlike speak(), this doesn't interrupt anyone:
// the line waits its turn after whatever is being read.
function speakAs(hero, text) {
  const settings = loadSettings();
  if (!settings.voiceOn || !text) return;
  const v = heroVoice(hero);
  queueParts([{
    text: cleanForSpeech(text),
    role: 'hero',
    elevenVoice: elevenActive(settings) ? elevenHeroVoice(hero, settings) : null,
    device: { name: v.name || settings.voiceName, pitch: VOICE_PITCHES[v.pitch], rate: Number(settings.voiceRate) || 0.95 },
  }]);
}
