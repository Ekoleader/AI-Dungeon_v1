// books.js — play adventures from your OWN D&D books.
//
// How it works:
//   1. In 📚 My books, you photograph (or pick) pages from a book you own:
//      story pages, monster sheets and maps.
//   2. The photos are stored on this iPad, in the browser's IndexedDB
//      (a bigger storage box than localStorage, made for files). They are never
//      put in the game's code, the GitHub repository or the backup file.
//      ☁️ Google Drive sync (cloud.js) can copy them, locked with your passphrase,
//      to your own Drive so other iPads can use them.
//   3. "Read the book" sends each photo once to Claude (with your own API key),
//      which writes Dungeon Master notes for that page. The notes stay on the iPad too.
//   4. When you play, Claude runs the adventure from those notes: it narrates,
//      asks for dice rolls, and keeps track of hit points. The app rolls the dice.
//
// Book adventures need the AI Dungeon Master (an API key in ⚙️ Settings).
// The written offline story can't run them, because the story is in your book.

// ---- Storage on this iPad (IndexedDB) ---------------------------------------------

const BOOK_DB = 'firstQuest.books';
let bookDbPromise = null;

function openBookDb() {
  if (bookDbPromise) return bookDbPromise;
  bookDbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('This browser can\'t store book pages.')); return; }
    const req = indexedDB.open(BOOK_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('pages')) {
        const pages = db.createObjectStore('pages', { keyPath: 'id' });
        pages.createIndex('bookId', 'bookId');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  bookDbPromise.catch(() => { bookDbPromise = null; });
  return bookDbPromise;
}

// Run one storage job and wait for it to finish.
async function bookTx(stores, mode, job) {
  const db = await openBookDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('The iPad\'s storage may be full.'));
    const req = job(tx);
    if (req) req.onsuccess = () => { result = req.result; };
  });
}

const dbAllBooks = () => bookTx('books', 'readonly', tx => tx.objectStore('books').getAll());
const dbPagesFor = bookId => bookTx('pages', 'readonly', tx => tx.objectStore('pages').index('bookId').getAll(bookId));

// "Raw" saves keep the record exactly as given (☁️ Drive sync uses them for downloads).
const dbPutBookRaw = book => bookTx('books', 'readwrite', tx => tx.objectStore('books').put(book));
const dbPutPageRaw = page => bookTx('pages', 'readwrite', tx => tx.objectStore('pages').put(page));
const dbDeletePageRaw = id => bookTx('pages', 'readwrite', tx => tx.objectStore('pages').delete(id));
async function dbDeleteBookRaw(bookId) {
  const pages = await dbPagesFor(bookId);
  await bookTx(['books', 'pages'], 'readwrite', tx => {
    pages.forEach(p => tx.objectStore('pages').delete(p.id));
    return tx.objectStore('books').delete(bookId);
  });
  return pages;
}

// Normal saves stamp the time, so ☁️ Drive sync knows which copy is newest (see cloud.js).
const cloudHook = (fn, ...args) => { if (typeof window[fn] === 'function') window[fn](...args); };
async function dbPutBook(book) { book.updatedAt = Date.now(); await dbPutBookRaw(book); cloudHook('cloudChanged'); }
async function dbPutPage(page) { page.updatedAt = Date.now(); await dbPutPageRaw(page); cloudHook('cloudChanged'); }
async function dbDeletePage(id) { await dbDeletePageRaw(id); cloudHook('cloudForget', 'page', id); }
async function dbDeleteBook(bookId) {
  const pages = await dbDeleteBookRaw(bookId);
  pages.forEach(p => cloudHook('cloudForget', 'page', p.id));
  cloudHook('cloudForget', 'book', bookId);
}

// Ask Safari not to clear the book pages when the iPad runs low on space.
function askToKeepStorage() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* fine */ }
}

// ---- Book presets -----------------------------------------------------------------

// Only the names: everything else comes from the pages you add yourself.
const BOOK_PRESETS = [
  { key: 'icespire', title: 'Dragon of Icespire Peak', icon: '🏔️' },
  { key: 'stormwreck', title: 'Dragons of Stormwreck Isle', icon: '🌊' },
];

const PAGE_KINDS = {
  story:   { icon: '📜', name: 'Story page',    add: 'Add story pages' },
  monster: { icon: '👹', name: 'Monster sheet', add: 'Add monster sheets' },
  map:     { icon: '🗺️', name: 'Map',           add: 'Add maps' },
};

// ---- What's in the library (kept in memory while the app is open) ----------------

let lib = null;            // { books: [...], pages: { bookId: [...] } }
let libLoading = false;
let libError = '';
const readError = {};      // book id → the last reason Claude couldn't read it
let reading = null;        // { bookId, done, total, stop } while Claude reads a book
const thumbUrls = {};      // page id → picture address for the thumbnails

async function refreshLibrary() {
  if (libLoading) return;
  libLoading = true;
  try {
    const books = (await dbAllBooks()).sort((a, b) => a.createdAt - b.createdAt);
    const pages = {};
    for (const b of books) pages[b.id] = (await dbPagesFor(b.id)).sort((x, y) => x.order - y.order);
    lib = { books, pages };
    libError = '';
  } catch (err) {
    lib = { books: [], pages: {} };
    libError = err.message || 'This browser can\'t store book pages.';
  }
  libLoading = false;
  render();
}

function bookById(id) { return lib && lib.books.find(b => b.id === id); }
function pagesOf(id) { return (lib && lib.pages[id]) || []; }
function unreadPages(id) { return pagesOf(id).filter(p => !p.notes); }
function bookReady(book) { return book && book.chapters && book.chapters.length && pagesOf(book.id).length && !unreadPages(book.id).length; }

function thumbUrl(page) {
  if (!thumbUrls[page.id]) thumbUrls[page.id] = URL.createObjectURL(page.thumb || page.image);
  return thumbUrls[page.id];
}

// ---- Photos → small JPEGs ----------------------------------------------------------

// Phone photos are huge. Claude reads pages best at about 1568 pixels on the
// long side, so we shrink them before storing (saves space and API cost).
async function shrinkImage(file, maxSide, quality) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob) throw new Error('Couldn\'t read that picture.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function pickPhotos(bookId, kind) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.addEventListener('change', async () => {
    const files = Array.from(input.files || []);
    if (!files.length) return;
    askToKeepStorage();
    let order = pagesOf(bookId).reduce((m, p) => Math.max(m, p.order), 0);
    let added = 0, failed = 0;
    for (const file of files) {
      toast(`Saving picture ${added + failed + 1} of ${files.length}...`);
      try {
        const image = await shrinkImage(file, 1568, 0.85);
        const thumb = await shrinkImage(file, 260, 0.7);
        order += 1;
        await dbPutPage({ id: newId('pg'), bookId, order, kind, image, thumb, notes: '', label: '', addedAt: Date.now() });
        added++;
      } catch (err) {
        console.warn('Could not add a page', err);
        failed++;
      }
    }
    const book = bookById(bookId);
    if (book && book.chapters) { book.chapters = null; await dbPutBook(book); } // new pages: re-plan the chapters
    toast(failed ? `Added ${added} pictures. ${failed} couldn't be read (the iPad may be out of space).` : `Added ${added} ${PAGE_KINDS[kind].name.toLowerCase()}${added === 1 ? '' : 's'}.`);
    await refreshLibrary();
  });
  input.click();
}

// ---- Claude reads the book ---------------------------------------------------------

const PAGE_PROMPTS = {
  story: 'This is a photo of one page of an adventure book that the players own. Write Dungeon Master notes for it in your own words: locations (with area numbers), what happens, people (name, personality, what they want), read-aloud moments (summarised), ability checks and their DCs, traps, treasure, monsters and how many, and secrets the players must discover. Use short labelled lines.',
  monster: 'This is a photo of a monster sheet (stat block) from a book the players own. For each creature, note: name, size and type, Armor Class, hit points, speed, ability modifiers, attacks (to-hit bonus and damage), special abilities, and a one-line description to read to the players.',
  map: 'This is a photo of a map from an adventure book the players own. Describe it for a Dungeon Master: its name, every numbered or named area, how the areas connect, entrances and exits, hazards, and anything hidden.',
};

const PAGE_RULES = '\n\nStart with one line in this exact form: PAGE <the printed page number, or ?> | <a short title for this page>\nThen the notes. Keep the notes under 450 words. If the photo is blurry, cut off, or not a book page, say so in one line.';

async function readPage(page) {
  const data = await blobToBase64(page.image);
  const text = await askClaudeRich({
    system: 'You help a beginner Dungeon Master prepare to run an adventure from a book they own. Be accurate: copy numbers (DCs, AC, HP, damage) exactly as printed.',
    content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
      { type: 'text', text: PAGE_PROMPTS[page.kind] + PAGE_RULES },
    ],
    effort: 'low',
    maxTokens: 6000,
  });
  const first = text.split('\n')[0];
  const m = first.match(/^PAGE\s+([^|]*)\|\s*(.*)$/i);
  page.label = m ? (m[2] || '').trim().slice(0, 80) : '';
  page.printed = m ? (m[1] || '').trim().slice(0, 10) : '';
  page.notes = text;
  await dbPutPage(page);
}

const CHAPTER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['setting', 'summary', 'chapters'],
  properties: {
    setting: { type: 'string', description: 'One or two sentences about the world and tone, for the narrator.' },
    summary: { type: 'string', description: 'Two sentences that make beginners excited to play. No spoilers.' },
    chapters: {
      type: 'array',
      description: 'The parts of the adventure in a sensible playing order, each about one evening of play.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'hook', 'photos'],
        properties: {
          title: { type: 'string' },
          hook: { type: 'string', description: 'One spoiler-free sentence for the players.' },
          photos: { type: 'array', items: { type: 'integer' }, description: 'PHOTO numbers this part mainly uses.' },
        },
      },
    },
  },
};

function notesText(bookId) {
  return pagesOf(bookId).map((p, i) =>
    `=== PHOTO ${i + 1} · ${PAGE_KINDS[p.kind].name}${p.printed && p.printed !== '?' ? ' · book page ' + p.printed : ''} ===\n${p.notes || '(not read yet)'}`
  ).join('\n\n');
}

async function planChapters(book) {
  const plan = await askClaudeRich({
    system: 'You help a beginner Dungeon Master organise an adventure book they own into playable parts.',
    content: [{ type: 'text', text: `Here are Dungeon Master notes for every photographed page of "${book.title}".\n\n${notesText(book.id)}\n\nSplit the adventure into parts (chapters or quests) a group of 3-4 brand-new players could play one at a time.` }],
    schema: CHAPTER_SCHEMA,
    effort: 'medium',
    maxTokens: 12000,
  });
  book.setting = plan.setting;
  book.summary = plan.summary;
  book.chapters = (plan.chapters || []).filter(c => c && c.title).slice(0, 20);
  if (!book.chapters.length) book.chapters = [{ title: 'The whole adventure', hook: plan.summary || '', photos: [] }];
  await dbPutBook(book);
}

async function readBook(bookId) {
  if (reading) return;
  if (!aiEnabled()) { toast('Add your Claude API key in Settings first.'); return; }
  const todo = unreadPages(bookId);
  reading = { bookId, done: 0, total: todo.length + 1, stop: false, failed: 0 };
  keepScreenAwake();
  render();
  for (const page of todo) {
    if (reading.stop) break;
    try { await readPage(page); } catch (err) {
      console.warn('Could not read a page', err);
      reading.failed++;
      reading.lastError = err.message || String(err);
      if (err.stopAll) { reading.stop = true; reading.blocked = true; }
    }
    reading.done++;
    render();
  }
  const book = bookById(bookId);
  if (!reading.stop && book && !unreadPages(bookId).length) {
    try { await planChapters(book); } catch (err) {
      console.warn('Could not plan chapters', err);
      reading.failed++;
      reading.lastError = err.message || String(err);
    }
  }
  const failed = reading.failed, stopped = reading.stop, blocked = reading.blocked, lastError = reading.lastError || '';
  reading = null;
  readError[bookId] = failed ? lastError : '';
  await refreshLibrary();
  if (blocked) { toast('Claude couldn\'t read the book. ' + lastError); return; }
  if (stopped) return;
  toast(failed ? `Claude read most of the book, but ${failed} step${failed === 1 ? '' : 's'} failed. Tap Read the book again to retry.` : 'Claude has read the book. It\'s ready to play!');
}

// ---- The library screen (📚 My books) ----------------------------------------------

function renderLibrary() {
  if (!lib) {
    app.innerHTML = `<section class="hall"><div class="setup-intro parchment"><h2>${gicon('tome','h-icon')} My books</h2><p>Opening the bookshelf...</p></div></section>`;
    refreshLibrary();
    return;
  }
  const ai = aiEnabled();
  const presetsLeft = BOOK_PRESETS.filter(p => !lib.books.some(b => b.preset === p.key));
  app.innerHTML = `
    <section class="hall books">
      <div class="setup-intro parchment">
        <h2>${gicon('tome','h-icon')} My D&amp;D books</h2>
        <p>Play the adventures from books you own. Add photos of the story pages, monster sheets and maps, let Claude read them once, then pick the book when you choose an adventure. <b>Your photos stay on this iPad</b>, unless you switch on Google Drive sync below, which locks them with your passphrase first.</p>
        ${ai ? '' : `<p class="book-warn">${gicon('crystal')}<span>Book adventures need the AI Dungeon Master. Add your Claude API key in Settings and switch it on. The written offline story can't run them, because the story lives in your book.</span></p>`}
        ${libError ? `<p class="book-warn">${gicon('warn')}<span>${esc(libError)}</span></p>` : ''}
        <div class="button-row">
          <button class="big" data-action="home">${gicon('back')} Back to the menu</button>
          ${presetsLeft.map(p => `<button class="big" data-action="book-new" data-value="${p.key}">${bookGlyph({ preset: p.key })} Add ${esc(p.title)}</button>`).join('')}
          <button class="big" data-action="book-new" data-value="other">${gicon('add')} Another book</button>
        </div>
        <details class="refresher"><summary>How do I add my book?</summary>
          <ol class="book-steps">
            <li>Tap a book button above to put it on the shelf.</li>
            <li>Tap <b>Add story pages</b>, then <b>Take Photo</b> (or <b>Photo Library</b> to choose several at once). Lay the book flat, in good light, one page per photo.</li>
            <li>Do the same with <b>Add monster sheets</b> and <b>Add maps</b>.</li>
            <li>Tap <b>Read the book</b>. Claude reads each page once and writes notes (about 2 cents a page on your API account). Keep the app open until it finishes.</li>
            <li>Tap <b>Play</b>, or choose the book from the adventure list after gathering your party.</li>
          </ol>
        </details>
      </div>
      ${lib.books.length ? lib.books.map(bookPanel).join('') : '<div class="parchment empty-hall"><p>No books yet. Tap a book button above to start, or sync them from Google Drive below.</p></div>'}
      ${typeof cloudPanelHtml === 'function' ? cloudPanelHtml() : ''}
    </section>`;
}

function bookPanel(book) {
  const pages = pagesOf(book.id);
  const unread = unreadPages(book.id).length;
  const ready = bookReady(book);
  const busyHere = reading && reading.bookId === book.id;
  const counts = Object.keys(PAGE_KINDS).map(k => {
    const n = pages.filter(p => p.kind === k).length;
    return n ? `<span class="kind-count">${pageGlyph(k, 'sm')}${n}</span>` : '';
  }).filter(Boolean).join(' ');
  let status;
  if (busyHere) status = `Claude is reading... ${reading.done} of ${reading.total}. Keep the app open.`;
  else if (!pages.length) status = 'No pages yet. Add some photos!';
  else if (unread) status = `${unread} new page${unread === 1 ? '' : 's'} to read.`;
  else if (!ready) status = 'Pages read. Tap Read the book to plan the chapters.';
  else status = `Ready to play: ${book.chapters.length} part${book.chapters.length === 1 ? '' : 's'}.`;
  return `
    <div class="book-panel parchment">
      <div class="book-head">
        <span class="adv-icon">${bookGlyph(book, 'lg')}</span>
        <div class="book-title-wrap"><div class="adv-title">${esc(book.title)}</div><small>${counts || 'Empty'} · ${esc(status)}</small></div>
      </div>
      ${!busyHere && readError[book.id] ? `<p class="book-warn">${gicon('warn')}<span>${esc(readError[book.id])}</span></p>` : ''}
      ${busyHere ? `<div class="read-bar"><div style="width:${Math.round(100 * reading.done / reading.total)}%"></div></div>` : ''}
      <div class="button-row">
        ${Object.keys(PAGE_KINDS).map(k => `<button class="big small-big" data-action="book-add" data-id="${book.id}" data-value="${k}" ${busyHere ? 'disabled' : ''}>${pageGlyph(k)} ${PAGE_KINDS[k].add}</button>`).join('')}
      </div>
      <div class="button-row">
        ${busyHere ? `<button class="big small-big" data-action="book-stop">${gicon('stop')} Stop reading</button>`
          : `<button class="big small-big ${ready ? '' : 'primary'}" data-action="book-read" data-id="${book.id}" ${pages.length && (unread || !ready) && !reading ? '' : 'disabled'}>${gicon('tomeOpen')} Read the book</button>`}
        <button class="big small-big ${ready ? 'primary' : ''}" data-action="book-pick" data-id="${book.id}" ${ready ? '' : 'disabled'}>${gicon('sword')} Play</button>
        <button class="icon-btn" data-action="book-delete" data-id="${book.id}" aria-label="Delete this book" title="Delete this book" ${busyHere ? 'disabled' : ''}>${gicon('coffin')}</button>
      </div>
      ${pages.length ? `<div class="page-grid">${pages.map((p, i) => `
        <button class="page-thumb ${p.notes ? 'read' : ''}" data-action="book-page" data-id="${p.id}" data-book="${book.id}" aria-label="Photo ${i + 1}">
          <img src="${thumbUrl(p)}" alt="">
          <span class="page-kind">${pageGlyph(p.kind, 'sm')}</span>
          <span class="page-num">${i + 1}${p.notes ? gicon('check', 'xs') : ''}</span>
        </button>`).join('')}</div>` : ''}
    </div>`;
}

function openPageViewer(bookId, pageId) {
  const pages = pagesOf(bookId);
  const i = pages.findIndex(p => p.id === pageId);
  const p = pages[i];
  if (!p) return;
  const big = URL.createObjectURL(p.image);
  openModal(`
    <h3>${pageGlyph(p.kind, 'h-icon')} Photo ${i + 1}${p.label ? ': ' + esc(p.label) : ''}</h3>
    <img class="page-big" src="${big}" alt="Photo ${i + 1}">
    <div class="pick-label">What is this page?</div>
    <div class="segmented">${Object.keys(PAGE_KINDS).map(k => `<button class="seg ${p.kind === k ? 'on' : ''}" data-action="page-kind" data-id="${p.id}" data-book="${bookId}" data-value="${k}">${pageGlyph(k)} ${PAGE_KINDS[k].name}</button>`).join('')}</div>
    <div class="button-row">
      <button class="big small-big" data-action="page-move" data-id="${p.id}" data-book="${bookId}" data-value="-1" ${i === 0 ? 'disabled' : ''}>${gicon('back')} Earlier</button>
      <button class="big small-big" data-action="page-move" data-id="${p.id}" data-book="${bookId}" data-value="1" ${i === pages.length - 1 ? 'disabled' : ''}>Later ${gicon('forward')}</button>
      <button class="big small-big danger" data-action="page-delete" data-id="${p.id}" data-book="${bookId}">${gicon('coffin')} Remove photo</button>
    </div>
    ${p.notes ? `<details class="refresher"><summary>What Claude noted (Dungeon Master secrets!)</summary><div class="page-notes">${paragraphs(p.notes)}</div></details>` : '<p class="small">Claude hasn\'t read this page yet.</p>'}`);
}

// ---- Deleting, with a "are you sure?" step ------------------------------------------------

// Delete-everywhere warning: with ☁️ Drive sync, a delete on one iPad is copied to
// Google Drive and to every other iPad that syncs (cloud.js remembers it until then).
function driveDeleteNote(what) {
  const syncing = typeof cloudLastSync === 'function' && (cloudLastSync() > 0 || cloudSignedIn());
  return syncing
    ? `<p class="confirm-warn">${gicon('warn')}<span><b>This also deletes it from Google Drive and from every other iPad that syncs your books</b>, the next time they sync. ${what} can't be brought back.</span></p>`
    : `<p class="confirm-warn">${gicon('warn')}<span>${what} can't be brought back.</span></p>`;
}

function openDeleteBook(bookId) {
  const book = bookById(bookId);
  if (!book) return;
  const pages = pagesOf(bookId).length;
  openModal(`
    <div class="confirm-delete">
      <h3>${gicon('coffin', 'h-icon')} Delete this book?</h3>
      <p>You're about to delete <b>${esc(book.title)}</b>: ${pages} photo${pages === 1 ? '' : 's'}, all of Claude's notes, and the chapter plan.</p>
      ${driveDeleteNote('The photos and notes')}
      <p class="small">Your paused adventures and heroes are kept. Your paper book is safe too!</p>
      <div class="button-row">
        <button class="big primary" data-action="close-modal">Keep the book</button>
        <button class="big danger" data-action="book-delete-yes" data-id="${esc(bookId)}">${gicon('coffin')} Delete forever</button>
      </div>
    </div>`);
}

function openDeletePage(bookId, pageId) {
  const pages = pagesOf(bookId);
  const i = pages.findIndex(p => p.id === pageId);
  if (i < 0) return;
  const p = pages[i];
  openModal(`
    <div class="confirm-delete">
      <h3>${gicon('coffin', 'h-icon')} Remove photo ${i + 1}?</h3>
      <img class="page-big confirm-thumb" src="${thumbUrl(p)}" alt="">
      <p>This removes photo ${i + 1}${p.label ? ` (${esc(p.label)})` : ''} and Claude's notes for it from <b>${esc(bookById(bookId)?.title || 'this book')}</b>.</p>
      ${driveDeleteNote('The photo')}
      <div class="button-row">
        <button class="big primary" data-action="book-page" data-book="${esc(bookId)}" data-id="${esc(pageId)}">Keep it</button>
        <button class="big danger" data-action="page-delete-yes" data-book="${esc(bookId)}" data-id="${esc(pageId)}">${gicon('coffin')} Remove photo</button>
      </div>
    </div>`);
}

async function newBook(presetKey) {
  let title, icon = '📕';
  const preset = BOOK_PRESETS.find(p => p.key === presetKey);
  if (preset) { title = preset.title; icon = preset.icon; }
  else {
    title = (prompt('What is the book called?') || '').trim().slice(0, 80);
    if (!title) return;
  }
  askToKeepStorage();
  try {
    await dbPutBook({ id: newId('bk'), preset: preset ? preset.key : null, title, icon, createdAt: Date.now(), chapters: null });
  } catch (err) { toast(err.message || 'Couldn\'t save the book.'); }
  await refreshLibrary();
}

// ---- Choosing a book adventure -------------------------------------------------------

const BOOK_PROGRESS_KEY = 'firstQuest.bookProgress.v1';
function bookProgress() { try { return JSON.parse(localStorage.getItem(BOOK_PROGRESS_KEY)) || {}; } catch (e) { return {}; } }
function setBookProgress(bookId, nextChapter) {
  const all = bookProgress();
  all[bookId] = nextChapter;
  try { localStorage.setItem(BOOK_PROGRESS_KEY, JSON.stringify(all)); } catch (e) { /* ignore */ }
}

// Extra cards for the "Choose your adventure" screen.
function bookCardsHtml() {
  if (!lib) { refreshLibrary(); return ''; }
  const ai = aiEnabled();
  const cards = lib.books.map(book => {
    const ready = bookReady(book);
    const disabled = !ready || !ai;
    const note = !ready ? 'Not ready yet: open My books to add and read the pages.' : !ai ? 'Needs the AI Dungeon Master: add your API key in Settings.' : (book.summary || '');
    return `
      <button class="adventure-card parchment book-card" data-action="book-pick" data-id="${book.id}" ${disabled ? 'disabled' : ''}>
        <span class="adv-top"><span class="adv-icon">${bookGlyph(book, 'lg')}</span><span class="adv-style">From your book · AI DM only</span></span>
        <span class="adv-title">${esc(book.title)}</span>
        <span class="adv-tagline">${esc(note)}</span>
        ${ready ? `<span class="adv-boss">${book.chapters.length} part${book.chapters.length === 1 ? '' : 's'} to play</span>` : ''}
      </button>`;
  }).join('');
  return `
    <div class="setup-intro parchment book-shelf-intro">
      <h2>${gicon('tome','h-icon')} From your own books</h2>
      <p>${lib.books.length ? 'Adventures from books you own, run by the AI Dungeon Master.' : 'Own Dragon of Icespire Peak or Dragons of Stormwreck Isle? Add the pages and play them here.'}</p>
      <div class="button-row"><button class="big" data-action="books">${gicon('tome')} My books</button></div>
    </div>
    ${cards ? `<div class="adventure-grid">${cards}</div>` : ''}`;
}

function openChapterPicker(bookId) {
  const book = bookById(bookId);
  if (!bookReady(book)) { toast('That book isn\'t ready yet. Open My books to read it.'); return; }
  if (!aiEnabled()) { toast('Book adventures need the AI Dungeon Master: add your API key in Settings.'); return; }
  if (!game.party.length) {
    openModal(`<h3>${bookGlyph(book, 'h-icon')} ${esc(book.title)}</h3><p>First, gather your party! Make your heroes, then choose this book from the adventure list.</p>
      <div class="button-row"><button class="big primary" data-action="new-party">${gicon('star')} Gather a party</button></div>`);
    return;
  }
  const next = bookProgress()[bookId] || 0;
  openModal(`
    <h3>${bookGlyph(book, 'h-icon')} ${esc(book.title)}</h3>
    ${book.summary ? `<p>${esc(book.summary)}</p>` : ''}
    <div class="pick-label">Where do we start?</div>
    <div class="chapter-list">${book.chapters.map((c, i) => `
      <button class="chapter-btn ${i === next ? 'next' : ''}" data-action="book-start" data-id="${bookId}" data-value="${i}">
        <b>${i + 1}. ${esc(c.title)}</b>${i === next ? ' <span class="adv-done">Up next</span>' : ''}<small>${esc(c.hook || '')}</small>
      </button>`).join('')}</div>
    <p class="small">Each turn costs a few cents on your API account. Claude follows your book, but simplifies the rules for beginners.</p>`);
}

// ---- Playing a book adventure ------------------------------------------------------------

function isBookGame(state) {
  const s = state || game;
  return Boolean(s && typeof s.adventureId === 'string' && s.adventureId.startsWith('book:'));
}

// A stand-in "adventure" so the rest of the game (Pip, pause, XP and deeds)
// can talk about a book adventure the same way as a built-in one.
function bookAdventure(state) {
  const b = state.book || {};
  return {
    id: state.adventureId,
    icon: '📖',
    title: b.title ? `${b.title}: ${b.chapterTitle || ''}`.replace(/: $/, '') : 'Your book',
    setting: b.setting || 'The world of the players\' own adventure book.',
    style: 'From your book',
    boss: { name: '' },
    scenes: [{ title: b.sceneTitle || b.chapterTitle || 'Adventure', brief: b.recap || '', tip: { title: 'Pip\'s tip', text: b.pipTip || '' } }],
  };
}

const BOOK_DM_SYSTEM = `You are the Dungeon Master for "First Quest", a beginner-friendly D&D app. You are running an adventure from a book the players own. The players gave you Dungeon Master notes made from photos of their book.
A party of 3-4 real people (brand-new players, often a family) sits around one iPad, reading your words together.

How to run the game:
- Follow the book: its places, people, monsters, checks and DCs, in order. Start the part the players chose and stay inside it until it ends. Never reveal secrets before the heroes discover them.
- Tell the story in your own words. Short read-aloud moments may be close to the book, but keep them brief.
- Voice: dramatic, warm, a little funny, family-friendly. Monsters can be scary but never gory.
- narration: 1-2 short paragraphs, under 120 words, plain prose with no markdown. Speak to the heroes by name in second person, using their pronouns. Never decide what a hero says, thinks or feels.
- Share the spotlight: rotate who you ask to act, and name them in spotlight. Use "everyone" only when the whole party decides together.
- options: 2-4 short, concrete things the spotlight hero could do next (under 10 words each). Players may also type their own idea.
- Rolls: when the outcome is uncertain, ask for ONE roll with roll.needed true: who rolls, which skill, and the DC (use the book's DC if it has one). Use skill "attack" for weapon or spell attacks (the DC is the target's Armor Class) and "ability" with an ability for saving throws or plain ability checks. The app rolls the dice; you'll get the result next turn. When you ask for a roll, leave options empty and stop the narration at the moment of the roll.
- Respect roll results exactly: a success succeeds, a failure fails. Never roll dice yourself.
- Simplified rules for beginners: heroes are level 1-5; each hero has a few once-per-adventure powers shown on their sheet. Wizards and clerics also know the spells listed with them; the players track spell slots on their character sheets, so let them cast those spells in the story (use an "attack" roll or a saving throw when it matters). Keep fights short and fair: about 3 successful hits defeat a normal foe, and bosses take more. Adjust the book's monster numbers so a party of this size and level can win. Monster attacks hit for 2-8 damage; report every change to a hero's hit points in hp_changes (negative for damage, positive for healing). A hero at 0 HP is knocked out, not dead; friends can help them up.
- Heroes may have a backstory, motivation and desire. Now and then, let the world brush against one of them.
- map_photo: if one of the photos is a map (marked Map) that shows where the heroes are right now, give its PHOTO number so the app can put it on the table; otherwise 0. The map starts hidden under fog and the players uncover each area as they reach it, so describe places when the heroes get there, as usual.
- table_mini: if a monster or villain is on stage, pick the closest stand-in from the players' miniature figures so they can put it on the table; otherwise "none".
- pip_tip: one short beginner tip (under 35 words) about the rule or choice in this moment, in the voice of Pip the owl.
- recap: the key facts so far in this part (where the heroes are, what they found, who they met, what's left to do), under 120 words. You will be given your last recap, so update it.
- chapter_complete: true only when this part of the adventure is finished; then narrate a satisfying ending for the part.`;

function bookTurnSchema() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['scene_title', 'narration', 'spotlight', 'options', 'roll', 'hp_changes', 'table_mini', 'map_photo', 'pip_tip', 'recap', 'chapter_complete'],
    properties: {
      scene_title: { type: 'string', description: 'Short name of the current place or moment.' },
      narration: { type: 'string' },
      spotlight: { type: 'string', description: 'Name of the hero whose turn it is, or "everyone".' },
      options: { type: 'array', items: { type: 'string' } },
      roll: {
        type: 'object',
        additionalProperties: false,
        required: ['needed', 'hero', 'skill', 'ability', 'dc', 'why'],
        properties: {
          needed: { type: 'boolean' },
          hero: { type: 'string' },
          skill: { type: 'string', enum: [...Object.keys(SKILLS), 'attack', 'ability'] },
          ability: { type: 'string', enum: [...Object.keys(ABILITIES), 'none'] },
          dc: { type: 'integer' },
          why: { type: 'string', description: 'What the roll is for, under 8 words, e.g. "Sneak past the guard".' },
        },
      },
      hp_changes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['hero', 'change', 'why'],
          properties: { hero: { type: 'string' }, change: { type: 'integer' }, why: { type: 'string' } },
        },
      },
      table_mini: { type: 'string', enum: [...Object.keys(MONSTERS), 'none'] },
      map_photo: { type: 'integer', description: 'PHOTO number of the map page showing where the heroes are now, or 0.' },
      pip_tip: { type: 'string' },
      recap: { type: 'string' },
      chapter_complete: { type: 'boolean' },
    },
  };
}

function bookHeroLines(party) {
  return party.map(h => {
    const skills = CLASSES[h.cls].skills.map(s => SKILLS[s].name).join(', ');
    const powers = (h.powers || []).map(p => `${POWERS[p.id].name}${p.used ? ' (used)' : ''}`).join(', ');
    const spells = typeof spellSummary === 'function' ? spellSummary(h) : '';
    return `${partySummary([h])}\n  Trained skills: ${skills}. Powers: ${powers || 'none'}. AC ${typeof armorClass === 'function' ? armorClass(h) : 12}.${spells ? ' ' + spells : ''}`;
  }).join('\n');
}

function bookStoryLines() {
  return game.log.filter(e => ['dm', 'player', 'roll', 'system'].includes(e.kind) && !e.pending)
    .slice(-14)
    .map(e => e.kind === 'player' ? `${e.speaker}: "${e.text}"` : e.kind === 'dm' ? e.text : `[${e.text}]`)
    .join('\n\n');
}

function minisLine() {
  return Object.entries(MONSTERS).filter(([, m]) => m.art).map(([id, m]) => `${id} = ${m.name}`).join('; ');
}

async function startBookAdventure(bookId, chapterIndex) {
  const book = bookById(bookId);
  if (!bookReady(book)) return;
  const chapter = book.chapters[chapterIndex] || book.chapters[0];
  closeModal();
  if (game.screen === 'game' && game.phase !== 'end' && game.adventureId) shelveCurrent();
  rebuildPartyFromRoster();
  Object.assign(game, {
    rosterResults: null, adventureId: 'book:' + bookId, screen: 'game', sceneIndex: 0, log: [], flags: {},
    inspiration: 0, spotlight: 0, battle: null, group: null, pending: null, phase: 'book-wait',
    book: {
      bookId, title: book.title, icon: book.icon, setting: book.setting || '', chapterIndex, chapterTitle: chapter.title,
      sceneTitle: chapter.title, recap: '', pipTip: 'Hoo! This adventure comes from your own book. Tap a choice, or type your own idea: anything your hero could try!',
      options: [], roll: null, spotlight: '', mini: 'none', lastEvent: '', complete: false,
    },
  });
  showTitle = false;
  view = null;
  logSeen = -1;
  keepScreenAwake();
  addLog({ kind: 'scene', act: book.title, title: chapter.title, monster: null });
  await bookTurn(`Begin part ${chapterIndex + 1}, "${chapter.title}". Set the scene, introduce the heroes' situation as the book does, and give the first hero the spotlight.`);
}

// One turn of the Dungeon Master: tell Claude what just happened, show its answer.
async function bookTurn(event) {
  const b = game.book;
  b.lastEvent = event;
  b.options = []; b.roll = null;
  game.phase = 'book-wait';
  busy = true;
  const entry = { kind: 'dm', text: '', pending: true };
  game.log.push(entry);
  save();
  render();
  try {
    if (!lib) await refreshLibrary();
    const book = bookById(b.bookId);
    if (!book) throw new Error('This book is no longer on the iPad.');
    const notes = notesText(b.bookId);
    const chapter = book.chapters?.[b.chapterIndex] || { title: b.chapterTitle, photos: [] };
    const prompt = [
      `PART BEING PLAYED: ${b.chapterIndex + 1}. ${chapter.title}${chapter.photos?.length ? ` (mainly photos ${chapter.photos.join(', ')})` : ''}`,
      'SETTING: ' + (b.setting || 'from the book'), '',
      'THE PARTY:', bookHeroLines(game.party), '',
      'YOUR LAST RECAP:', b.recap || '(this part is just beginning)', '',
      'THE STORY SO FAR (most recent last):', bookStoryLines() || '(nothing yet)', '',
      'WHAT JUST HAPPENED:', event, '',
      'Continue the adventure now.',
    ].join('\n');
    const turn = await askClaudeRich({
      system: [
        { type: 'text', text: BOOK_DM_SYSTEM + '\n\nThe players\' miniature figures (for table_mini): ' + minisLine() },
        { type: 'text', text: `DUNGEON MASTER NOTES FOR "${book.title}" (from the players' own book; secret):\n\n${notes}`, cache_control: { type: 'ephemeral' } },
      ],
      content: [{ type: 'text', text: prompt }],
      schema: bookTurnSchema(),
      effort: 'low',
      maxTokens: 8000,
    });
    applyBookTurn(entry, turn);
  } catch (err) {
    console.warn('Book DM turn failed', err);
    game.log = game.log.filter(e => e !== entry);
    b.error = err.message || 'Something went wrong.';
    game.phase = 'book-retry';
  }
  busy = false;
  save();
  render();
}

function heroByName(name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  return game.party.find(h => h.name.toLowerCase() === n)
    || game.party.find(h => n.includes(h.name.toLowerCase()) || h.name.toLowerCase().includes(n))
    || null;
}

function applyBookTurn(entry, turn) {
  const b = game.book;
  b.error = '';
  if (turn.scene_title && turn.scene_title !== b.sceneTitle) {
    b.sceneTitle = turn.scene_title;
    // Put the new place's title above this narration.
    const at = game.log.indexOf(entry);
    game.log.splice(at, 0, { kind: 'scene', act: b.chapterTitle, title: turn.scene_title, monster: turn.table_mini !== 'none' ? turn.table_mini : null });
  }
  entry.text = turn.narration || '...';
  entry.pending = false;
  entry.ai = true;
  speak(entry.text, 'dm', { monster: sceneMonster(game.log.indexOf(entry)) });
  for (const c of turn.hp_changes || []) {
    const hero = heroByName(c.hero);
    const change = Math.trunc(Number(c.change) || 0);
    if (!hero || !change) continue;
    if (change < 0) {
      hero.hp = Math.max(0, hero.hp + change);
      award('ouch');
      addLog({ kind: 'system', text: `💔 ${hero.name} takes ${-change} damage${c.why ? ' (' + c.why + ')' : ''}. HP ${hero.hp}/${hero.maxHp}.` });
      if (hero.hp === 0 && !hero.down) { hero.down = true; addLog({ kind: 'system', text: `😵 ${hero.name} is knocked out! A friend can help them up.` }); }
    } else {
      hero.hp = Math.min(hero.maxHp, hero.hp + change);
      if (hero.down && hero.hp > 0) hero.down = false;
      addLog({ kind: 'system', text: `💚 ${hero.name} heals ${change}${c.why ? ' (' + c.why + ')' : ''}. HP ${hero.hp}/${hero.maxHp}.` });
    }
  }
  b.recap = turn.recap || b.recap;
  b.pipTip = turn.pip_tip || b.pipTip;
  b.mini = turn.table_mini || 'none';
  const mapPage = pagesOf(b.bookId)[Math.trunc(Number(turn.map_photo) || 0) - 1];
  if (mapPage && mapPage.kind === 'map') showMapPage(mapPage.id);
  b.spotlight = turn.spotlight || '';
  const spot = heroByName(b.spotlight);
  if (spot) game.spotlight = game.party.indexOf(spot);
  if (turn.chapter_complete) {
    b.complete = true;
    game.phase = 'book-done';
    award('questDone');
    setBookProgress(b.bookId, b.chapterIndex + 1);
    return;
  }
  const r = turn.roll || {};
  const roller = r.needed ? (heroByName(r.hero) || spot || game.party.find(h => !h.down) || game.party[0]) : null;
  if (roller) {
    b.roll = { heroId: roller.id, skill: r.skill, ability: r.ability, dc: Math.max(2, Math.min(30, Math.trunc(Number(r.dc) || 12))), why: r.why || 'Roll!', help: false };
    game.phase = 'book-roll';
  } else {
    b.options = (turn.options || []).map(String).filter(Boolean).slice(0, 4);
    game.phase = 'book-act';
  }
}

// The hero whose turn it is (for the glowing card).
function bookActiveHeroId() {
  const b = game.book;
  if (!b) return null;
  if (game.phase === 'book-roll' && b.roll) return b.roll.heroId;
  if (game.phase === 'book-act' && b.spotlight !== 'everyone') return game.party[game.spotlight]?.id || null;
  return null;
}

// What the hero adds to the d20 for this roll, piece by piece.
function bookRollBonus(hero, roll) {
  if (SKILLS[roll.skill]) {
    const b = skillBonus(hero, roll.skill);
    return { ...b, label: SKILLS[roll.skill].name };
  }
  if (roll.skill === 'attack') {
    const ability = { fighter: mod(hero.scores.str) >= mod(hero.scores.dex) ? 'str' : 'dex', rogue: 'dex', wizard: 'int', cleric: 'wis' }[hero.cls] || 'str';
    const abilityMod = mod(hero.scores[ability]);
    const prof = profBonus(hero.level || 1);
    return { ability, abilityMod, prof, extra: 0, total: abilityMod + prof, label: 'Attack' };
  }
  const ability = ABILITIES[roll.ability] ? roll.ability : 'str';
  const abilityMod = mod(hero.scores[ability]);
  return { ability, abilityMod, prof: 0, extra: 0, total: abilityMod, label: ABILITIES[ability].name + ' check' };
}

function renderBookGame() {
  const b = game.book;
  const oldLog = document.getElementById('log');
  const keepScroll = oldLog ? oldLog.scrollTop : 0;
  if (!oldLog) logSeen = -1;
  if (!lib) refreshLibrary(); // the map photos live in the library
  app.innerHTML = gameFrame({
    act: `${esc(b.title)} · ${esc(b.chapterTitle)}`,
    title: esc(b.sceneTitle || ''),
    visual: lib ? bookVisualHtml() : '',
    actions: renderBookActions(),
    pip: pipCard('Right now', b.pipTip),
  });
  scrollLog(keepScroll);
}

function renderBookActions() {
  const b = game.book;
  if (game.phase === 'end') return renderEnd();
  if (busy || game.phase === 'book-wait') return '<div class="waiting">📜 The Dungeon Master is reading the book...</div>';
  if (game.phase === 'book-retry') {
    return `<div class="check"><p>😬 The Dungeon Master lost their place: ${esc(b.error || '')}</p>
      <div class="button-row"><button class="big primary" data-action="book-retry">🔁 Try again</button><button class="big" data-action="pause">⏸ Pause</button></div></div>`;
  }
  if (game.phase === 'book-done') {
    const book = bookById(b.bookId);
    const hasNext = book && book.chapters && b.chapterIndex + 1 < book.chapters.length;
    return `<div class="end"><h3>⭐ Part complete!</h3><p>You finished “${esc(b.chapterTitle)}”. Collect your experience now${hasNext ? ', and come back for the next part any time' : ''}.</p>
      <div class="button-row"><button class="big primary" data-action="book-finish">🏆 Finish and earn XP</button></div></div>`;
  }
  if (game.phase === 'book-roll' && b.roll) return renderBookRoll();
  const hero = b.spotlight === 'everyone' ? null : game.party[game.spotlight];
  const who = hero ? turnBanner(hero, 'What do you do?') : '<div class="turn-banner"><span class="sigil-badge">🤝</span><div><div class="turn-who">Everyone</div><div class="turn-what">Decide together: what do you do?</div></div></div>';
  return `
    ${who}
    <div class="choices">${(b.options || []).map((o, i) => `<button class="big choice" data-action="book-option" data-index="${i}">${esc(o)}</button>`).join('')}</div>
    <div class="own-idea">
      <textarea id="book-say" rows="2" placeholder="Or say what ${hero ? esc(hero.name) : 'the party'} does or says, in your own words... (tap 🎤 on the keyboard to speak)"></textarea>
      <button class="big primary" data-action="book-say">✍️ Do it</button>
    </div>`;
}

function renderBookRoll() {
  const r = game.book.roll;
  const hero = heroById(r.heroId);
  const bonus = bookRollBonus(hero, r);
  const helpers = game.party.filter(h => h.id !== hero.id && !h.down).map(h =>
    `<button class="helper ${r.help === h.id ? 'on' : ''}" data-action="book-help" data-hero="${h.id}" style="--hero:${h.color}">${h.sigil} ${esc(h.name)} helps</button>`).join('');
  const isAttack = r.skill === 'attack';
  return `
    <div class="check">
      <div class="check-title">${hero.sigil} <b>${esc(hero.name)}</b>: ${esc(r.why)}</div>
      <div class="maths">
        <span class="die-word">d20</span>
        <span>${signed(bonus.abilityMod)} <small>${ABILITIES[bonus.ability].name}</small></span>
        ${bonus.prof ? `<span>+${bonus.prof} <small>${isAttack ? 'proficiency' : 'trained in ' + esc(bonus.label)}</small></span>` : ''}
        ${bonus.extra ? `<span>+${bonus.extra} <small>level-up bonus</small></span>` : ''}
        <span class="vs">need <b>${r.dc}</b>+</span>
      </div>
      <details class="refresher"><summary>Need a refresher?</summary>
        <p>${isAttack ? `An attack roll: roll the d20 and add ${esc(hero.name)}'s attack bonus of <b>${signed(bonus.total)}</b>. Reach the enemy's Armor Class (AC) of ${r.dc} to hit.` : `A ${esc(bonus.label)} roll: roll the d20 and add <b>${signed(bonus.total)}</b>. Reach the Difficulty Class (DC) of ${r.dc} or more to succeed.`} A natural 20 always succeeds and a natural 1 always fails.</p>
      </details>
      ${helpers ? `<div class="helper-row"><span>Anyone helping? <small>(gives advantage: roll 2 dice, keep the best)</small></span><div>${helpers}</div></div>` : ''}
      <div class="roll-line">
        <div class="dice-tray" id="tray">${r.help ? '<div class="d20 idle"><span>20</span></div><div class="d20 idle"><span>20</span></div>' : '<div class="d20 idle"><span>20</span></div>'}</div>
        <button class="big primary roll-btn" data-action="book-roll">🎲 Roll${r.help ? ' with advantage' : ''}!</button>
      </div>
    </div>`;
}

async function bookRoll() {
  if (busy) return;
  const r = game.book.roll;
  const hero = heroById(r.heroId);
  if (!hero) return;
  busy = true;
  document.querySelectorAll('#actions button').forEach(btn => { btn.disabled = true; });
  const result = rollD20(hero, Boolean(r.help));
  await animateDice(document.getElementById('tray'), result);
  const bonus = bookRollBonus(hero, r);
  const total = result.kept + bonus.total;
  const crit = result.kept >= critMin(hero);
  const success = crit ? true : result.kept === 1 ? false : total >= r.dc;
  award('firstRoll');
  if (r.help) award('teamwork');
  if (result.kept === 20) award('nat20');
  if (result.kept === 1) award('nat1');
  if (result.lucky) award('lucky');
  hero.spotlights = (hero.spotlights || 0) + 1;
  if (game.party.every(h => h.spotlights > 0)) award('everyone');
  if (success) { hero.successes = (hero.successes || 0) + 1; noteMoment(hero, `${game.book.sceneTitle || game.book.chapterTitle}: ${r.why}`); }
  const diceText = result.rolls.length > 1 ? `${result.rolls.join(' & ')} → ${result.kept}` : `${result.kept}`;
  const critText = result.kept === 20 ? ' NATURAL 20!' : crit ? ` A ${result.kept}: critical!` : result.kept === 1 ? ' Natural 1...' : '';
  const helper = r.help ? heroById(r.help) : null;
  const text = `🎲 ${hero.name} · ${bonus.label}: ${diceText} ${signed(bonus.total)} = ${total} vs ${r.skill === 'attack' ? 'AC' : 'DC'} ${r.dc}.${critText}${result.lucky ? ' (Halfling luck rerolled a 1!)' : ''} ${success ? (r.skill === 'attack' ? 'Hit!' : 'Success!') : (r.skill === 'attack' ? 'Miss.' : 'Failure.')}`;
  addLog({ kind: 'roll', success, text });
  await sleep(700);
  busy = false;
  await bookTurn(`ROLL RESULT for "${r.why}": ${hero.name} rolled ${bonus.label}${helper ? ` with advantage (${helper.name} helped)` : ''}: ${result.kept} on the die ${signed(bonus.total)} = ${total} against ${r.skill === 'attack' ? 'AC' : 'DC'} ${r.dc}. ${result.kept === 20 ? 'Natural 20: a critical success! ' : ''}${result.kept === 1 ? 'Natural 1: a fumble. ' : ''}That is a ${success ? 'SUCCESS' : 'FAILURE'}.`);
}

async function bookPlayerAction(text) {
  text = String(text || '').trim();
  if (!text || busy) return;
  const b = game.book;
  const hero = b.spotlight === 'everyone' ? null : game.party[game.spotlight];
  if (hero) { addLog({ kind: 'player', speaker: hero.name, text, sigil: hero.sigil, color: hero.color }); speakAs(hero, text); }
  else addLog({ kind: 'player', speaker: 'The party', text, sigil: '🤝', color: '#5c4630' });
  award('roleplay');
  await bookTurn(`${hero ? hero.name : 'The whole party'} ${hero ? 'does this' : 'decides'}: "${text}"`);
}

function finishBookPart() {
  // Knocked-out heroes are back on their feet for the celebration.
  game.party.forEach(h => { if (h.down) { h.down = false; h.hp = 1; } });
  game.phase = 'end';
  save();
  render();
}

function openBookMaps() { openMapPicker(); }

// Pick the story back up after Continue or Resume.
function resumeBookGame() {
  game.log = game.log.filter(e => !e.pending);
  if (game.phase === 'book-wait' || !game.phase) {
    if (game.book && game.book.lastEvent) { bookTurn(game.book.lastEvent); return; }
    game.phase = 'book-retry';
  }
  render();
}

// ---- Taps on the book screens ----------------------------------------------------------

document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const id = el.dataset.id;
  switch (el.dataset.action) {
    case 'books': closeModal(); view = 'books'; showTitle = true; refreshLibrary(); render(); window.scrollTo(0, 0); break;
    case 'book-new': newBook(el.dataset.value); break;
    case 'book-add': pickPhotos(id, el.dataset.value); break;
    case 'book-read': readBook(id); break;
    case 'book-stop': if (reading) { reading.stop = true; toast('Stopping after this page...'); } break;
    case 'book-delete': openDeleteBook(id); break;
    case 'book-delete-yes':
      closeModal();
      dbDeleteBook(id).then(refreshLibrary).then(() => toast('The book was deleted.')).catch(err => toast(err.message));
      break;
    case 'book-page': openPageViewer(el.dataset.book, id); break;
    case 'page-kind': {
      const p = pagesOf(el.dataset.book).find(x => x.id === id);
      if (!p) break;
      p.kind = el.dataset.value; p.notes = ''; // read it again as the right kind
      dbPutPage(p).then(refreshLibrary).then(() => openPageViewer(el.dataset.book, id));
      break;
    }
    case 'page-move': {
      const pages = pagesOf(el.dataset.book);
      const i = pages.findIndex(x => x.id === id);
      const j = i + Number(el.dataset.value);
      if (i < 0 || j < 0 || j >= pages.length) break;
      const a = pages[i], b = pages[j];
      [a.order, b.order] = [b.order, a.order];
      Promise.all([dbPutPage(a), dbPutPage(b)]).then(refreshLibrary).then(() => openPageViewer(el.dataset.book, id));
      break;
    }
    case 'page-delete': openDeletePage(el.dataset.book, id); break;
    case 'page-delete-yes': dbDeletePage(id).then(refreshLibrary).then(closeModal).then(() => toast('Photo removed.')); break;
    case 'book-pick': openChapterPicker(id); break;
    case 'book-start': startBookAdventure(id, Number(el.dataset.value)); break;
    case 'book-option': bookPlayerAction(game.book?.options?.[Number(el.dataset.index)]); break;
    case 'book-say': bookPlayerAction(document.getElementById('book-say')?.value); break;
    case 'book-help': {
      const r = game.book?.roll;
      if (r && !busy) { r.help = r.help === el.dataset.hero ? false : el.dataset.hero; save(); render(); }
      break;
    }
    case 'book-roll': bookRoll(); break;
    case 'book-retry': if (game.book) bookTurn(game.book.lastEvent || 'Continue the adventure.'); break;
    case 'book-finish': finishBookPart(); break;
    case 'book-maps': openBookMaps(); break;
  }
});
