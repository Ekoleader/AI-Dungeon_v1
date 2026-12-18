// cloud.js — keep your D&D book photos, maps and Claude's notes in YOUR Google Drive,
// locked with a passphrase, so any iPad can play them without photographing again.
//
// How it works:
//   1. You make a free "Google Cloud project" once and paste its Client ID here
//      (see the steps in 📚 My books → ☁️ Google Drive). The Client ID is not a secret.
//   2. You pick a passphrase. The iPad turns it into a key (PBKDF2, 600,000 rounds)
//      and locks every book and page with AES-256-GCM BEFORE it leaves the iPad.
//      Google only ever stores scrambled bytes. The passphrase is never saved.
//   3. Files go in Drive's hidden "app data" folder. Only this app can see it, and
//      the app can't see anything else in your Drive (scope: drive.appdata).
//   4. On another iPad, paste the same Client ID, type the same passphrase, tap Sync.
//
// If you forget the passphrase, the Drive copy can't be unlocked by anyone.
// Your photos on each iPad are still fine.

// The Client ID of the "AIDM-First-Quest" Google Cloud project. It's public by design
// (it only works from https://ekoleader.github.io), so it's fine in the code. A
// different one pasted in the ☁️ panel is kept in localStorage and wins.
// NEVER put a client SECRET here.
const CLOUD_DEFAULT_CLIENT = '971241868250-4ddeb1d0ov46auj8i6aeih2ouq7qfj37.apps.googleusercontent.com';
const CLOUD_CLIENT_KEY = 'firstQuest.cloud.clientId';
const CLOUD_TOMBS_KEY = 'firstQuest.cloud.deleted';    // things deleted here, not yet told to Drive
const CLOUD_LAST_KEY = 'firstQuest.cloud.lastSync';
const CLOUD_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const CLOUD_META_NAME = 'firstquest-keycheck.json';
const CLOUD_CHECK_TEXT = 'first-quest-unlocked';
const CLOUD_ITERATIONS = 600000;
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

const cloud = {
  token: null,        // Google access token (memory only, lasts about an hour)
  tokenUntil: 0,
  key: null,          // the AES key made from your passphrase (memory only, can't be read out)
  pass: '',           // passphrase waiting for the Google sign-in to finish
  syncing: false,
  again: false,       // something changed during a sync: run once more
  progress: '',
  tokenClient: null,
  gisLoading: null,
  timer: null,
};

function cloudClientId() { return (localStorage.getItem(CLOUD_CLIENT_KEY) || '').trim() || CLOUD_DEFAULT_CLIENT; }
function cloudSignedIn() { return !!cloud.token && Date.now() < cloud.tokenUntil - 60000; }
function cloudReady() { return cloudSignedIn() && !!cloud.key; }
function cloudLastSync() { return Number(localStorage.getItem(CLOUD_LAST_KEY)) || 0; }

// ---- Remembering deletes until Drive hears about them ---------------------------------

function cloudTombs() { try { return JSON.parse(localStorage.getItem(CLOUD_TOMBS_KEY)) || {}; } catch (e) { return {}; } }
function setCloudTombs(t) { try { localStorage.setItem(CLOUD_TOMBS_KEY, JSON.stringify(t)); } catch (e) { /* ignore */ } }

// books.js calls these when you change or delete a book or page.
function cloudForget(kind, id) {
  if (!cloudClientId()) return;
  const t = cloudTombs();
  t[`${kind}-${id}`] = Date.now();
  setCloudTombs(t);
  cloudChanged();
}
function cloudChanged() {
  if (!cloudReady()) return;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(() => cloudSync(), 4000);
}

// ---- Locking and unlocking (WebCrypto) ------------------------------------------------

const b64 = {
  from(bytes) { let s = ''; const a = new Uint8Array(bytes); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); },
  to(text) { return Uint8Array.from(atob(text), c => c.charCodeAt(0)); },
};

async function cloudDeriveKey(passphrase, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// The file name goes in as "extra data", so a locked page can't be swapped for another.
async function cloudLock(bytes, label) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(label) }, cloud.key, bytes);
  return new Blob([iv, ct], { type: 'application/octet-stream' });
}
async function cloudUnlock(buffer, label, key) {
  const all = new Uint8Array(buffer);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12), additionalData: new TextEncoder().encode(label) }, key || cloud.key, all.slice(12));
}

// A book or page → one lump of bytes: [header length][header JSON][pictures...]
async function cloudPack(record) {
  const header = {}, blobs = [];
  for (const [k, v] of Object.entries(record)) {
    if (v instanceof Blob) { header[k] = { $blob: blobs.length, type: v.type, size: v.size }; blobs.push(v); }
    else header[k] = v;
  }
  const json = new TextEncoder().encode(JSON.stringify(header));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, json.length, true);
  return new Blob([len, json, ...blobs]).arrayBuffer();
}
function cloudUnpack(buffer) {
  const view = new DataView(buffer);
  const n = view.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  let at = 4 + n;
  const record = {};
  const blobKeys = Object.keys(header).filter(k => header[k] && typeof header[k] === 'object' && '$blob' in header[k])
    .sort((a, b) => header[a].$blob - header[b].$blob);
  for (const [k, v] of Object.entries(header)) if (!blobKeys.includes(k)) record[k] = v;
  for (const k of blobKeys) {
    const { type, size } = header[k];
    record[k] = new Blob([buffer.slice(at, at + size)], { type });
    at += size;
  }
  return record;
}

// ---- Google sign-in (Google Identity Services) -----------------------------------------

function cloudLoadGoogle() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if (cloud.gisLoading) return cloud.gisLoading;
  cloud.gisLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { cloud.gisLoading = null; reject(new Error('Couldn\'t reach Google. Check the internet.')); };
    document.head.appendChild(s);
  });
  return cloud.gisLoading;
}

function cloudTokenClient() {
  if (cloud.tokenClient) return cloud.tokenClient;
  cloud.tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: cloudClientId(),
    scope: CLOUD_SCOPE,
    callback: resp => {
      if (resp.error || !resp.access_token) { cloud.pass = ''; toast('Google sign-in didn\'t finish.'); return; }
      if (google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(resp, CLOUD_SCOPE)) {
        cloud.pass = ''; toast('Please tick the box that lets First Quest use its own Drive folder.'); return;
      }
      cloud.token = resp.access_token;
      cloud.tokenUntil = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
      cloudStart();
    },
    error_callback: () => { cloud.pass = ''; toast('The Google window was closed or blocked.'); },
  });
  return cloud.tokenClient;
}

// Sync button. Safari only allows the Google pop-up straight after a tap,
// so we ask for it right here, before anything slow happens.
function cloudSyncTap() {
  if (!cloudClientId()) { toast('Paste your Google Client ID first.'); return; }
  if (cloud.syncing) { toast('Already syncing...'); return; }
  if (!cloud.key) {
    const field = document.getElementById('cloud-pass');
    cloud.pass = field ? field.value : '';
    if (cloud.pass.length < 8) { cloud.pass = ''; toast('Type your passphrase (8 characters or more).'); return; }
    if (field) field.value = '';
  }
  if (cloudSignedIn()) { cloudStart(); return; }
  if (!(window.google && google.accounts && google.accounts.oauth2)) {
    cloudLoadGoogle().catch(err => toast(err.message));
    toast('Getting Google ready... tap Sync again in a moment.');
    return;
  }
  cloudTokenClient().requestAccessToken({ prompt: '' });
}

// ---- Talking to Google Drive ----------------------------------------------------------

async function drive(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { Authorization: `Bearer ${cloud.token}`, ...(options.headers || {}) } });
  if (res.status === 401) { cloud.token = null; throw new Error('Google sign-in ran out. Tap Sync again.'); }
  if (res.status === 403 && /storageQuota|quota/i.test(await res.clone().text())) throw new Error('Your Google Drive is full.');
  if (!res.ok) throw new Error(`Google Drive said no (${res.status}).`);
  return res;
}

async function driveList() {
  const files = [];
  let pageToken = '';
  do {
    const q = new URLSearchParams({ spaces: 'appDataFolder', pageSize: '1000', fields: 'nextPageToken,files(id,name,appProperties)' });
    if (pageToken) q.set('pageToken', pageToken);
    const data = await (await drive(`${DRIVE_API}/files?${q}`)).json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return files;
}

async function driveWrite(existing, name, appProperties, body) {
  const boundary = 'fq' + Math.random().toString(36).slice(2);
  const meta = existing ? { appProperties } : { name, parents: ['appDataFolder'], appProperties };
  const multipart = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
    body,
    `\r\n--${boundary}--`,
  ]);
  const url = existing ? `${DRIVE_UPLOAD}/files/${existing.id}?uploadType=multipart&fields=id,name,appProperties`
    : `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,appProperties`;
  return (await drive(url, { method: existing ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart })).json();
}

async function driveRead(file) {
  return (await drive(`${DRIVE_API}/files/${file.id}?alt=media`)).arrayBuffer();
}

// ---- The passphrase check file ----------------------------------------------------------

// Drive keeps one small file with the "salt" (random bytes that make your key unique)
// and a locked test phrase, so a wrong passphrase is caught before anything is touched.
async function cloudUnlockWith(passphrase, files) {
  const metaFile = files.find(f => f.name === CLOUD_META_NAME);
  if (!metaFile) return false;
  const meta = JSON.parse(new TextDecoder().decode(await driveRead(metaFile)));
  const key = await cloudDeriveKey(passphrase, b64.to(meta.salt), meta.iterations);
  try {
    const plain = await cloudUnlock(b64.to(meta.check), CLOUD_META_NAME, key);
    if (new TextDecoder().decode(plain) !== CLOUD_CHECK_TEXT) throw new Error('bad');
  } catch (e) {
    throw new Error('That passphrase doesn\'t match the one used for this Google Drive.');
  }
  cloud.key = key;
  return true;
}

async function cloudCreateMeta(passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  cloud.key = await cloudDeriveKey(passphrase, salt, CLOUD_ITERATIONS);
  const check = await (await cloudLock(new TextEncoder().encode(CLOUD_CHECK_TEXT), CLOUD_META_NAME)).arrayBuffer();
  const meta = { v: 1, kdf: 'PBKDF2-SHA256', iterations: CLOUD_ITERATIONS, salt: b64.from(salt), check: b64.from(check) };
  await driveWrite(null, CLOUD_META_NAME, { k: 'meta' }, new Blob([JSON.stringify(meta)], { type: 'application/json' }));
}

// After sign-in: unlock (or set up) the passphrase, then sync.
async function cloudStart() {
  if (cloud.key) { cloudSync(); return; }
  const pass = cloud.pass;
  cloud.pass = '';
  cloud.syncing = true; cloud.progress = 'Checking the passphrase...'; cloudRender();
  try {
    const files = await driveList();
    const found = await cloudUnlockWith(pass, files);
    cloud.syncing = false;
    if (!found) { cloudConfirmNewPassphrase(pass); return; }
  } catch (err) {
    cloud.syncing = false; cloud.progress = '';
    toast(err.message); cloudRender();
    return;
  }
  cloudSync();
}

// First iPad ever: make sure the passphrase was typed right before locking anything with it.
function cloudConfirmNewPassphrase(pass) {
  cloud.pendingNew = pass;
  cloud.progress = ''; cloudRender();
  openModal(`
    <h3>${gicon('lock','h-icon')} Make your passphrase</h3>
    <p>This is the first time this Google Drive is used. Type the passphrase again to make sure it's right.</p>
    <p class="small">Write it down somewhere safe. If it's lost, nobody (not even Claude) can unlock the Drive copy.</p>
    <label>Passphrase again<input type="password" id="cloud-pass2" autocomplete="off"></label>
    <div class="button-row"><button class="big primary" data-action="cloud-confirm">${gicon('lock')} Lock and upload</button></div>`);
}

async function cloudConfirmTap() {
  const again = document.getElementById('cloud-pass2')?.value || '';
  if (again !== cloud.pendingNew) { toast('Those passphrases don\'t match. Try again.'); return; }
  const pass = cloud.pendingNew;
  cloud.pendingNew = '';
  closeModal();
  cloud.syncing = true; cloud.progress = 'Making your key...'; cloudRender();
  try { await cloudCreateMeta(pass); } catch (err) {
    cloud.key = null; cloud.syncing = false; cloud.progress = '';
    toast(err.message); cloudRender();
    return;
  }
  cloud.syncing = false;
  cloudSync();
}

// ---- Syncing ----------------------------------------------------------------------------

// Each book and page is one Drive file named "book-<id>" or "page-<id>".
// Drive notes when it was last changed (u) and whether it was deleted (d).
// The newest version wins. Deletes are kept as tiny "deleted" files so other
// iPads know to delete their copy too.
async function cloudSync() {
  if (!cloudReady()) return;
  if (cloud.syncing) { cloud.again = true; return; }
  cloud.syncing = true;
  let up = 0, down = 0, gone = 0;
  try {
    cloud.progress = 'Looking at Google Drive...'; cloudRender();
    const files = await driveList();
    const remote = {};
    for (const f of files) if (/^(book|page)-/.test(f.name)) remote[f.name] = f;

    const books = await dbAllBooks();
    const local = {};
    for (const b of books) {
      local[`book-${b.id}`] = { kind: 'book', rec: b };
      for (const p of await dbPagesFor(b.id)) local[`page-${p.id}`] = { kind: 'page', rec: p };
    }
    const tombs = cloudTombs();
    const names = new Set([...Object.keys(remote), ...Object.keys(local), ...Object.keys(tombs)]);
    const stamp = r => Number(r.updatedAt || r.addedAt || r.createdAt || 1);

    const jobs = [];
    for (const name of names) {
      const R = remote[name], L = local[name], T = tombs[name];
      const ru = R ? Number(R.appProperties?.u || 0) : 0;
      const rDeleted = R && R.appProperties?.d === '1';
      if (T && !L) {
        if (R && !rDeleted && ru <= T) jobs.push({ name, act: 'tomb', R, at: T });
        else if (R && !rDeleted && ru > T) jobs.push({ name, act: 'down', R });
        continue;
      }
      if (L && R) {
        const lu = stamp(L.rec);
        if (rDeleted) jobs.push(ru >= lu ? { name, act: 'delete-here', L } : { name, act: 'up', L, R });
        else if (lu > ru) jobs.push({ name, act: 'up', L, R });
        else if (ru > lu) jobs.push({ name, act: 'down', R });
      } else if (L) jobs.push({ name, act: 'up', L });
      else if (R && !rDeleted) jobs.push({ name, act: 'down', R });
    }
    // Books before pages, so a downloaded page always has its book.
    jobs.sort((a, b) => (a.name < b.name ? -1 : 1));

    let done = 0;
    for (const job of jobs) {
      done++;
      cloud.progress = `Syncing ${done} of ${jobs.length}...`; cloudRender();
      if (job.act === 'up') {
        const rec = job.L.rec;
        const body = await cloudLock(await cloudPack(rec), job.name);
        await driveWrite(job.R, job.name, { k: job.L.kind, u: String(stamp(rec)), d: '0' }, body);
        up++;
      } else if (job.act === 'down') {
        const rec = cloudUnpack(await cloudUnlock(await driveRead(job.R), job.name));
        if (job.name.startsWith('book-')) await dbPutBookRaw(rec); else await dbPutPageRaw(rec);
        down++;
      } else if (job.act === 'tomb') {
        await driveWrite(job.R, job.name, { k: job.R.appProperties?.k || '', u: String(job.at), d: '1' }, new Blob([]));
        gone++;
      } else if (job.act === 'delete-here') {
        if (job.name.startsWith('book-')) await dbDeleteBookRaw(job.L.rec.id); else await dbDeletePageRaw(job.L.rec.id);
        gone++;
      }
    }
    // Deletes that Drive now knows about (or never had) can be forgotten.
    const left = cloudTombs();
    for (const name of Object.keys(tombs)) if (left[name] === tombs[name]) delete left[name];
    setCloudTombs(left);
    localStorage.setItem(CLOUD_LAST_KEY, String(Date.now()));
    cloud.progress = '';
    if (up || down || gone) toast(`Synced: ${up} up, ${down} down${gone ? `, ${gone} removed` : ''}.`);
  } catch (err) {
    console.warn('Cloud sync failed', err);
    cloud.progress = '';
    toast((err.name === 'OperationError' ? 'A Drive file couldn\'t be unlocked. Was a different passphrase used?' : err.message));
  }
  cloud.syncing = false;
  if (down) await refreshLibrary(); else cloudRender();
  if (cloud.again) { cloud.again = false; cloudSync(); }
}

// ---- The ☁️ panel on the 📚 My books screen ------------------------------------------------

function cloudRender() {
  const box = document.getElementById('cloud-panel');
  if (box) box.outerHTML = cloudPanelHtml();
}

function cloudAgo(t) {
  if (!t) return 'never';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hour${h === 1 ? '' : 's'} ago` : new Date(t).toLocaleDateString();
}

function cloudPanelHtml() {
  const id = cloudClientId();
  if (id) cloudLoadGoogle().catch(() => {}); // get Google's sign-in ready before the tap
  const steps = `
    <details class="refresher"><summary>How do I set up Google Drive? (once, about 15 minutes)</summary>
      <ol class="book-steps">
        <li>On a computer or the iPad, open <b>console.cloud.google.com</b> and sign in with the Google account whose Drive you want to use.</li>
        <li>Make a new project (yours is called "AIDM-First-Quest").</li>
        <li>Search for <b>Google Drive API</b> and tap <b>Enable</b>.</li>
        <li>Open <b>Google Auth Platform</b> (or "OAuth consent screen"). Choose <b>External</b>, fill in the app name and your email. Under <b>Audience</b>, add your own Gmail address as a <b>test user</b>.</li>
        <li>Under <b>Data access</b>, add the scope <b>.../auth/drive.appdata</b>.</li>
        <li>Under <b>Clients</b>, create a client of type <b>Web application</b>. Add <b>https://ekoleader.github.io</b> under <b>Authorised JavaScript origins</b>. Leave redirect URIs empty.</li>
        <li>The Client ID from "AIDM-First-Quest" is already built into the game, so there's nothing to paste. (Tap <b>Change Client ID</b> only if you make a new one.)</li>
        <li>Pick a passphrase, type it below and tap <b>Sync now</b>. On every other iPad, just type the same passphrase.</li>
      </ol>
    </details>`;
  let body;
  if (!id || cloud.editing) {
    body = `
      <p>Keep your book photos, maps and Claude's notes in your own Google Drive, locked with a passphrase, so another iPad can play without photographing the pages again.</p>
      ${steps}
      <label>Google Client ID<input type="text" id="cloud-client" placeholder="1234-abc.apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="button-row"><button class="big small-big" data-action="cloud-save-client">${gicon('seal')} Save Client ID</button>
        ${localStorage.getItem(CLOUD_CLIENT_KEY) ? `<button class="big small-big" data-action="cloud-default-client">${gicon('undo')} Use the built-in one</button>` : ''}
        <button class="big small-big" data-action="cloud-cancel-client">Cancel</button></div>`;
  } else {
    const state = cloud.progress ? `${gicon('cloud')}<span>${esc(cloud.progress)}</span>`
      : cloudReady() ? `${gicon('unlock')}<span>Unlocked and signed in. Changes sync on their own. Last sync: ${cloudAgo(cloudLastSync())}.</span>`
      : cloud.key ? `${gicon('unlock')}<span>Unlocked. Google sign-in has run out, tap Sync to carry on. Last sync: ${cloudAgo(cloudLastSync())}.</span>`
      : `${gicon('lock')}<span>Locked. Last sync on this iPad: ${cloudAgo(cloudLastSync())}.</span>`;
    body = `
      <p class="small cloud-state">${state}</p>
      ${cloud.key ? '' : '<label>Passphrase<input type="password" id="cloud-pass" autocomplete="off" placeholder="8 characters or more"></label>'}
      <div class="button-row">
        <button class="big small-big primary" data-action="cloud-sync" ${cloud.syncing ? 'disabled' : ''}>${gicon('cloud')} Sync now</button>
        ${cloud.key ? `<button class="big small-big" data-action="cloud-lock" ${cloud.syncing ? 'disabled' : ''}>${gicon('lock')} Lock</button>` : ''}
        <button class="big small-big" data-action="cloud-forget" ${cloud.syncing ? 'disabled' : ''}>Change Client ID</button>
      </div>
      ${steps}`;
  }
  return `<div class="book-panel parchment" id="cloud-panel"><div class="adv-title">${gicon('cloud','h-icon')} Google Drive sync</div>${body}</div>`;
}

document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  switch (el.dataset.action) {
    case 'cloud-save-client': {
      const v = (document.getElementById('cloud-client')?.value || '').trim();
      if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { toast('That doesn\'t look like a Client ID. It ends in .apps.googleusercontent.com'); break; }
      localStorage.setItem(CLOUD_CLIENT_KEY, v);
      cloud.key = null; cloud.token = null; cloud.tokenClient = null; cloud.editing = false;
      cloudRender();
      break;
    }
    case 'cloud-default-client':
      localStorage.removeItem(CLOUD_CLIENT_KEY);
      cloud.key = null; cloud.token = null; cloud.tokenClient = null; cloud.editing = false;
      cloudRender();
      break;
    case 'cloud-cancel-client': cloud.editing = false; cloudRender(); break;
    case 'cloud-sync': cloudSyncTap(); break;
    case 'cloud-confirm': cloudConfirmTap(); break;
    case 'cloud-lock':
      try { if (cloud.token && window.google && google.accounts?.oauth2?.revoke) google.accounts.oauth2.revoke(cloud.token, () => {}); } catch (e) { /* fine */ }
      cloud.key = null; cloud.token = null;
      toast('Locked. The passphrase is needed again to sync.');
      cloudRender();
      break;
    case 'cloud-forget': cloud.editing = true; cloudRender(); break;
  }
});
