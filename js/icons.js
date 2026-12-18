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

  // ---- the rest of the game ----
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  cross: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path d="M7 4v16l13-8z"/><path d="M4 7v10" opacity=".5"/>',
  hourglass: '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/><path d="M9.5 18.5h5"/>',
  owl: '<path d="M5 9c0-3 3-5 7-5s7 2 7 5v6c0 3.5-3 6-7 6s-7-2.5-7-6z"/><path d="M5 6 3.5 3.5M19 6l1.5-2.5"/><circle cx="9" cy="10" r="2"/><circle cx="15" cy="10" r="2"/><path d="m11 13 1 1.5 1-1.5"/><path d="M9 17c1 1 5 1 6 0"/>',
  key: '<circle cx="7" cy="12" r="4"/><circle cx="7" cy="12" r="1.5"/><path d="M11 12h11M18 12v3M21 12v4"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/><path d="M12 3v2"/><path d="M2 9c.5-2 1.5-3.5 3-4.5M22 9c-.5-2-1.5-3.5-3-4.5"/>',
  bellOff: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/><path d="M12 3v2"/><path d="M3 3l18 18"/>',
  crest: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="m12 8 1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 14l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z"/>',
  arch: '<path d="M4 21V11c0-4.4 3.6-8 8-8s8 3.6 8 8v10"/><path d="M9 21v-6a3 3 0 0 1 6 0v6"/><path d="M2 21h20"/><path d="M12 3v2"/>',
  castle: '<path d="M3 21V9h3v2h2V9h3v3h2V9h3v2h2V9h3v12z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><path d="M5 9V5l1.5-2L8 5v4M16 9V5l1.5-2L19 5v4"/>',
  quill: '<path d="M20 3C11 4 6 10 5 19"/><path d="M20 3c-1 6-5 11-12 12"/><path d="M9.5 10.5 13 12"/><path d="M3 21l2-2"/>',
  frame: '<rect x="3" y="3" width="18" height="18" rx="1"/><rect x="6" y="6" width="12" height="12"/><path d="m6 16 4-4 3 3 2-2 3 3"/><circle cx="14.5" cy="9.5" r="1"/>',
  mask: '<path d="M4 5c5 2 11 2 16 0v6c0 5-3.5 9-8 9s-8-4-8-9z"/><path d="M7.5 10c.8-.8 2.2-.8 3 0M13.5 10c.8-.8 2.2-.8 3 0"/><path d="M9 15c1.5 1.5 4.5 1.5 6 0"/>',
  die: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/><path d="m8 9.5 4-2.3 4 2.3" opacity=".5"/>',
  swords: '<path d="M4 3h3l11 11-3 3L4 6z"/><path d="M20 3h-3L10.5 9.5M13.5 13.5 9 18l-3-3 2.5-2.5"/><path d="m14 18 3 3 2-2-3-3M3 19l2 2 3-3-2-2"/>',
  dagger: '<path d="M21 3l-1 5-8 8-4-4 8-8z"/><path d="M6 11l7 7"/><path d="M8.5 15.5 4 20"/><circle cx="3.5" cy="20.5" r="1"/>',
  shield: '<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M12 2v20M4.5 11h15"/>',
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-5 3-6 0 2 1 3 2 3-1-4 0-6 1-9z"/><path d="M12 21a2.5 2.5 0 0 1-2.5-2.5c0-1.5 1-2.5 2.5-4 1.5 1.5 2.5 2.5 2.5 4A2.5 2.5 0 0 1 12 21z"/>',
  moon: '<path d="M20 15A8.5 8.5 0 1 1 9 4a7 7 0 0 0 11 11z"/><path d="M17 4.5v3M15.5 6h3" opacity=".7"/>',
  clover: '<path d="M12 12C9 12 7 10 7 8a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 2-2 4-5 4z"/><path d="M12 12c0 3-2 5-4 5a2.5 2.5 0 0 1-1-5M12 12c0 3 2 5 4 5a2.5 2.5 0 0 0 1-5"/><path d="M12 12c1 4 2 7 4 10"/>',
  wolf: '<path d="M4 3l3 5 2-1h6l2 1 3-5 1 9-4 5-5 4-5-4-4-5z"/><path d="M9 12l1.5 1M15 12l-1.5 1"/><path d="M11 17h2l-1 1.5z"/>',
  star: '<path d="M12 2c.8 5 2 6.2 7 7-5 .8-6.2 2-7 7-.8-5-2-6.2-7-7 5-.8 6.2-2 7-7z"/><path d="M19 15c.3 2 .9 2.7 3 3-2.1.3-2.7 1-3 3-.3-2-.9-2.7-3-3 2.1-.3 2.7-1 3-3z"/>',
  bigstar: '<path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.2 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/>',
  leaf: '<path d="M5 19C4 10 10 4 20 4c0 10-6 16-15 15z"/><path d="M5 19 15 9M10 14H7M13 11V8"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3 7.5 9 12 21l4.5-12L15 3"/>',
  dragon: '<path d="M3 19c3-1 5-3 6-7 1 1.5 2.5 2 4 1.5-.5-3.5 1-7 5-10 0 3 1 5 3.5 6.5-2.5.5-4 2-4.5 4-1.5 0-3 1-3.5 3-3.5-.5-7 .5-10.5 2z"/><path d="M9 12c1.5 2.5 4 4 7 4.5M13 13.5c0-2 .5-4 2-6"/>',
  heart: '<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/><path d="M12 9v5M9.5 11.5h5"/>',
  heartBreak: '<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/><path d="m12 8-1.5 3 3 2-1.5 3"/>',
  burst: '<path d="m12 2 2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  steps: '<path d="M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0z"/><path d="M16 7c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z"/>',
  hands: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/><path d="M12 4V2M10.5 2.5h3" opacity=".6"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V3.5a1.5 1.5 0 0 1 3 0V10M14 10V5a1.5 1.5 0 0 1 3 0v8c0 5-3 8-7 8-3 0-5-2-6-5l-1.5-4a1.5 1.5 0 0 1 2.7-1.2L8 13"/>',
  bandage: '<rect x="2" y="8.5" width="20" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M10 10l4 4M9.5 12.5h.01M12 9.5h.01M14.5 11.5h.01M12 14.5h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  trophy: '<path d="M7 3h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4c0 3 1.5 4.5 3 5M17 5h3c0 3-1.5 4.5-3 5"/><path d="M12 13v4M8 21h8M9 17h6v4H9z"/>',
  arrowUp: '<path d="M12 21V4M5 11l7-7 7 7"/><path d="M8 21h8" opacity=".5"/>',
  breath: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  speech: '<path d="M4 4h16v11H9l-5 4z"/><path d="M8 8h8M8 11.5h5"/>',
  swirl: '<path d="M12 12a2 2 0 1 1 2-2 4 4 0 0 1-4 4 6 6 0 0 1-6-6"/><path d="M12 12a2 2 0 1 0-2 2 4 4 0 0 0 4-4 6 6 0 0 1 6 6"/>',
  halo: '<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M8 21v-6a4 4 0 0 1 8 0v6"/><circle cx="12" cy="10.5" r="2.5"/><path d="M6 21h12"/>',
  lantern: '<path d="M9 3h6M12 1.5V3M8 6h8l-1-3H9z"/><path d="M8 6c-1 2-1 10 0 12h8c1-2 1-10 0-12"/><path d="M12 9c-1.2 1.6-1.2 3.4 0 4.5 1.2-1.1 1.2-2.9 0-4.5z"/><path d="M7 18h10v2H7z"/>',
  rat: '<path d="M3 15c0-4 3-7 8-7 3 0 5 1 7 3l3 1-1 2-3 0c-1 2-3 3-6 3H6"/><circle cx="16" cy="11.5" r=".6"/><path d="M11 8c0-2 1-3 2.5-3S15 6.5 14 8.5"/><path d="M6 18c-3 0-4 1.5-3 3"/>',
  tent: '<path d="M12 3 2 20h20z"/><path d="M12 3v-1M12 2l3 1-3 1"/><path d="M12 9 8 20M12 9l4 11"/><path d="M5.5 14h13" opacity=".6"/>',
  egg: '<path d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z"/><path d="m6 13 3 2 3-3 3 3 3-2"/>',
  pick: '<path d="M4 8c5-5 11-5 16 0-5-2-11-2-16 0z"/><path d="M12 6 6 21"/><path d="m11 9 3 1"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M9 2h6M12 2v3M5 6 3.5 4.5M19 6l1.5-1.5"/>',
  horn: '<path d="M3 10v4l3-1 13 6V5L6 11z"/><path d="M19 5c2 2 2 12 0 14"/><path d="M7 13l1 5h2l-1-4.5"/>',
  steam: '<path d="M8 21c-2-2-2-4 0-6s2-4 0-6M12 21c-2-2-2-4 0-6s2-4 0-6M16 21c-2-2-2-4 0-6s2-4 0-6"/><path d="M8 5V3M12 5V3M16 5V3" opacity=".6"/>',
  downed: '<circle cx="12" cy="12" r="8"/><path d="m8 9 2 2M10 9l-2 2M14 9l2 2M16 9l-2 2"/><path d="M9 16c2-1 4-1 6 0"/>',
  skullPlain: '<path d="M5 11a7 7 0 0 1 14 0v3l-2 1.5V19H7v-3.5L5 14z"/><circle cx="9.5" cy="11.5" r="1.8"/><circle cx="14.5" cy="11.5" r="1.8"/><path d="M11 19v-2.5M13 19v-2.5M12 14l-.8 1.5h1.6z"/>',
  chest: '<path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v10H3z"/><path d="M3 11h18M10 11v3h4v-3"/><path d="M7 5v15M17 5v15" opacity=".5"/>',
  candle: '<path d="M12 2c-1.5 2-1.5 3.5 0 4.5 1.5-1 1.5-2.5 0-4.5z"/><path d="M12 6.5V9"/><rect x="9" y="9" width="6" height="10" rx="1"/><path d="M6 21h12M8 19h8"/>',
  ornament: '<path d="M12 3l3 9-3 9-3-9z"/><path d="M5 12h14"/>',
  zombie: '<path d="M6 10a6 6 0 0 1 12 0v4c0 3-2 6-6 6s-6-3-6-6z"/><path d="M8.5 10.5l2 1M15.5 10.5l-2 1"/><path d="M9 16h6M10 16v1.5M12 16v1.5M14 16v1.5"/><path d="M12 4v3M10 5l2 2 2-2" opacity=".6"/>',
  goblin: '<path d="M7 9a5 5 0 0 1 10 0v4c0 4-2.5 7-5 7s-5-3-5-7z"/><path d="M7 10 2 7l3 6M17 10l5-3-3 6"/><path d="M9.5 11l1.5.5M14.5 11l-1.5.5M10 16l1 1 1-1 1 1 1-1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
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

// ---- Every emoji in the game, drawn as a gothic line icon instead ----------------------
// Saved data (hero sigils, badges, old log lines) still holds the emoji; only the screen changes.
const EMOJI_ICONS = {
  // hero sigils
  '🛡': 'shield', '⚔': 'swords', '🔥': 'flame', '🌙': 'moon', '🍀': 'clover', '🐺': 'wolf',
  '🦉': 'owl', '⭐': 'bigstar', '🗡': 'dagger', '🌿': 'leaf', '💎': 'gem', '🐉': 'dragon', '🐲': 'dragon',
  // badges and powers
  '🤝': 'hands', '🎲': 'die', '🎭': 'mask', '🌟': 'bigstar', '💀': 'skullPlain', '🫱': 'hand', '✨': 'star',
  '👣': 'steps', '🩹': 'bandage', '💚': 'heart', '⚡': 'bolt', '🌈': 'sun', '🏆': 'trophy', '⬆': 'arrowUp',
  '🏅': 'crest', '💪': 'breath', '🗣': 'speech', '🌀': 'swirl', '🔮': 'crystal', '🙏': 'halo',
  // adventures and monsters
  '🏮': 'lantern', '🐀': 'rat', '🎪': 'tent', '🥚': 'egg', '⛏': 'pick', '🕰': 'clock', '🧟': 'zombie',
  '👹': 'goblin', '👺': 'goblin', '⚙': 'key', '📯': 'horn', '♨': 'steam', '💡': 'lantern',
  // the screens
  '⏸': 'hourglass', '▶': 'play', '◀': 'back', '⏹': 'stop', '✕': 'close', '✖': 'close', '✘': 'cross', '❌': 'cross',
  '✔': 'check', '✅': 'check', '✓': 'check', '🗑': 'coffin', '🖼': 'frame', '✏': 'quill', '✍': 'quill', '↺': 'undo',
  '↩': 'undo', '🔁': 'undo', '🔊': 'bell', '🔇': 'bellOff', '🔉': 'bell', '🏰': 'castle', '💾': 'seal', '📂': 'chest',
  '🔒': 'lock', '🔓': 'unlock', '🔑': 'key', '📜': 'scroll', '📚': 'tome', '📖': 'tomeOpen', '📕': 'tome',
  '🗺': 'map', '🏔': 'peak', '🌊': 'wave', '☁': 'cloud', '⚠': 'warn', '➕': 'add', '💥': 'burst', '💔': 'heartBreak',
  '😵': 'downed', '🕯': 'candle', '🦊': 'wolf',
};
const EMOJI_RE = /(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*|[\u2715\u2718\u21BA\u2713])\uFE0F?/gu;
const hasEmoji = text => { EMOJI_RE.lastIndex = 0; return EMOJI_RE.test(text); };

function emojiIcon(e) {
  const name = EMOJI_ICONS[e.replace(/\uFE0F/g, '').split('\u200D')[0]];
  return name ? gicon(name, 'gx') : '';
}

// Text with its emoji swapped for icons, as HTML (the rest is escaped).
function iconText(text) {
  const safe = String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return safe.replace(EMOJI_RE, m => emojiIcon(m)).replace(/^\s+/, '');
}

// Text with its emoji taken out (for places that can't hold a picture, like a menu <option>).
const noEmoji = text => String(text).replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();

// Walk new text on the page and swap any emoji for an icon. Runs after every redraw.
const ICON_SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg', 'TITLE']);
function iconizeTree(root) {
  if (!root || ICON_SKIP.has(root.nodeName)) return;
  if (root.nodeType === 3) { iconizeTextNode(root); return; }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      for (let el = n.parentNode; el && el !== root.parentNode; el = el.parentNode) if (ICON_SKIP.has(el.nodeName)) return NodeFilter.FILTER_REJECT;
      return hasEmoji(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(iconizeTextNode);
  if (root.querySelectorAll) root.querySelectorAll('option').forEach(o => { if (hasEmoji(o.textContent)) o.textContent = noEmoji(o.textContent); });
}
function iconizeTextNode(node) {
  const parent = node.parentNode;
  if (!parent || !hasEmoji(node.nodeValue)) return;
  for (let el = parent; el; el = el.parentNode) if (ICON_SKIP.has(el.nodeName)) return;
  const span = document.createElement('span');
  span.innerHTML = iconText(node.nodeValue.replace(/^(\s*)/, '$1'));
  const frag = document.createDocumentFragment();
  if (/^\s/.test(node.nodeValue)) frag.appendChild(document.createTextNode(' '));
  while (span.firstChild) frag.appendChild(span.firstChild);
  parent.replaceChild(frag, node);
}

function startIconWatch() {
  const watch = el => {
    if (!el) return;
    iconizeTree(el);
    new MutationObserver(list => list.forEach(m => {
      if (m.type === 'characterData') iconizeTextNode(m.target);
      else m.addedNodes.forEach(iconizeTree);
    })).observe(el, { childList: true, subtree: true, characterData: true });
  };
  watch(document.body);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startIconWatch);
else startIconWatch();
