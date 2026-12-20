# 🐉 First Quest

A beginner Dungeons & Dragons adventure for **3 or 4 players sharing one iPad** in the middle of the table. Each player makes a hero, then the party picks one of six 30-45 minute adventures, each in three acts. Pip the owl teaches the rules as they come up, and the party earns badges for each D&D idea they learn.

## The adventures

| Adventure | Style | Boss | Monsters you'll meet |
|---|---|---|---|
| 🏮 The Stolen Everlight | Classic fantasy | Grubnak the goblin chief | Goblins, goblin wolves |
| 🐀 The Ratmancer's Engine | Steampunk | The Ratmancer | Clockwork golem, Housecatfolk bandit, Goblin bombarder, Wyrmling, zombie rats |
| 🎪 Spores at the Steam Carnival | Steampunk | Mossmaw the Shroom druid | Frankenstein creature, Deep gnome, Forest gnome, Forest guardian, spore zombies |
| 🥚 The Dragon's Egg Heist | Steampunk | Captain Shellbeard, Turtlefolk pirate | A brass dragon, Siren, Tiefling outlander |
| ⛏️ The Zombie Miners of Copperdeep | Steampunk | Grizzletooth the Goblin shaman | Deep gnome, Beer golem, zombie miners |
| 🕰️ The Midnight Clockwork Dragon | Steampunk | Vexira the Erinyes | Clockwork dragon, Mechanus, Automaton, steampunk zombies, Hell pugs, Lizardfolk assassin |

The five steampunk adventures all happen in Brassport, a city of brass towers, airships and steam. Every adventure follows the same shape, so the rules stay familiar while the story changes. Each one has a scene where learning the boss's **weakness** makes some boss moves easier, and a scene where winning someone over gives a **secret way in** (failing raises the alarm and makes the boss harder).

Six monsters have artwork (in `img/monsters/`): the Clockwork golem, Frankenstein creature, Automaton, Mechanus, Clockwork dragon and Steampunk zombie. Their pictures show on the adventure cards and at the top of the scene where they appear. The others show emoji icons for now. To add a picture, put a square image in `img/monsters/`, then add an `art: 'img/monsters/name.jpg'` line to that monster in `js/adventures.js` (and `monster: 'id'` to a scene to show it there).

## How a game plays (The Stolen Everlight)

1. **Gather your party.** Pass the iPad around. Each player picks a name, race, class, sigil, colour and look, and can fill in a **Who is your hero?** section: backstory, motivation (why they adventure) and desire (what they want most), or tap 🎲 for ideas. When it's their turn, the game reminds them what drives their hero, and the AI Dungeon Master uses all three to describe them. A portrait is drawn from those choices. Players can also **bring back a saved hero** from an earlier adventure. Pip checks the party's balance.
2. **Act I · The Call.** Everyone introduces their hero in character, then one hero tries to win the trust of Maren, the shrine keeper.
3. **Act II · The Journey.** A group stealth check past goblin wolves, a broken bridge, a nervous goblin scout and a hidden trap. The spotlight rotates so every player leads a scene.
4. **Act III · The Climax.** Roll initiative and face Grubnak the goblin chief, taking turns in order. Earlier choices matter: Snik's secret door gives a head start, raising the alarm makes the fight harder, and learning that Grubnak fears fire makes fiery moves easier.

5. **After the quest.** Every hero earns XP, may level up, and the adventure is added to their record of deeds.

The D&D rules you'll learn along the way are ability checks, modifiers, Difficulty Class (DC), proficiency, Help and advantage, Inspiration, group checks, hit points, healing, natural 20s and 1s, initiative and turn order.

## Saved games and heroes

- **Pause:** tap **⏸ Pause** above the story. The adventure is saved exactly where you were, and the main menu shows it under *Paused adventures* with a **▶ Resume** button. You can keep several paused adventures. Starting a new party never throws away an unfinished one: it is paused automatically.
- **Hall of Heroes (🏰 on the main menu):** every hero lives on with their portrait, backstory, level, XP and a record of every adventure they've finished. Tap a hero to see their character sheet, edit their looks and backstory, or retire them.
- **Levelling up:** heroes get 300 XP for finishing an adventure, 100 more for beating the villain and 25 per successful roll. Levels go up to 5. Each level adds hit points and something new, like the Fighter's *Action Surge*, the Wizard's *Shield* or the Cleric's *Bless*. Tap a hero's portrait during play to see their abilities.
- **Painted portraits:** all 16 race and class pairs have painted steampunk portraits (in `img/heroes/`). To add one for a new race or class, save a square picture as `img/heroes/race-class.jpg` and add a line to `HERO_ART` in `js/portrait.js`. A player can still pick ✏️ Drawn to design their own.
- **Drawn portraits** cover every other pair and are made by the game itself (free, offline). They follow race, class and colour, the skin and hair picks, and words in the description: try *beard*, *freckles*, *scar*, *glasses*, *eyepatch*, *grin* or *grumpy*.
- **Backups:** everything is stored only in this iPad's Safari. In ⚙️ **Settings → Backup** (or the Hall of Heroes), tap **💾 Export a backup** now and then; the file lands in the Files app under Downloads. **📂 Import a backup** restores it or moves your heroes to another device. Importing adds to what's there and never deletes anything. Your API key is never put in the file.

> Clearing Safari's website data, or not opening the game for many weeks, can erase what's stored on the iPad. That's what the backup file is for.

## Adventures from your own books (📚 My D&D books)

Own *Dragon of Icespire Peak*, *Dragons of Stormwreck Isle* or another adventure book? Play it here with the AI Dungeon Master.

1. On the main menu, tap **📚 My D&D books**, then tap the book's name (or **➕ Another book**).
2. Tap **📜 Add story pages**, **👹 Add monster sheets** or **🗺️ Add maps**. On the iPad choose **Take Photo** (one page per photo, book flat, good light) or **Photo Library** to pick many at once. Tap a thumbnail to change its type, reorder it or remove it.
3. Tap **📖 Read the book**. Claude reads each photo once and writes Dungeon Master notes, then splits the book into parts you can play one evening at a time. It costs roughly 2 cents a page on your API account. Keep the app open until the bar fills.
4. Gather a party, then pick the book at the bottom of **Choose your adventure** and choose a part. Claude follows the book, asks for rolls (the app rolls and does the maths), tracks hit points, and tells you which of your monster minis to put on the table.

**Privacy and copyright:** the photos and notes are stored only in this iPad's Safari (IndexedDB). They are never added to this code, the GitHub repository or the backup file; they're only sent to Claude, with your own key, to run your game. Keep your originals in Photos: clearing Safari's website data erases them here. Book adventures need the AI Dungeon Master; the offline written story can't run them, because the story is in your book. Please never commit book pages, maps or notes to this public repository.

## Playing it

**Live game:** https://ekoleader.github.io/AI-Dungeon_v1/ (works once GitHub Pages is switched on, see below).

**On a computer:** you can also just double-click `index.html` in a downloaded copy.

### Publishing with GitHub Pages (one-time setup)

1. On GitHub, open this repository and click **Settings** (the gear tab along the top).
2. In the left sidebar, click **Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Under **Branch**, choose `main` and `/ (root)`, then click **Save**.
5. Wait 1-2 minutes, then refresh the Pages screen. It shows a "Your site is live at..." link.

Every time new files land on `main`, the site updates itself within a minute or two.

### Putting it on the iPad

1. Open the live link in **Safari** on the iPad.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Now First Quest opens full-screen from its own icon, like a real app, and the screen stays awake while you play.

## The AI Dungeon Master (optional)

Out of the box the game uses its own written story, so it works with no setup. To have **Claude** narrate instead (and let Pip answer *any* question), connect it to your Anthropic account:

1. Go to [console.anthropic.com](https://console.anthropic.com) and sign up or log in.
2. Open **Billing** (under Settings) and add some credit. A few dollars covers lots of game nights.
3. Optional but smart: in **Limits**, set a monthly spend limit so a mistake can never cost much.
4. Open **API Keys** and click **Create Key**. Name it something like `iPad First Quest` and copy it straight away (it's only shown once). It starts with `sk-ant-`.
5. On the iPad, open the game, tap ⚙️ **Settings**, paste the key, tick **Use the AI Dungeon Master**, tap **Test connection**, then **Save**.

### Hearing the narrator

The iPad reads the Dungeon Master's story and Pip's answers aloud using its built-in voices, which are free and need no key. Open the **Menu** (top right) to turn the narrator voice on or off, or tap 🔊 next to any line of the story to hear it again. Under ⚙️ **Settings → Narrator voice** you can pick a voice and a speed.

If you hear nothing: turn the iPad's volume up, make sure Silent mode is off (swipe down to Control Center), and tap anywhere in the game once, since Safari only allows sound after a tap. For richer voices, go to the iPad's **Settings → Accessibility → Spoken Content → Voices → English** and download an "Enhanced" or "Premium" voice. It will then show up in the game's voice list.

### ElevenLabs character voices (optional)

With your own [ElevenLabs](https://elevenlabs.io) API key, the game uses lifelike voices: one steady voice for the Dungeon Master, one for Pip, a different voice for each hero, and monster voices picked by monster type (no setup). Words in quotes in the story are read in the monster's voice when a monster is in the scene.

1. In ElevenLabs, make an API key with only the **Text to Speech** permission and a monthly credit limit.
2. In the game, open ⚙️ **Settings → Character voices (ElevenLabs)**, paste the key, tick **Use ElevenLabs voices**, pick the Dungeon Master's and Pip's voices, and tap **Test ElevenLabs**.
3. To change a hero's voice, tap the hero to open their sheet and pick one under **their voice**. "Automatic" gives each hero in the party a different voice.
4. To use your own saved voices, give the key the **Voices: Read** permission too, then tap **Load my voices**. Collections with "AIDM" in the title become their own groups in every voice list. Add DM, Pip, Heroes or Monsters to a collection's title (for example "AIDM Monsters") and the game uses that collection for that job automatically. Every voice list has a **Hear** button. It plays ElevenLabs' free preview clip when there is one, so trying voices costs no credits.
Collection titles that work: "AIDM - DM", "AIDM - Heros" (or Heroes), "AIDM - Monsters" and "AIDM - Merchants". The Merchants voice reads words in quotes when no monster is in the scene, such as shopkeepers and villagers. Change it under **Merchants and townsfolk**.
5. Under **Monster voices by type** you can pick a voice for brutes, tricksters, sinister ones, dragons, and fey and druids. Every monster of that type uses it.

The key is kept only on this iPad (never in a backup file or the code). Every line is saved on the iPad after it's made, so hearing it again costs no credits; **Forget saved lines** clears them. If there's no key, the key is wrong, the credits run out or the Wi-Fi drops, the iPad's own voices take over and a message says why. Voice lists and monster pools are in `js/eleven.js`.

### Keeping your key safe

- The key is saved **only in that iPad's browser**. It is never added to this repository, so the public website doesn't contain it. Anyone else who visits the site plays with the written story, or adds their own key.
- **Never** paste the key into any file on GitHub. Public repositories are scanned by bots, and a leaked key gets used by strangers.
- Only enter your key on your own device. If you ever think it leaked, delete it in the Console's **API Keys** page and create a new one.

Claude is handed each scene's written text as "key facts" and asked to retell it dramatically, so the story, the dice results and the consequences always stay the same. If the internet drops or the key is wrong, the game quietly falls back to the written story. It uses the `claude-opus-5-5` model; for a cheaper narrator, change `CLAUDE_MODEL` in `js/narrator.js` to `claude-haiku-5-5`.

## A tour of the code (for learning)

| File | What it does | Good first experiment |
|---|---|---|
| `index.html` | The skeleton of the page: the top bar (name, Map/Story view, Menu), the empty `<main>` the game draws into, and the script tags. | Change the `<title>`. |
| `css/style.css` | All the looks. Colours are variables at the very top (`--burgundy`, `--gold`...). | Change `--burgundy` to a blue and watch the whole game re-theme. |
| `js/data.js` | The **content**: races, classes, skills, the Everlight story, badges and Pip's answers. No logic, just words and numbers. | Add a new choice to a scene, or a new race. |
| `js/adventures.js` | The other five adventures, the monster list and the boss settings the picker shows. | Change a boss's weakness by moving `weakDc` onto a different move. |
| `js/state.js` | The game's memory: one `game` object, saved to `localStorage` after every change, plus the hero maths (`mod()`, `skillBonus()`, `buildHero()`). | Change a class's starting `scores` in `data.js` and see the HP change. |
| `js/roster.js` | Heroes that live on between adventures: XP, levels and what each class unlocks (`LEVEL_PERKS`), paused adventures, and the backup file. | Give the Wizard a new level 2 ability in `LEVEL_PERKS`. |
| `js/portrait.js` | Draws each hero's portrait as an SVG picture from their race, class, colour and description. | Add a new word to `LOOK_WORDS`, like *tattoo*, and draw it. |
| `js/dice.js` | Rolling dice (advantage, Halfling luck) and the spinning-die animation. | Make the animation longer by changing `duration`. |
| `js/narrator.js` | Talks to Claude for the DM and Pip, with the offline fallbacks. | Rewrite `DM_SYSTEM` to make the narrator a pirate. |
| `js/books.js` | 📚 My D&D books: stores your page photos in IndexedDB, has Claude read them, and runs book adventures with structured JSON answers (`bookTurnSchema()`). | Change `BOOK_DM_SYSTEM` to make fights shorter or longer. |
| `js/voice.js` | Reads the story aloud: one queue of lines, played by ElevenLabs or the browser's built-in speech (Web Speech API). | Change Pip's `pitch` to make the owl squeakier. |
| `js/eleven.js` | ElevenLabs voices: who sounds like whom (`ELEVEN_HERO_POOL`, `ELEVEN_MONSTER_KIND`), the saved-clip cache and plain error messages. | Give the Ratmancer a spookier voice in `ELEVEN_MONSTER_KIND`. |
| `js/app.js` | The game itself: draws each screen with `render()` and handles every tap through `data-action` attributes. | Find `case 'roll':` and follow what happens when you roll. |

### Simplified rules (on purpose)

To keep a first session smooth, a few D&D rules are simplified: a natural 20 always succeeds and a natural 1 always fails on checks; knocked-out heroes get back up at 1 HP at the next scene; special abilities like Second Wind, Cure Wounds and Bless are once per adventure; levels stop at 5 and use a quicker XP table than the books; there are no spell slots or saving throws. Pip mentions this when it matters.

## Ideas for what to build next

- Sound effects for dice and a background music toggle.
- A "DM mode" that shows one player the DCs and secrets, so someone can learn to run the game.

## The play screen (Crypt lantern look)

- **Party** on the left. Tap a hero to open their full character sheet: hit points with − and + buttons, armour, abilities, saving throws, every skill, weapons, spells with tappable spell-slot gems, powers, features, equipment, and the hero's own voice (one of the iPad's voices, deep/normal/high). The voice is used when that hero speaks a line in the story. With an ElevenLabs key, the sheet also has an ElevenLabs voice picker.
- **Map or picture** above the story. In your own book adventures the Dungeon Master puts the right map on the table; it starts hidden under fog. Tap **Uncover** and rub the map with a finger to reveal the parts the party has explored (**Cover** puts fog back). The fog is saved with the adventure. In the built-in adventures this space shows the monster mini to put on the table.
- **Map view / Story view** at the top switches between the map and a full-height story.
- **Actions** on the right: Pip's tip, choices, dice and the Roll button.
- **Menu** (top right): main menu, pause, Ask Pip, badges, narrator voice, Pip's tips on/off, settings.

Files: `js/sheet.js` (character sheet, starting kit, spells), `js/map.js` (map and fog of war).
