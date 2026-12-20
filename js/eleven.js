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

// ---- Your own ElevenLabs voices ---------------------------------------------------
//
// "Load my voices" in Settings reads the voices saved in the player's ElevenLabs
// account (needs the key's Voices: Read permission). Collections whose title has
// "AIDM" in it become their own groups in every voice list. A collection's title
// can also give it a job:
//   ...DM / Narrator...            the Dungeon Master's voice (its first voice)
//   ...Pip / Owl / Mentor...       Pip's voice
//   ...Hero / Character / Player... the pool heroes get voices from automatically
//   ...Monster / Villain / Creature / Enemy... the pool monsters get voices from
//   ...Merchants / Townsfolk / NPCs...  the voice for quoted speech when no monster
//                                  is in the scene (shopkeepers, guards, villagers)
// Without AIDM collections, all the account's own (non-default) voices are loaded.
// Only names, ids and free preview links are kept here; never the key.

const ELEVEN_LIBRARY_KEY = 'firstQuest.elevenVoices.v1';
const ELEVEN_ROLE_WORDS = {
  dm: /\b(dm|narrat\w*|dungeon ?master|storyteller)\b/i,
  pip: /\b(pip|owl|mentor)\b/i,
  hero: /\b(heroe?s?|characters?|players?|party|pcs?)\b/i,
  monster: /\b(monsters?|villains?|creatures?|enem(y|ies)|baddies)\b/i,
  townsfolk: /\b(merchants?|shop\w*|townsfolk|towns?people|villagers?|npcs?|innkeepers?)\b/i,
};

function elevenLibrary() {
  try { return JSON.parse(localStorage.getItem(ELEVEN_LIBRARY_KEY)) || null; } catch (e) { return null; }
}

// Every voice group to show in a picker: your collections first, then the defaults.
function elevenVoiceGroups() {
  const lib = elevenLibrary();
  const loaded = lib?.defaults || [];
  const previews = Object.fromEntries(loaded.map(v => [v.id, v.preview]));
  const defaults = ELEVEN_VOICES.map(v => ({ ...v, preview: previews[v.id] || '' }));
  // Every other voice ElevenLabs makes itself (newer and older "legacy" ones), once loaded.
  const more = loaded.filter(v => v.name && !ELEVEN_VOICES.some(d => d.id === v.id));
  const groups = [...(lib?.groups || []).filter(g => g.voices?.length), { title: 'ElevenLabs defaults', voices: defaults }];
  if (more.length) groups.push({ title: 'More ElevenLabs voices', voices: more });
  return groups;
}

function elevenFindVoice(id) {
  for (const g of elevenVoiceGroups()) {
    const v = g.voices.find(x => x.id === id);
    if (v) return v;
  }
  return null;
}

function elevenVoiceName(id) {
  return elevenFindVoice(id)?.name || 'a custom voice';
}

// Voice ids from the first loaded collection whose title gives it this job.
function elevenRolePool(role) {
  const group = (elevenLibrary()?.groups || []).find(g => ELEVEN_ROLE_WORDS[role].test(g.title.replace(/aidm/ig, ' ')) && g.voices?.length);
  return group ? group.voices.map(v => v.id) : [];
}

// <option>s for a voice <select>, grouped. `auto` adds an "Automatic (Name)" choice.
function elevenVoiceOptions(current, auto) {
  const escape = typeof esc === 'function' ? esc : x => String(x);
  const known = elevenVoiceGroups().some(g => g.voices.some(v => v.id === current));
  let html = auto ? `<option value="" ${current ? '' : 'selected'}>Automatic (${escape(elevenVoiceName(auto))})</option>` : '';
  if (current && !known) html += `<option value="${escape(current)}" selected>A voice not loaded on this iPad</option>`;
  for (const g of elevenVoiceGroups()) {
    html += `<optgroup label="${escape(g.title)}">` + g.voices.map(v =>
      `<option value="${escape(v.id)}" ${v.id === current ? 'selected' : ''}>${escape(v.name)}${v.about ? ` (${escape(v.about)})` : ''}</option>`).join('') + '</optgroup>';
  }
  return html;
}

async function elevenGet(path) {
  const key = loadSettings().elevenKey;
  if (!key) throw new ElevenError('key', 'there\'s no ElevenLabs key in Settings');
  let res;
  try {
    const stop = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = stop ? setTimeout(() => stop.abort(), 20000) : null;
    try {
      res = await fetch('https://api.elevenlabs.io' + path, { headers: { 'xi-api-key': key, Accept: 'application/json' }, signal: stop?.signal });
    } finally { clearTimeout(timer); }
  } catch (e) {
    throw new ElevenError('network', e?.name === 'AbortError' ? 'ElevenLabs took too long to answer' : 'this device couldn\'t reach ElevenLabs (check the internet connection)');
  }
  if (!res.ok) throw await elevenFailure(res, 'read your voices (turn on Voices: Read for the key in ElevenLabs)');
  return res.json();
}

function voiceAbout(v) {
  const l = v.labels || {};
  const bits = [l.gender, l.accent, l.descriptive || l.description, l.age].filter(x => x && typeof x === 'string');
  return bits.slice(0, 3).join(', ').replace(/_/g, ' ');
}

async function listElevenVoices(query) {
  const voices = [];
  let token = '';
  for (let page = 0; page < 5; page++) {
    const data = await elevenGet(`/v2/voices?page_size=100&sort=name&sort_direction=asc&include_total_count=false&${query}${token ? '&next_page_token=' + encodeURIComponent(token) : ''}`);
    (data.voices || []).forEach(v => v.voice_id && voices.push({ id: String(v.voice_id), name: String(v.name || 'Unnamed voice').slice(0, 60), about: voiceAbout(v), preview: typeof v.preview_url === 'string' && /^https:\/\//.test(v.preview_url) ? v.preview_url : '' }));
    if (!data.has_more || !data.next_page_token) break;
    token = data.next_page_token;
  }
  return voices;
}

// Load the account's voices into this iPad. Returns { groups, voices }.
async function elevenLoadVoices() {
  const data = await elevenGet('/v1/voices/collections');
  const aidm = (data.collections || []).filter(c => c && c.collection_id && /aidm/i.test(c.title || ''));
  const groups = [];
  for (const c of aidm) {
    groups.push({ title: String(c.title).slice(0, 60), voices: await listElevenVoices('collection_id=' + encodeURIComponent(c.collection_id)) });
  }
  if (!groups.some(g => g.voices.length)) {
    groups.length = 0;
    groups.push({ title: 'My voices', voices: await listElevenVoices('voice_type=non-default') });
  }
  // All of ElevenLabs' own voices, including older "legacy" ones (Rachel, Adam...).
  let defaults = [];
  try { defaults = await listElevenVoices('voice_type=default'); } catch (e) { /* a bonus */ }
  try {
    const old = await elevenGet('/v1/voices?show_legacy=true');
    (old.voices || []).filter(v => v && v.voice_id && v.category === 'premade' && !defaults.some(d => d.id === v.voice_id)).forEach(v => defaults.push({
      id: String(v.voice_id), name: String(v.name || 'Unnamed voice').slice(0, 60), about: voiceAbout(v),
      preview: typeof v.preview_url === 'string' && /^https:\/\//.test(v.preview_url) ? v.preview_url : '',
    }));
  } catch (e) { /* the defaults above are plenty */ }
  defaults.sort((a, b) => a.name.localeCompare(b.name));
  const lib = { loadedAt: Date.now(), groups, defaults };
  try { localStorage.setItem(ELEVEN_LIBRARY_KEY, JSON.stringify(lib)); } catch (e) { /* storage full */ }
  return { groups: groups.length, voices: groups.reduce((n, g) => n + g.voices.length, 0), aidm: aidm.length };
}

// Hear a voice: its free ElevenLabs preview clip when there is one (no credits),
// otherwise a short line made with it (a few credits, then saved).
async function elevenHear(voiceId, role, line) {
  stopSpeaking();
  const v = elevenFindVoice(voiceId);
  if (v?.preview) {
    const audio = new Audio(v.preview);
    eleven.preview = audio;
    await audio.play();
    return;
  }
  const clip = await elevenClip(line || 'Hear me, adventurers! Danger stirs, and only you can stop it.', voiceId, role);
  await elevenPlay(clip);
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

// Quoted speech when no monster is in the scene. '' = the DM reads it.
function elevenTownsfolkVoice(settings = loadSettings()) {
  if (settings.elevenTownsfolk === 'dm') return '';
  return settings.elevenTownsfolk || elevenRolePool('townsfolk')[0] || '';
}

function elevenDmVoice(settings = loadSettings()) { return settings.elevenDm || elevenRolePool('dm')[0] || ELEVEN_DEFAULT_DM; }
function elevenPipVoice(settings = loadSettings()) { return settings.elevenPip || elevenRolePool('pip')[0] || ELEVEN_DEFAULT_PIP; }

// A hero's automatic voice. Heroes in the party take the pool in turn by seat,
// skipping the narrator's and Pip's voices. If a voice someone picked on their
// sheet would clash, the next free one is used, so nobody else's voice shifts.
function elevenAutoHeroVoice(hero, settings = loadSettings()) {
  const reserved = new Set([elevenDmVoice(settings), elevenPipVoice(settings)]);
  // Your Heroes collection first; if the party is bigger, the built-in voices top it up.
  const mine = elevenRolePool('hero').filter(id => !reserved.has(id));
  const party0 = (typeof game !== 'undefined' && game && game.party) || [];
  const extra = ELEVEN_HERO_POOL.filter(id => !reserved.has(id) && !mine.includes(id));
  const pool = mine.length >= Math.max(party0.length, 1) ? mine : [...mine, ...extra];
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

const ELEVEN_MONSTER_KINDS = [
  ['brute', 'Brutes', 'golems, guardians, zombies, machines'],
  ['trickster', 'Tricksters', 'goblins, gnomes, pirates, pests'],
  ['sinister', 'Sinister ones', 'assassins, devils, sirens'],
  ['dragon', 'Dragons', 'wyrmlings and great dragons'],
  ['fey', 'Fey and druids', 'forest spirits'],
];

function elevenMonsterKind(monsterId) {
  return ELEVEN_MONSTER_KIND[monsterId] || 'other';
}

// A monster's voice: the one picked for its type in Settings, otherwise one from
// your Monster collection (each type gets its own), otherwise the built-in pools.
function elevenMonsterVoice(monsterId, settings = loadSettings()) {
  const kind = elevenMonsterKind(monsterId);
  const chosen = (settings.elevenMonsters || {})[kind];
  if (chosen) return chosen;
  const dm = elevenDmVoice(settings);
  const mine = elevenRolePool('monster').filter(id => id !== dm);
  if (mine.length) {
    const k = ELEVEN_MONSTER_KINDS.findIndex(x => x[0] === kind);
    return mine[(k >= 0 ? k : hashString(monsterId)) % mine.length];
  }
  const pool = ELEVEN_MONSTER_POOLS[kind] || ELEVEN_MONSTER_POOLS.other;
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
  if (eleven.preview) { try { eleven.preview.pause(); } catch (e) { /* ignore */ } eleven.preview = null; }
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
async function elevenFailure(res, wanted = 'make speech (turn on the Text to Speech permission)') {
  let status = '';
  try {
    const body = await res.json();
    status = String(body?.detail?.status || body?.detail?.code || '').toLowerCase();
  } catch (e) { /* no JSON */ }
  if (status.includes('quota') || res.status === 402) return new ElevenError('credits', 'ElevenLabs is out of credits for this month');
  if (status.includes('permission')) return new ElevenError('permission', `this ElevenLabs key isn't allowed to ${wanted}`);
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
  if (kind === 'key' || kind === 'credits' || kind === 'permission') {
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
