// Gothic line icons for the 📚 My D&D books screen (drawn in the lantern colour, like the Menu).
// Each one is a few SVG strokes on a 24x24 grid. gicon('name') returns the <svg> as HTML.
// Display only: stored book data (like book.icon) is never changed by these.

const GOTHIC_ICONS = {
  // a closed tome with a clasp
  tome: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M19 9h-2.5v3H19"/><path d="M9 7h5M9 10h4"/>',
  // an open book with a ribbon
  tomeOpen: '<path d="M2 5c3-1 7-1 10 1.5C15 4 19 4 22 5v14c-3-1-7-1-10 1.5C9 18 5 18 2 19z"/><path d="M12 6.5v14"/><path d="M16 4.6V10l1.5-1.2L19 10V4.7"/>',
  // a storm cloud
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z"/><path d="M12 13v8M9.5 18.5 12 21l2.5-2.5"/>',
  // a seer's crystal ball on a stand
  crystal: '<circle cx="12" cy="10" r="7"/><path d="M8 7.5a4.5 4.5 0 0 1 3-2"/><path d="M7 19h10l-1.5-3h-7z"/><path d="M5 21h14"/>',
  // a warning sigil
  warn: '<path d="M12 3 2 20h20z"/><path d="M12 9v5"/><path d="M12 17h.01"/>',
  // pointed arrows for back and forward
  back: '<path d="M15 4 7 12l8 8"/><path d="M11 4 3 12l8 8" opacity=".45"/>',
  forward: '<path d="m9 4 8 8-8 8"/><path d="m13 4 8 8-8 8" opacity=".45"/>',
  // a snowy mountain peak (Icespire)
  peak: '<path d="M2 20 9 7l4 6 2-3 7 10z"/><path d="m7 10.7 2 1.3 1.6-1.4 1.4 1.4"/>',
  // a curling sea wave (Stormwreck)
  wave: '<path d="M2 16c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/><path d="M2 20c2 0 2-2 4-2s2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2"/><path d="M5 12c0-4 3-7 7-7 3 0 5 2 5 4.5S15 13 13 12.5s-2-2.5 0-3"/>',
  // a cross pattée, for "add"
  add: '<path d="M10 3h4l-1 7 7-1v4l-7-1 1 7h-4l1-7-7 1V9l7 1z"/>',
  // a rolled scroll (story pages)
  scroll: '<path d="M6 4h12a2 2 0 0 1 0 4h-1v10a3 3 0 0 1-3 3H6"/><path d="M6 4a2 2 0 0 0-2 2v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3V8h7"/><path d="M10 12h4M10 15.5h4"/>',
  // a horned skull (monster sheets)
  skull: '<path d="M6 11a6 6 0 0 1 12 0v3l-1.5 1.5V19h-9v-3.5L6 14z"/><path d="M6.5 8C4 7 3 5 3.5 2.5 5 5 7 5.5 8 5.6M17.5 8C20 7 21 5 20.5 2.5 19 5 17 5.5 16 5.6"/><circle cx="9.5" cy="12" r="1.5"/><circle cx="14.5" cy="12" r="1.5"/><path d="M11 19v-2M13 19v-2"/>',
  // a folded map with a route
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/><path d="m5.5 13 1.5-2 1 .5" opacity=".7"/>',
  // a drawn sword (play)
  sword: '<path d="M14.5 3H21v6.5L10 20.5 3.5 14z"/><path d="m6 11.5 6.5 6.5"/><path d="M4.5 17.5 2.5 21.5 6.5 19.5"/>',
  // a stop sigil
  stop: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 9h6v6H9z"/>',
  // a coffin (delete)
  coffin: '<path d="M9 2h6l3 6-2 14H8L6 8z"/><path d="M12 7v7M9.5 9.5h5"/>',
  // a tick
  check: '<path d="m4 12.5 5 5L20 6"/>',
  // padlocks
  lock: '<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/><path d="M12 14v3"/>',
  // a wax seal (save)
  seal: '<circle cx="12" cy="11" r="6.5"/><path d="M12 7.5 13 10l2.5.3-1.9 1.7.5 2.5L12 13.3 9.9 14.5l.5-2.5-1.9-1.7L11 10z"/><path d="m8.5 16.5-1.5 5 2.5-1.2 1 2.2 1.5-4.5M15.5 16.5l1.5 5-2.5-1.2-1 2.2-1.5-4.5"/>',
  // a curving return arrow
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  // a four-pointed star (gather a party)
  star: '<path d="M12 2c.8 5 2 6.2 7 7-5 .8-6.2 2-7 7-.8-5-2-6.2-7-7 5-.8 6.2-2 7-7z"/><path d="M19 15c.3 2 .9 2.7 3 3-2.1.3-2.7 1-3 3-.3-2-.9-2.7-3-3 2.1-.3 2.7-1 3-3z"/>',
};

function gicon(name, cls) {
  const d = GOTHIC_ICONS[name] || GOTHIC_ICONS.tome;
  return `<svg class="g-icon${cls ? ' ' + cls : ''}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}

// The picture for a book on the shelf, chosen by its preset (the stored emoji stays as it is).
function bookGlyph(book, cls) {
  const name = book && book.preset === 'icespire' ? 'peak' : book && book.preset === 'stormwreck' ? 'wave' : 'tome';
  return gicon(name, cls);
}

// The picture for each kind of page photo.
const PAGE_GLYPHS = { story: 'scroll', monster: 'skull', map: 'map' };
function pageGlyph(kind, cls) { return gicon(PAGE_GLYPHS[kind] || 'scroll', cls); }
