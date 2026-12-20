// eleven.js — lifelike voices from ElevenLabs (elevenlabs.io).
//
// The iPad asks ElevenLabs to turn a line of text into an MP3, then plays it.
// It needs the player's own ElevenLabs API key, typed into ⚙️ Settings and kept
// only in this browser's localStorage (never in backups, never in the repo).
//
// Who sounds like whom:
//   Dungeon Master  one voice chosen in Settings (George by default), always the same.
//   Pip the owl     its own voice, also chosen in Settings.
//   Heroes          each hero gets a different voice automatically; change it on the
//                   hero's sheet (it's saved with the hero).
//   Monsters        no setup: each monster type has a small pool of voices, and a
//                   monster always gets the same one. Lines in quotes inside the
//                   Dungeon Master's story are read in the monster's voice when a
//                   monster is in the scene.
//
// Every clip is saved on the iPad (the browser's Cache Storage), so a line that has
// been heard before plays again without spending credits.
// If there's no key, a call fails or the credits run out, voice.js falls back to
// the iPad's built-in speech and a message says why.

const ELEVEN_API = 'https://api.elevenlabs.io/v1/text-to-speech/';
// Flash is ElevenLabs' fastest, cheapest model: good for reading along at the table.
const ELEVEN_MODEL = 'eleven_flash_v2_5';
const ELEVEN_FORMAT = 'mp3_44100_64';
const ELEVEN_CACHE = 'first-quest-voices-v1';
const ELEVEN_CACHE_MAX = 400; // clips kept on the iPad before the oldest are dropped

// ElevenLabs' default voices (available on every account, free plan included).
const ELEVEN_VOICES = [
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George',    about: 'British, warm' },
  { id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel',    about: 'British, authoritative' },
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian',     about: 'American, deep' },
  { id: 'N2lVS1w4EtoT3dr4eOWO', name: 'Callum',    about: 'Transatlantic, intense' },
  { id: 'pqHfZKP75CvOlQylNhV4', name: 'Bill',      about: 'American, trustworthy' },
  { id: 'IKne3meq5aSn9XLyUdCD', name: 'Charlie',   about: 'Australian, natural' },
  { id: 'cjVigY5qzO86Huf0OWal', name: 'Eric',      about: 'American, friendly' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam',      about: 'American, articulate' },
  { id: 'bIHbv24MWmeRgasZH58o', name: 'Will',      about: 'American, friendly' },
  { id: 'iP95p4xoKVk53GoZ742B', name: 'Chris',     about: 'American, casual' },
  { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice',     about: 'British, confident' },
  { id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily',      about: 'British, warm' },
  { id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda',   about: 'American, friendly' },
  { id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica',   about: 'American, expressive' },
  { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura',     about: 'American, upbeat' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah',     about: 'American, soft' },
  { id: 'XB0fDUnXU5powFXDhCwa', name: 'Charlotte', about: 'Swedish, sultry' },
];
const EV = Object.fromEntries(ELEVEN_VOICES.map(v => [v.name, v.id]));

const ELEVEN_DEFAULT_DM = EV.George;
const ELEVEN_DEFAULT_PIP = EV.Laura;

// Heroes take turns through this list, so each hero in the party sounds different.
const ELEVEN_HERO_POOL = [EV.Eric, EV.Matilda, EV.Will, EV.Jessica, EV.Liam, EV.Alice, EV.Chris, EV.Sarah, EV.Bill, EV.Lily];

// Monster voices by type. A monster not listed here gets one from `other`.
const ELEVEN_MONSTER_POOLS = {
  brute:     [EV.Brian, EV.Bill],          // golems, guardians, zombies, machines
  trickster: [EV.Charlie, EV.Callum],      // goblins, gnomes, pirates, little pests
  sinister:  [EV.Callum, EV.Charlotte],    // assassins, devils, sirens
  dragon:    [EV.Daniel, EV.Brian],
  fey:       [EV.Lily, EV.Charlotte],      // druids and forest spirits
  other:     [EV.Brian, EV.Charlie, EV.Callum, EV.Charlotte, EV.Daniel],
};
const ELEVEN_MONSTER_KIND = {
  beerGolem: 'brute', clockworkGolem: 'brute', forestGuardian: 'brute', zombie: 'brute',
  zombieRats: 'brute', sporeZombies: 'brute', stitched: 'brute', automaton: 'brute', mechanus: 'brute',
  goblinBomber: 'trickster', goblinShaman: 'trickster', catBandit: 'trickster', forestGnome: 'trickster',
  deepGnome: 'trickster', turtlePirate: 'trickster', hellPug: 'trickster', ratmancer: 'trickster',
  lizardAssassin: 'sinister', tiefling: 'sinister', siren: 'sinister', erinyes: 'sinister',
  wyrmling: 'dragon', clockDragon: 'dragon', dragon: 'dragon',
  shroomDruid: 'fey',
};

// How each kind of speaker performs (ElevenLabs voice settings).
const ELEVEN_STYLE = {
  dm:      { stability: 0.55, similarity_boost: 0.75, style: 0.25 },
  pip:     { stability: 0.45, similarity_boost: 0.75, style: 0.4 },
  hero:    { stability: 0.5,  similarity_boost: 0.75, style: 0.35 },
  monster: { stability: 0.3,  similarity_boost: 0.75, style: 0.6 },
};

const eleven = {
  ctx: null,        // Web Audio player (unlocked by the first tap)
  source: null,     // the clip playing now
  stopPlaying: null,
  down: '',         // set when ElevenLabs can't be used until Settings change (bad key, no credits)
  lastWarned: 0,
  memory: new Map(), // clips heard this session, already decoded
};

function elevenVoiceName(id) {
  return ELEVEN_VOICES.find(v => v.id === id)?.name || 'a custom voice';
}

function hashString(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return h;
}

// ---- Is ElevenLabs on? -------------------------------------------------------------

function audioContextClass() { return window.AudioContext || window.webkitAudioContext || null; }

// Key typed in and the switch on (used to decide what the hero sheet shows).
function elevenConfigured(settings = loadSettings()) {
  return !!(settings.elevenKey && settings.elevenOn && audioContextClass());
}

// Configured, voice on, and not switched off by an error this session.
function elevenActive(settings = loadSettings()) {
  return settings.voiceOn && elevenConfigured(settings) && !eleven.down;
}

// Called after Settings are saved: a new key gets a fresh chance.
function elevenReset() { eleven.down = ''; }

// ---- Who gets which voice ----------------------------------------------------------

function elevenDmVoice(settings = loadSettings()) { return settings.elevenDm || ELEVEN_DEFAULT_DM; }
function elevenPipVoice(settings = loadSettings()) { return settings.elevenPip || ELEVEN_DEFAULT_PIP; }

// A hero's automatic voice. Heroes in the party take the pool in turn by seat,
// skipping the narrator's and Pip's voices. If a voice someone picked on their
// sheet would clash, the next free one is used, so nobody else's voice shifts.
function elevenAutoHeroVoice(hero, settings = loadSettings()) {
  const reserved = new Set([elevenDmVoice(settings), elevenPipVoice(settings)]);
  const pool = ELEVEN_HERO_POOL.filter(id => !reserved.has(id));
  const party = (typeof game !== 'undefined' && game && game.party) || [];
  const seat = party.findIndex(h => h === hero || (hero.id && (h.id === hero.id || h.rosterId === hero.id)));
  if (seat < 0) return pool[hashString(hero.id || hero.name) % pool.length];
  const picked = new Set(party.filter(h => h !== party[seat] && h.voice?.eleven).map(h => h.voice.eleven));
  for (let step = 0; step < pool.length; step++) {
    const id = pool[(seat + step) % pool.length];
    if (!picked.has(id)) return id;
  }
  return pool[seat % pool.length];
}

function elevenHeroVoice(hero, settings = loadSettings()) {
  return hero?.voice?.eleven || elevenAutoHeroVoice(hero || {}, settings);
}

function elevenMonsterVoice(monsterId, settings = loadSettings()) {
  const pool = ELEVEN_MONSTER_POOLS[ELEVEN_MONSTER_KIND[monsterId]] || ELEVEN_MONSTER_POOLS.other;
  const dm = elevenDmVoice(settings);
  const choices = pool.filter(id => id !== dm);
  const list = choices.length ? choices : ELEVEN_MONSTER_POOLS.other.filter(id => id !== dm);
  return list[hashString(monsterId) % list.length];
}

// ---- Sound on the iPad -------------------------------------------------------------

// Call on every tap: iPad Safari only lets a page make sound after a tap, and can
// pause the player again when the iPad sleeps.
function elevenUnlock() {
  const AC = audioContextClass();
  if (!AC) return;
  try {
    // Play through the speaker even when the iPad is in Silent mode (iPadOS 17+).
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    if (!eleven.ctx) eleven.ctx = new AC();
    if (eleven.ctx.state === 'suspended') eleven.ctx.resume();
    const blank = eleven.ctx.createBuffer(1, 1, 22050);
    const s = eleven.ctx.createBufferSource();
    s.buffer = blank;
    s.connect(eleven.ctx.destination);
    s.start(0);
  } catch (e) { /* no Web Audio: the iPad voices still work */ }
}

function elevenStop() {
  if (eleven.stopPlaying) eleven.stopPlaying();
}

function decodeClip(bytes) {
  // The callback form works on older iPads as well as new ones.
  return new Promise((resolve, reject) => eleven.ctx.decodeAudioData(bytes.slice(0), resolve, reject));
}

// Play a decoded clip. Resolves when it ends or is stopped.
function elevenPlay(buffer) {
  return new Promise(resolve => {
    if (!eleven.ctx) eleven.ctx = new (audioContextClass())();
    if (eleven.ctx.state === 'suspended') eleven.ctx.resume();
    const s = eleven.ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(eleven.ctx.destination);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (eleven.source === s) { eleven.source = null; eleven.stopPlaying = null; }
      resolve();
    };
    s.onended = finish;
    eleven.source = s;
    eleven.stopPlaying = () => { try { s.stop(); } catch (e) { /* already stopped */ } finish(); };
    s.start(0);
  });
}

// ---- Making clips (and remembering them) -------------------------------------------

class ElevenError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

async function clipCacheKey(voiceId, settings, text) {
  const raw = JSON.stringify([ELEVEN_MODEL, ELEVEN_FORMAT, voiceId, settings, text]);
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return String(hashString(raw)) + '-' + raw.length;
  }
}

async function openClipCache() {
  try { return 'caches' in window ? await caches.open(ELEVEN_CACHE) : null; } catch (e) { return null; }
}

async function trimClipCache(cache) {
  try {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - ELEVEN_CACHE_MAX; i++) await cache.delete(keys[i]);
  } catch (e) { /* not important */ }
}

// Turn an ElevenLabs error reply into a plain reason. Never includes the key.
async function elevenFailure(res) {
  let status = '';
  try {
    const body = await res.json();
    status = String(body?.detail?.status || body?.detail?.code || '').toLowerCase();
  } catch (e) { /* no JSON */ }
  if (status.includes('quota') || res.status === 402) return new ElevenError('credits', 'ElevenLabs is out of credits for this month');
  if (status.includes('permission')) return new ElevenError('key', 'this ElevenLabs key isn\'t allowed to make speech (turn on the Text to Speech permission)');
  if (res.status === 401 || res.status === 403) return new ElevenError('key', 'ElevenLabs didn\'t accept the API key');
  if (res.status === 429) return new ElevenError('busy', 'ElevenLabs is busy right now');
  if (status.includes('voice')) return new ElevenError('voice', 'ElevenLabs couldn\'t find that voice');
  return new ElevenError('other', `ElevenLabs had a problem (error ${res.status})`);
}

// Get a clip for `text` in `voiceId`: from this session, from the iPad's cache,
// or (only if it's new) from ElevenLabs. Returns a decoded AudioBuffer.
async function elevenClip(text, voiceId, role) {
  const settings = loadSettings();
  if (!settings.elevenKey) throw new ElevenError('key', 'there\'s no ElevenLabs key in Settings');
  if (!eleven.ctx) eleven.ctx = new (audioContextClass())();
  const voiceSettings = { ...(ELEVEN_STYLE[role] || ELEVEN_STYLE.dm), speed: Math.max(0.7, Math.min(1.2, Number(settings.voiceRate) || 1)) };
  const key = await clipCacheKey(voiceId, voiceSettings, text);
  if (eleven.memory.has(key)) return eleven.memory.get(key);

  const cache = await openClipCache();
  const url = `https://first-quest.local/voice/${key}.mp3`;
  let bytes = null;
  if (cache) {
    try { const hit = await cache.match(url); if (hit) bytes = await hit.arrayBuffer(); } catch (e) { /* miss */ }
  }
  if (!bytes) {
    let res;
    try {
      res = await fetch(`${ELEVEN_API}${encodeURIComponent(voiceId)}?output_format=${ELEVEN_FORMAT}`, {
        method: 'POST',
        headers: { 'xi-api-key': settings.elevenKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: ELEVEN_MODEL, voice_settings: voiceSettings }),
      });
    } catch (e) {
      throw new ElevenError('network', 'the iPad couldn\'t reach ElevenLabs (check the Wi-Fi)');
    }
    if (!res.ok) throw await elevenFailure(res);
    bytes = await res.arrayBuffer();
    if (cache) {
      try {
        await cache.put(url, new Response(bytes.slice(0), { headers: { 'Content-Type': 'audio/mpeg' } }));
        trimClipCache(cache);
      } catch (e) { /* storage full: play on without saving */ }
    }
  }
  const buffer = await decodeClip(bytes);
  if (eleven.memory.size > 60) eleven.memory.delete(eleven.memory.keys().next().value);
  eleven.memory.set(key, buffer);
  return buffer;
}

// Something went wrong: say so (not too often) and, for problems that won't fix
// themselves, use the iPad's voices until Settings are changed.
function elevenFailed(err) {
  const kind = err?.kind || 'other';
  const reason = err instanceof ElevenError ? err.message : 'ElevenLabs couldn\'t play that line';
  console.warn('ElevenLabs voice fell back to the iPad voice:', kind);
  if (kind === 'key' || kind === 'credits') {
    if (eleven.down) return;
    eleven.down = kind;
    if (typeof toast === 'function') toast(`🔊 ${capitalise(reason)}, so the iPad's own voices are reading for now. Check ⚙️ Settings.`);
    return;
  }
  if (Date.now() - eleven.lastWarned < 60000) return;
  eleven.lastWarned = Date.now();
  if (typeof toast === 'function') toast(`🔊 ${capitalise(reason)}, so the iPad's voice read that line.`);
}

function capitalise(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

// Number of clips saved on this iPad (shown in Settings).
async function elevenCacheCount() {
  const cache = await openClipCache();
  if (!cache) return 0;
  try { return (await cache.keys()).length; } catch (e) { return 0; }
}

async function elevenClearCache() {
  eleven.memory.clear();
  try { if ('caches' in window) await caches.delete(ELEVEN_CACHE); } catch (e) { /* ignore */ }
}
