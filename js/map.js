// map.js — the map on the table during book adventures, with fog of war.
//
// The map is a photo of a map page from the players' own book (it never leaves
// this iPad). Fog hides the parts the party hasn't explored yet. Whoever is
// helping run the game taps "Uncover" and rubs the fog away with a finger as
// the heroes explore. The fog is saved with the adventure, so pausing keeps it.
//
// The fog is a small grid (FOG_COLS × FOG_ROWS cells) stored as a string of
// 0s (hidden) and 1s (uncovered). Drawn on a tiny canvas and stretched over the
// map, the browser's smoothing gives the fog soft edges for free.

const FOG_COLS = 40;
const FOG_ROWS = 30;
const mapUrls = {};       // page id → object URL for the full-size photo
let mapTool = null;       // null | 'uncover' | 'cover'

function mapPages() { return game.book ? pagesOf(game.book.bookId).filter(p => p.kind === 'map') : []; }

function currentMapPage() {
  const b = game.book;
  if (!b || !b.mapPage) return null;
  return mapPages().find(p => p.id === b.mapPage) || null;
}

function mapUrl(page) {
  if (!mapUrls[page.id]) mapUrls[page.id] = URL.createObjectURL(page.image);
  return mapUrls[page.id];
}

function fogFor(pageId) {
  const b = game.book;
  b.fog = b.fog || {};
  const size = FOG_COLS * FOG_ROWS;
  if (typeof b.fog[pageId] !== 'string' || b.fog[pageId].length !== size) b.fog[pageId] = '0'.repeat(size);
  return b.fog[pageId];
}

// Show a map on the table (from the Dungeon Master's pick or the Maps button).
function showMapPage(pageId, quiet) {
  const b = game.book;
  if (!b || b.mapPage === pageId) return;
  b.mapPage = pageId;
  fogFor(pageId);
  if (!quiet) toast('🗺️ A new map is on the table. Uncover it as you explore!');
}

// The picture area above the story: the map, or the mini to put on the table.
function bookVisualHtml() {
  const b = game.book;
  const page = currentMapPage();
  if (page) {
    const label = page.label || 'Map';
    return `
      <div class="visual map-visual">
        <div class="map-stage" id="map-stage">
          <div class="map-frame" id="map-frame">
            <img id="map-img" src="${mapUrl(page)}" alt="${esc(label)}, with unexplored parts hidden" draggable="false">
            <canvas id="fog" width="${FOG_COLS}" height="${FOG_ROWS}" aria-hidden="true"></canvas>
          </div>
        </div>
        <div class="map-tools" role="toolbar" aria-label="Map tools">
          <button class="map-tool ${mapTool === 'uncover' ? 'on' : ''}" data-action="map-tool" data-value="uncover" aria-pressed="${mapTool === 'uncover'}">Uncover</button>
          <button class="map-tool ${mapTool === 'cover' ? 'on' : ''}" data-action="map-tool" data-value="cover" aria-pressed="${mapTool === 'cover'}">Cover</button>
          <button class="map-tool" data-action="map-fog" data-value="1">Show all</button>
          <button class="map-tool" data-action="map-fog" data-value="0">Hide all</button>
          ${mapPages().length > 1 ? '<button class="map-tool" data-action="book-maps">Maps</button>' : ''}
        </div>
        ${mapTool ? `<div class="map-hint">${mapTool === 'uncover' ? 'Rub the map with a finger to clear the fog.' : 'Rub the map to put fog back.'} Tap <b>${mapTool === 'uncover' ? 'Uncover' : 'Cover'}</b> again when you're done.</div>` : ''}
      </div>`;
  }
  const mini = MONSTERS[b.mini];
  if (mini && mini.art) return miniVisualHtml(mini);
  if (mapPages().length) {
    return `<div class="visual map-empty"><p>Your book has ${mapPages().length === 1 ? 'a map' : 'maps'}. The Dungeon Master puts one on the table when the heroes get there.</p><button class="big" data-action="book-maps">🗺️ Choose a map</button></div>`;
  }
  return '';
}

function miniVisualHtml(mini) {
  return `<figure class="visual mini-visual"><img src="${esc(mini.art)}" alt=""><figcaption><span>Put this mini on the table</span><b>${esc(mini.name)}</b></figcaption></figure>`;
}

// ---- Drawing the fog and fitting the map --------------------------------------------

function drawFog() {
  const canvas = document.getElementById('fog');
  const page = currentMapPage();
  if (!canvas || !page) return;
  const fog = fogFor(page.id);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(FOG_COLS, FOG_ROWS);
  for (let i = 0; i < fog.length; i++) {
    const o = i * 4;
    img.data[o] = 7; img.data[o + 1] = 6; img.data[o + 2] = 9;
    img.data[o + 3] = fog[i] === '1' ? 0 : 255;
  }
  ctx.putImageData(img, 0, 0);
}

// Make the map as big as it can be inside its area without stretching it.
function fitMap() {
  const stage = document.getElementById('map-stage');
  const frame = document.getElementById('map-frame');
  const img = document.getElementById('map-img');
  if (!stage || !frame || !img || !img.naturalWidth) return;
  const ratio = img.naturalWidth / img.naturalHeight;
  const w = stage.clientWidth - 20, h = stage.clientHeight - 20; // minus the padding
  const fitW = Math.min(w, h * ratio);
  frame.style.width = Math.round(fitW) + 'px';
  frame.style.height = Math.round(fitW / ratio) + 'px';
}

function setupMap() {
  const img = document.getElementById('map-img');
  if (!img) return;
  if (img.complete) fitMap(); else img.addEventListener('load', fitMap, { once: true });
  drawFog();
  const frame = document.getElementById('map-frame');
  frame.classList.toggle('brushing', Boolean(mapTool));
  let drawing = false;
  const brush = event => {
    const page = currentMapPage();
    if (!page || !mapTool) return;
    const rect = frame.getBoundingClientRect();
    const cx = ((event.clientX - rect.left) / rect.width) * FOG_COLS;
    const cy = ((event.clientY - rect.top) / rect.height) * FOG_ROWS;
    const radius = 2.2;
    const fog = fogFor(page.id).split('');
    const value = mapTool === 'uncover' ? '1' : '0';
    let changed = false;
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (x < 0 || y < 0 || x >= FOG_COLS || y >= FOG_ROWS) continue;
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > radius * radius) continue;
        const i = y * FOG_COLS + x;
        if (fog[i] !== value) { fog[i] = value; changed = true; }
      }
    }
    if (changed) { game.book.fog[page.id] = fog.join(''); drawFog(); }
  };
  frame.addEventListener('pointerdown', event => {
    if (!mapTool) return;
    drawing = true;
    frame.setPointerCapture(event.pointerId);
    brush(event);
    event.preventDefault();
  });
  frame.addEventListener('pointermove', event => { if (drawing) brush(event); });
  const stop = () => { if (drawing) { drawing = false; save(); } };
  frame.addEventListener('pointerup', stop);
  frame.addEventListener('pointercancel', stop);
}

window.addEventListener('resize', fitMap);

// ---- Choosing a map -------------------------------------------------------------------------

function openMapPicker() {
  const maps = mapPages();
  if (!maps.length) return;
  const b = game.book;
  openModal(`<h3>🗺️ Which map is on the table?</h3>
    <p class="small">These are the Dungeon Master's maps from your book, so they may show secrets. The table only sees the parts you uncover.</p>
    <div class="map-pick">${maps.map(p => `
      <button class="map-pick-btn ${b.mapPage === p.id ? 'on' : ''}" data-action="map-show" data-id="${p.id}">
        <img src="${thumbUrl(p)}" alt=""><span>${esc(p.label || 'Map')}${b.mapPage === p.id ? ' · on the table' : ''}</span>
      </button>`).join('')}</div>
    ${b.mapPage ? '<div class="button-row"><button class="big" data-action="map-show" data-id="">Take the map off the table</button></div>' : ''}`);
}

document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el || !game.book) return;
  switch (el.dataset.action) {
    case 'map-tool':
      mapTool = mapTool === el.dataset.value ? null : el.dataset.value;
      render();
      break;
    case 'map-fog': {
      const page = currentMapPage();
      if (!page) break;
      if (el.dataset.value === '0' && !confirm('Hide the whole map again?')) break;
      game.book.fog[page.id] = el.dataset.value.repeat(FOG_COLS * FOG_ROWS);
      save(); drawFog();
      break;
    }
    case 'map-show':
      game.book.mapPage = el.dataset.id || null;
      if (el.dataset.id) fogFor(el.dataset.id);
      mapTool = null;
      closeModal(); save(); render();
      break;
  }
});
