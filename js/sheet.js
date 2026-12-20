// sheet.js — the full character sheet: armour, saving throws, every skill,
// weapons, spells and spell slots, features, equipment and the hero's voice.
//
// The numbers here come from the same rules the game rolls with (state.js and
// roster.js), so what the sheet shows is what the dice use. Weapons, spells and
// gear are the standard starting kit for each class, kept simple for beginners.

// ---- Starting kit for each class -------------------------------------------------

const CLASS_KIT = {
  fighter: {
    armor: { name: 'Chain mail and shield', base: 16, dex: 0, shield: 2 },
    saves: ['str', 'con'],
    weapons: [
      { name: 'Longsword', ability: 'str', die: '1d8', kind: 'slashing', range: 'melee' },
      { name: 'Handaxe', ability: 'str', die: '1d6', kind: 'slashing', range: 'melee or thrown 20 ft' },
      { name: 'Light crossbow', ability: 'dex', die: '1d8', kind: 'piercing', range: 'ranged 80 ft' },
    ],
    features: [
      { name: 'Fighting Style', blurb: 'Trained for battle: comfortable in heavy armour with any weapon.' },
    ],
    equipment: 'Chain mail, shield, longsword, 2 handaxes, light crossbow with 20 bolts, explorer\'s pack',
    gold: 10,
  },
  wizard: {
    armor: { name: 'No armour', base: 10, dex: 99, shield: 0 },
    saves: ['int', 'wis'],
    weapons: [
      { name: 'Quarterstaff', ability: 'str', die: '1d6', kind: 'bludgeoning', range: 'melee' },
      { name: 'Dagger', ability: 'finesse', die: '1d4', kind: 'piercing', range: 'melee or thrown 20 ft' },
    ],
    features: [
      { name: 'Spellbook', blurb: 'Learns spells by copying them into a book. Lose the book, lose the spells!' },
      { name: 'Arcane Recovery', blurb: 'Once a day, after a short rest, get one used spell slot back.' },
    ],
    spells: {
      ability: 'int',
      cantrips: [
        { name: 'Fire Bolt', note: 'spell attack, 1d10 fire, 120 ft' },
        { name: 'Mage Hand', note: 'a ghostly hand lifts and carries' },
        { name: 'Light', note: 'make an object glow like a torch' },
      ],
      byLevel: {
        1: [
          { name: 'Magic Missile', note: '3 glowing darts that never miss, 1d4+1 each' },
          { name: 'Shield', note: 'reaction: +5 Armor until your next turn' },
          { name: 'Sleep', note: 'weak creatures fall asleep' },
        ],
        2: [{ name: 'Misty Step', note: 'teleport 30 ft in a puff of silver mist' }],
        3: [{ name: 'Fireball', note: 'a roaring explosion, 8d6 fire' }],
      },
    },
    equipment: 'Spellbook, quarterstaff, dagger, component pouch, scholar\'s pack',
    gold: 15,
  },
  rogue: {
    armor: { name: 'Leather armour', base: 11, dex: 99, shield: 0 },
    saves: ['dex', 'int'],
    weapons: [
      { name: 'Shortsword', ability: 'finesse', die: '1d6', kind: 'piercing', range: 'melee' },
      { name: 'Shortbow', ability: 'dex', die: '1d6', kind: 'piercing', range: 'ranged 80 ft' },
      { name: 'Dagger', ability: 'finesse', die: '1d4', kind: 'piercing', range: 'melee or thrown 20 ft' },
    ],
    features: [
      { name: 'Sneak Attack', blurb: h => `Once a turn, deal an extra ${Math.ceil((h.level || 1) / 2)}d6 damage when a friend is next to your target or you have advantage.` },
      { name: 'Thieves\' Cant', blurb: 'A secret language of slang and hidden signs that only rogues understand.' },
    ],
    equipment: 'Leather armour, shortsword, shortbow with 20 arrows, 2 daggers, thieves\' tools, burglar\'s pack',
    gold: 15,
  },
  cleric: {
    armor: { name: 'Scale mail and shield', base: 14, dex: 2, shield: 2 },
    saves: ['wis', 'cha'],
    weapons: [
      { name: 'Mace', ability: 'str', die: '1d6', kind: 'bludgeoning', range: 'melee' },
      { name: 'Light crossbow', ability: 'dex', die: '1d8', kind: 'piercing', range: 'ranged 80 ft' },
    ],
    features: [
      { name: 'Holy Symbol', blurb: 'Prays each morning for the spells of the day, and casts them through a holy symbol.' },
    ],
    spells: {
      ability: 'wis',
      cantrips: [
        { name: 'Sacred Flame', note: 'radiant fire from above, 1d8 (target makes a DEX save)' },
        { name: 'Guidance', note: 'a friend adds 1d4 to one ability check' },
        { name: 'Light', note: 'make an object glow like a torch' },
      ],
      byLevel: {
        1: [
          { name: 'Cure Wounds', note: 'touch a friend to heal 1d8 + WIS' },
          { name: 'Healing Word', note: 'heal a friend you can see, 1d4 + WIS' },
          { name: 'Bless', note: 'up to 3 friends add 1d4 to attacks and saves' },
        ],
        2: [{ name: 'Spiritual Weapon', note: 'a floating weapon of force fights for you' }],
        3: [{ name: 'Spirit Guardians', note: 'protective spirits hurt nearby foes' }],
      },
    },
    equipment: 'Scale mail, shield, mace, light crossbow with 20 bolts, holy symbol, priest\'s pack',
    gold: 15,
  },
};

const RACE_INFO = {
  human: { speed: 30, languages: 'Common and one more of your choice',
    traits: [{ name: 'Versatile', blurb: '+1 to every ability score. Humans can turn their hand to anything.' }] },
  elf: { speed: 30, languages: 'Common and Elvish',
    traits: [
      { name: 'Darkvision', blurb: 'Sees in darkness up to 60 ft, in shades of grey.' },
      { name: 'Fey Ancestry', blurb: 'Hard to charm, and magic can\'t put you to sleep.' },
      { name: 'Trance', blurb: 'Rests by meditating for 4 hours instead of sleeping.' },
    ] },
  dwarf: { speed: 25, languages: 'Common and Dwarvish',
    traits: [
      { name: 'Darkvision', blurb: 'Sees in darkness up to 60 ft, in shades of grey.' },
      { name: 'Dwarven Resilience', blurb: 'Tough against poison: advantage on saves against it.' },
      { name: 'Stonecunning', blurb: 'Knows stonework: who built it, how old it is, where it\'s weak.' },
    ] },
  halfling: { speed: 25, languages: 'Common and Halfling',
    traits: [
      { name: 'Lucky', blurb: 'Roll a 1 on the d20 and the game rerolls it for you.' },
      { name: 'Brave', blurb: 'Hard to frighten: advantage on saves against fear.' },
      { name: 'Nimble', blurb: 'Can slip past creatures bigger than you.' },
    ] },
};

// Spell slots by level for a beginner caster: [1st, 2nd, 3rd].
const SPELL_SLOTS = { 1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2] };

// ---- Numbers worked out from the hero ----------------------------------------------

function armorClass(hero) {
  const kit = CLASS_KIT[hero.cls];
  if (!kit) return 10 + mod(hero.scores.dex);
  return kit.armor.base + Math.min(mod(hero.scores.dex), kit.armor.dex) + kit.armor.shield;
}

function saveBonus(hero, ability) {
  const trained = (CLASS_KIT[hero.cls]?.saves || []).includes(ability);
  return { total: mod(hero.scores[ability]) + (trained ? profBonus(hero.level || 1) : 0), trained };
}

function weaponLine(hero, w) {
  const ability = w.ability === 'finesse' ? (mod(hero.scores.dex) >= mod(hero.scores.str) ? 'dex' : 'str') : w.ability;
  const m = mod(hero.scores[ability]);
  return { ...w, ability, hit: m + profBonus(hero.level || 1), damage: `${w.die}${m ? signed(m) : ''}` };
}

function spellSlots(hero) { return CLASS_KIT[hero.cls]?.spells ? (SPELL_SLOTS[hero.level || 1] || [2]) : []; }

// Spells this hero knows at their level.
function knownSpells(hero) {
  const s = CLASS_KIT[hero.cls]?.spells;
  if (!s) return null;
  const slots = spellSlots(hero);
  const levels = slots.map((_, i) => ({ level: i + 1, spells: s.byLevel[i + 1] || [] }));
  return { ability: s.ability, cantrips: s.cantrips, levels };
}

// A one-line summary for the AI Dungeon Master.
function spellSummary(hero) {
  const k = knownSpells(hero);
  if (!k) return '';
  const used = hero.slotsUsed || [];
  const slots = spellSlots(hero).map((n, i) => `${n - (used[i] || 0)}/${n} level-${i + 1}`).join(', ');
  return `Spells: cantrips ${k.cantrips.map(c => c.name).join(', ')}; ${k.levels.map(l => l.spells.map(x => x.name).join(', ')).filter(Boolean).join(', ')} (slots left ${slots}).`;
}

// ---- The sheet ------------------------------------------------------------------------

function sheetVoiceSection(r, hero) {
  const useEleven = elevenConfigured();
  if (!voice.supported && !useEleven) return '';
  const v = heroVoice(r);
  if (!voice.voices.length) loadVoices();
  const options = voice.voices.map(x => `<option value="${esc(x.name)}" ${x.name === v.name ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  const target = hero && hero.id && game.party.includes(hero) ? `data-hero="${hero.id}"` : '';
  const roster = r.id && String(r.id).startsWith('r') ? `data-roster="${esc(r.id)}"` : (hero?.rosterId ? `data-roster="${esc(hero.rosterId)}"` : '');
  // ElevenLabs voice: "Automatic" picks one that no one else in the party is using.
  const auto = elevenAutoHeroVoice(hero && game.party.includes(hero) ? hero : r);
  const elevenPicker = useEleven ? `
      <label class="sr-only" for="hero-eleven">ElevenLabs voice</label>
      <select id="hero-eleven" ${target} ${roster}>
        <option value="" ${v.eleven ? '' : 'selected'}>Automatic (${esc(elevenVoiceName(auto))})</option>${ELEVEN_VOICES.map(x => `<option value="${x.id}" ${x.id === v.eleven ? 'selected' : ''}>${esc(x.name)} (${esc(x.about)})</option>`).join('')}
      </select>` : '';
  const devicePicker = voice.supported ? `
      ${useEleven ? '<div class="small">iPad voice, used if ElevenLabs can\'t be reached:</div>' : ''}
      <label class="sr-only" for="hero-voice">iPad voice</label>
      <select id="hero-voice" data-voice-field="name" ${target} ${roster}>
        <option value="" ${v.name ? '' : 'selected'}>Same as the narrator</option>${options}
      </select>
      <div class="segmented pitch">${['low', 'normal', 'high'].map(p => `<button class="seg ${v.pitch === p ? 'on' : ''}" data-action="hero-pitch" data-value="${p}" ${target} ${roster}>${p === 'low' ? 'Deep' : p === 'high' ? 'High' : 'Normal'}</button>`).join('')}</div>` : '';
  return `
    <div class="sheet-block voice-block">
      <div class="sheet-label">${esc(r.name)}'s voice</div>
      ${elevenPicker}
      ${devicePicker}
      <button class="big small-big" data-action="hero-voice-test" ${target} ${roster}>🔊 Hear ${esc(r.name)}</button>
      <p class="small">Used when ${esc(r.name)} speaks a line in the story.${useEleven ? '' : ' Add an ElevenLabs key in ⚙️ Settings for lifelike character voices.'}</p>
    </div>`;
}

// `record` is the saved hero (Hall of Heroes); `inGame` is the live hero in an adventure.
function heroSheetHtml(record, inGame) {
  const r = record || inGame;
  const hero = inGame || buildHero(r, 0);
  hero.voice = r.voice || hero.voice;
  const level = hero.level || 1;
  const kit = CLASS_KIT[hero.cls] || {};
  const race = RACE_INFO[hero.race] || { speed: 30, traits: [], languages: 'Common' };
  const prof = profBonus(level);
  const perks = perksFor(hero.cls, level);
  const next = level < MAX_LEVEL ? (LEVEL_PERKS[hero.cls] || {})[level + 1] : null;
  const pct = Math.max(0, Math.round((hero.hp / hero.maxHp) * 100));
  const passive = 10 + skillBonus(hero, 'perception').total;
  const spells = knownSpells(hero);
  const slotMax = spellSlots(hero);
  const used = inGame ? (inGame.slotsUsed || []) : [];
  const powers = inGame ? inGame.powers || [] : perks.powers.map(id => ({ id, used: false }));
  const deeds = record?.deeds || [];
  const features = [
    ...race.traits.map(t => ({ ...t, from: RACES[hero.race].name })),
    ...(kit.features || []).map(f => ({ name: f.name, blurb: typeof f.blurb === 'function' ? f.blurb(hero) : f.blurb, from: CLASSES[hero.cls].name })),
    ...perks.list.filter(p => !LEVEL_PERKS[hero.cls][p.level]?.power).map(p => ({ name: p.name, blurb: p.blurb, from: `level ${p.level}` })),
  ];

  const hpRow = inGame ? `
      <div class="hp-row">
        <button class="hp-btn" data-action="hp-adjust" data-hero="${inGame.id}" data-value="-1" aria-label="Lose 1 hit point">−</button>
        <div class="hp-bar big-hp" aria-label="Hit points"><div style="width:${pct}%"></div><span>${inGame.down ? 'Knocked out' : `HP ${inGame.hp} / ${inGame.maxHp}`}</span></div>
        <button class="hp-btn" data-action="hp-adjust" data-hero="${inGame.id}" data-value="1" aria-label="Gain 1 hit point">+</button>
      </div>` : `<div class="hall-sub">Hit points ${hero.maxHp}</div>`;

  return `
  <div class="sheet" style="--hero:${hero.color}">
    <div class="sheet-cols">
      <div class="sheet-col">
        <div class="sheet-head">
          ${portraitSVG(r, 112)}
          <div>
            <h3>${esc(r.name)}</h3>
            <div class="hall-sub">Level ${level} ${RACES[hero.race].name} ${CLASSES[hero.cls].name}</div>
            <div class="hall-sub">${esc(r.pronouns || 'they/them')} · played by ${esc(r.player || '?')}</div>
            ${record ? xpBar(record) : ''}
          </div>
        </div>
        ${hpRow}
        <div class="tiles">
          <div class="tile"><b>${armorClass(hero)}</b>Armor</div>
          <div class="tile"><b>${race.speed} ft</b>Speed</div>
          <div class="tile"><b>${signed(mod(hero.scores.dex))}</b>Initiative</div>
          <div class="tile"><b>+${prof}</b>Proficiency</div>
        </div>
        <div class="sheet-label">Abilities</div>
        <div class="ability-grid">${Object.keys(ABILITIES).map(k => `
          <div class="ability-box" title="${esc(ABILITIES[k].blurb)}"><span>${ABILITIES[k].short}</span><b>${signed(mod(hero.scores[k]))}</b><small>score ${hero.scores[k]}</small></div>`).join('')}
        </div>
        ${sheetVoiceSection(r, inGame)}
      </div>

      <div class="sheet-col mid">
        <div class="sheet-label">Saving throws</div>
        <div class="save-grid">${Object.keys(ABILITIES).map(k => { const s = saveBonus(hero, k); return `<div class="${s.trained ? 'trained' : ''}"><span>${s.trained ? '●' : '○'} ${ABILITIES[k].short}</span><b>${signed(s.total)}</b></div>`; }).join('')}</div>
        <div class="sheet-label">Skills <small>(● = trained)</small></div>
        <div class="skill-list">${Object.keys(SKILLS).map(k => { const b = skillBonus(hero, k); return `<div class="${b.prof ? 'trained' : ''}"><span>${b.prof ? '●' : '○'} ${SKILLS[k].name} <small>${ABILITIES[SKILLS[k].ability].short}</small></span><b>${signed(b.total)}</b></div>`; }).join('')}</div>
        <p class="small">Passive Perception ${passive} · Languages: ${esc(race.languages)}</p>
      </div>

      <div class="sheet-col">
        <div class="sheet-label">Weapons &amp; attacks</div>
        <div class="weapon-list">${(kit.weapons || []).map(w => { const x = weaponLine(hero, w); return `<div class="weapon"><span><b>${x.name}</b> <small>${x.range}</small></span><span>${signed(x.hit)} to hit · ${x.damage} ${x.kind}</span></div>`; }).join('')}</div>
        ${spells ? `
        <div class="sheet-label">Spells <small>save DC ${8 + prof + mod(hero.scores[spells.ability])} · spell attack ${signed(prof + mod(hero.scores[spells.ability]))}</small></div>
        <div class="spell-group"><div class="spell-head">Cantrips <small>cast any time</small></div>
          <div class="spell-list">${spells.cantrips.map(s => `<div class="spell"><b>${s.name}</b><small>${s.note}</small></div>`).join('')}</div></div>
        ${spells.levels.map(l => `
        <div class="spell-group"><div class="spell-head">Level ${l.level} spells
          <span class="slots" aria-label="Level ${l.level} spell slots">${Array.from({ length: slotMax[l.level - 1] }, (_, i) => {
            const left = slotMax[l.level - 1] - (used[l.level - 1] || 0);
            const full = i < left;
            return inGame ? `<button class="slot ${full ? 'full' : ''}" data-action="spell-slot" data-hero="${inGame.id}" data-value="${l.level}" data-full="${full}" aria-label="${full ? 'Use' : 'Get back'} a level ${l.level} slot"></button>` : '<span class="slot full"></span>';
          }).join('')}</span></div>
          <div class="spell-list">${l.spells.map(s => `<div class="spell"><b>${s.name}</b><small>${s.note}</small></div>`).join('')}</div></div>`).join('')}
        <p class="small">Casting a levelled spell uses a slot: tap a glowing gem to spend it. Slots come back after a long rest (each new adventure).</p>` : ''}
        ${powers.length ? `<div class="sheet-label">Powers <small>once per adventure</small></div>
        <div class="power-list">${powers.map(p => { const pw = POWERS[p.id]; return `<div class="power-row"><div><b>${pw.icon} ${pw.name}</b><small>${esc(pw.blurb)}</small></div>${inGame && pw.kind === 'heal' && !p.used ? `<button class="big small-big primary" data-action="power" data-hero="${inGame.id}" data-power="${p.id}">Use</button>` : p.used ? '<span class="used-tag">Used</span>' : ''}</div>`; }).join('')}</div>` : ''}
        <div class="sheet-label">Features &amp; traits</div>
        <div class="feature-list">${features.map(f => `<div><b>${esc(f.name)}.</b> ${esc(f.blurb)} <small>(${esc(f.from)})</small></div>`).join('')}
          ${next ? `<div class="locked">🔒 <b>${esc(perkName(next))}</b> at level ${level + 1}: ${esc(perkBlurb(next))}</div>` : ''}</div>
        <div class="sheet-label">Equipment</div>
        <p class="equipment">${esc(kit.equipment || '')}, <b>${kit.gold || 0} gold</b></p>
      </div>
    </div>

    <div class="sheet-story">
      ${r.look ? `<div class="sheet-label">Looks</div><p>${esc(r.look)}</p>` : ''}
      <div class="sheet-label">Who they are</div>
      ${CHARACTER_FIELDS.some(f => r[f.key]) ? CHARACTER_FIELDS.filter(f => r[f.key]).map(f => `<p><b>${f.label}:</b> ${esc(r[f.key])}</p>`).join('') : '<p class="small">Nothing written yet. Add a backstory, motivation and desire, and the AI Dungeon Master will weave them into the story.</p>'}
      ${record ? `<div class="sheet-label">Deeds</div>
      ${deeds.length ? `<ul class="deeds">${deeds.map(d => `<li><b>${esc(d.adventure)}</b> <small>${new Date(d.when).toLocaleDateString()} · ${esc(d.outcome)} · +${d.xp} XP</small>${d.highlights?.length ? `<ul>${d.highlights.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : '<p class="small">No adventures finished yet.</p>'}
      <div class="button-row">
        <button class="big primary" data-action="edit-hero" data-id="${esc(record.id)}">Edit looks &amp; story</button>
        ${game.screen === 'game' && !showTitle ? '' : `<button class="big danger" data-action="delete-hero" data-id="${esc(record.id)}">Retire hero</button>`}
      </div>` : ''}
    </div>
  </div>`;
}

// ---- Changing things from the sheet -----------------------------------------------------

let sheetOpen = null; // { rosterId, heroId } so the sheet can redraw after a change

function openHeroSheet(record, inGame) {
  sheetOpen = { rosterId: record?.id || null, heroId: inGame?.id || null };
  openModal(heroSheetHtml(record, inGame), 'wide');
}

function redrawSheet() {
  if (!sheetOpen) return;
  const card = document.querySelector('.modal-card');
  const top = card ? card.scrollTop : 0;
  const hero = sheetOpen.heroId ? heroById(sheetOpen.heroId) : null;
  const record = sheetOpen.rosterId ? rosterHero(sheetOpen.rosterId) : null;
  if (!hero && !record) return;
  document.getElementById('modal-body').innerHTML = heroSheetHtml(record, hero);
  if (card) card.scrollTop = top;
}

// Save a voice change to the live hero and to the Hall of Heroes.
function setHeroVoice(el, field, value) {
  const rosterId = el.dataset.roster || (el.dataset.hero ? heroById(el.dataset.hero)?.rosterId : null);
  const hero = el.dataset.hero ? heroById(el.dataset.hero) : game.party.find(h => rosterId && h.rosterId === rosterId) || null;
  const record = rosterId ? rosterHero(rosterId) : null;
  for (const h of [hero, record]) {
    if (!h) continue;
    h.voice = { ...heroVoice(h), [field]: value };
  }
  if (record) storeRosterHero(record);
  if (hero) save();
  return hero || record;
}

document.addEventListener('change', event => {
  const el = event.target;
  if (el.id !== 'hero-voice' && el.id !== 'hero-eleven') return;
  const who = setHeroVoice(el, el.id === 'hero-eleven' ? 'eleven' : 'name', el.value);
  if (!who) return;
  stopSpeaking();
  speakAs(who, `I am ${who.name}.`);
});

document.addEventListener('click', event => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  switch (el.dataset.action) {
    case 'hero-pitch': {
      const who = setHeroVoice(el, 'pitch', el.dataset.value);
      redrawSheet();
      if (who) speakAs(who, `I am ${who.name}.`);
      break;
    }
    case 'hero-voice-test': {
      const hero = el.dataset.hero ? heroById(el.dataset.hero) : null;
      const who = hero || (el.dataset.roster ? rosterHero(el.dataset.roster) : null);
      if (!who) break;
      if (!loadSettings().voiceOn) { toast('🔇 Turn the narrator voice on in the Menu to hear voices.'); break; }
      stopSpeaking();
      speakAs(who, `I am ${who.name}, and I am ready for adventure!`);
      break;
    }
    case 'hp-adjust': {
      const hero = heroById(el.dataset.hero);
      if (!hero) break;
      hero.hp = Math.max(0, Math.min(hero.maxHp, hero.hp + Number(el.dataset.value)));
      hero.down = hero.hp === 0;
      save(); render(); redrawSheet();
      break;
    }
    case 'spell-slot': {
      const hero = heroById(el.dataset.hero);
      if (!hero) break;
      const i = Number(el.dataset.value) - 1;
      const max = spellSlots(hero)[i] || 0;
      hero.slotsUsed = hero.slotsUsed || [];
      const usedNow = hero.slotsUsed[i] || 0;
      hero.slotsUsed[i] = el.dataset.full === 'true' ? Math.min(max, usedNow + 1) : Math.max(0, usedNow - 1);
      save(); redrawSheet();
      break;
    }
  }
});
