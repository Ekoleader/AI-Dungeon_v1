// narrator.js — the voices of the game: the Dungeon Master and Pip the owl.
// If an API key is set in Settings, Claude speaks. If not (or if the internet
// drops), the game uses the pre-written story text, so it always works.

const CLAUDE_MODEL = 'claude-opus-5-5';
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@0.132.1/+esm';

const DM_SYSTEM = `You are the Dungeon Master for "First Quest", a beginner-friendly D&D adventure.
A party of 3-4 real people is sitting around one iPad, reading your words together.

Voice: a dramatic, epic fantasy storyteller. Warm, vivid, a little funny, family-friendly.

Rules:
- Write 1-2 short paragraphs, under 110 words in total. Plain prose: no headings, lists or markdown.
- Speak to the heroes in second person and use their names. Use each hero's stated pronouns; if unsure, use their name.
- You are given the KEY FACTS of this moment. Keep every fact, including who succeeded or failed. Never change a roll's result.
- Never decide what a hero says, thinks or feels. Describe the world and the consequences.
- Stay inside this scene. Don't invent new quests or skip ahead in the story.
- Match the adventure's setting (it may be classic fantasy or steampunk). Monsters and zombies can be spooky or silly, never gory.
- Heroes may have a backstory, a motivation (why they adventure), a desire (what they want most) and past adventures. Use them to describe each hero in a way that fits who they are, and now and then let the world brush against them: a sight that stirs a hero's desire, a moment that tests their motivation, an echo of their past. Use one such detail per reply at most, favour the hero in the spotlight, and never let it change the key facts.`;

const PIP_SYSTEM = `You are Pip, a cheeky but kind owl who mentors brand-new D&D players during their very first adventure.
The players are total beginners sitting around one iPad.

Answer the question in under 90 words, in plain everyday language, with a tiny example from the current scene when it helps.
Use D&D 5th edition rules. This app simplifies some rules (no spell slots, no saving throws, heroes recover at 1 HP each scene, powers are once per adventure); say so when it matters.
If asked for strategy, give two short options rather than one answer, so the players still choose. No markdown headings.`;

let claudeClient = null;

function aiEnabled() {
  const settings = loadSettings();
  return settings.useAI && settings.apiKey.trim().length > 0;
}

async function getClient() {
  if (claudeClient) return claudeClient;
  const sdk = await import(SDK_URL);
  const Anthropic = sdk.default || sdk.Anthropic;
  // The key is typed in by the player and only ever kept on this device.
  claudeClient = new Anthropic({ apiKey: loadSettings().apiKey.trim(), dangerouslyAllowBrowser: true });
  return claudeClient;
}

function resetClaudeClient() { claudeClient = null; }

async function askClaude(system, userText) {
  let response;
  try {
    const client = await getClient();
    response = await client.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 8000,
      output_config: { effort: 'low' },
      // If a request is ever declined, the API retries it on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: userText }],
    });
  } catch (err) { throw explainClaudeError(err); }
  if (response.stop_reason === 'refusal') throw new Error('The narrator declined that request.');
  const text = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  if (!text) throw new Error('The narrator had nothing to say.');
  return text;
}

// A richer request for the book adventures: `system` may be a list of blocks
// (so the book notes can be cached), `content` may hold page photos, and
// `schema` asks Claude to answer in a fixed JSON shape the game can read.
async function askClaudeRich({ system, content, schema, effort = 'low', maxTokens = 8000 }) {
  let client;
  try { client = await getClient(); } catch (err) { throw explainClaudeError(err); }
  const request = {
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    output_config: schema ? { effort, format: { type: 'json_schema', schema } } : { effort },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content }],
  };
  let response;
  try {
    response = await client.beta.messages.create(request);
  } catch (err) {
    // Some API accounts can't use the refusal-fallback beta yet: try once without it.
    if ((err.status === 400 || err.status === 403) && /fallback|beta/i.test(apiErrorText(err))) {
      delete request.betas; delete request.fallbacks;
      try { response = await client.messages.create(request); } catch (err2) { throw explainClaudeError(err2); }
    } else throw explainClaudeError(err);
  }
  if (response.stop_reason === 'refusal') throw new Error('The Dungeon Master declined that request.');
  if (response.stop_reason === 'max_tokens') throw new Error('The answer was too long and got cut off.');
  const text = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  if (!text) throw new Error('The Dungeon Master had nothing to say.');
  return schema ? JSON.parse(text) : text;
}

// The API's own words for an error, if it sent any.
function apiErrorText(err) {
  return String(err?.error?.error?.message || err?.error?.message || err?.message || err || '');
}

// Turn a Claude API error into a plain-English reason and what to do about it.
// The real message from the API is kept on the end, so nothing is hidden.
function explainClaudeError(err) {
  if (err && err.explained) return err;
  const status = err?.status;
  const raw = apiErrorText(err);
  let why;
  if (/credit balance|billing|purchase credits/i.test(raw)) why = 'Your Anthropic API account is out of credit. Add credit at console.anthropic.com under Billing, then try again.';
  else if (status === 401) why = 'The API key was refused. It may have a typo, or it was deleted in the Anthropic Console. Paste the key again in Settings (each browser and device keeps its own copy).';
  else if (status === 403) why = 'The API key works but isn\'t allowed to do this (its workspace may block this model or feature). Check the key\'s workspace in the Anthropic Console.';
  else if (status === 404) why = 'The AI model wasn\'t found for this key. The app may need an update.';
  else if (status === 413 || /too large|exceeds.*(size|limit)|image.*(dimension|size)/i.test(raw)) why = 'A page photo was too big for Claude. Remove that photo and add it again.';
  else if (status === 429) why = 'Too many requests, or the account hit its spending limit. Wait a minute and tap Read the book again, or raise the limit in the Anthropic Console.';
  else if (status === 529 || status >= 500) why = 'Claude\'s servers are busy right now. Wait a minute and try again.';
  else if (status === 400) why = 'Claude couldn\'t use that request.';
  else if (/failed to fetch|import|module/i.test(raw) && !status) why = 'The app couldn\'t load the Claude connection code. Check the internet connection and reload the page.';
  else if (/connection|network|load failed|timed? ?out/i.test(raw)) why = 'The iPad couldn\'t reach Claude. Check the Wi-Fi and try again.';
  else why = 'Claude couldn\'t answer.';
  const e = new Error(raw && !why.includes(raw) ? `${why} (Details: ${raw.slice(0, 200)})` : why);
  e.status = status;
  e.explained = true;
  e.stopAll = [401, 403, 404].includes(status) || /credit balance|billing/i.test(raw) || (!status && /import|module/i.test(raw));
  return e;
}

function partySummary(party) {
  return party.map(h => {
    const lines = [
      `- ${h.name} (${h.pronouns}), level ${h.level || 1} ${RACES[h.race].name} ${CLASSES[h.cls].name}, played by ${h.player || 'a player'}. ` +
      `HP ${h.hp}/${h.maxHp}${h.down ? ', knocked out' : ''}.${h.look ? ' Looks: ' + h.look : ''}`,
    ];
    if (h.backstory) lines.push(`  Backstory: ${h.backstory.slice(0, 500)}`);
    if (h.motivation) lines.push(`  Motivation: ${h.motivation.slice(0, 250)}`);
    if (h.desire) lines.push(`  Desire: ${h.desire.slice(0, 250)}`);
    if (h.pastDeeds && h.pastDeeds.length) lines.push(`  Past adventures: ${h.pastDeeds.join('; ')}`);
    return lines.join('\n');
  }).join('\n');
}

function recentStory(log) {
  return log.filter(e => e.kind === 'dm' || e.kind === 'player')
    .slice(-8)
    .map(e => e.kind === 'player' ? `${e.speaker}: "${e.text}"` : e.text)
    .join('\n\n');
}

// Ask the DM to narrate a moment. `facts` is the offline text, which doubles
// as the list of things Claude must keep true.
async function dmNarrate(game, facts, brief) {
  if (!aiEnabled()) return { text: facts, ai: false };
  const prompt = [
    'ADVENTURE: ' + adventureFor(game).title + '. Setting: ' + adventureFor(game).setting, '',
    'THE PARTY:', partySummary(game.party), '',
    'THE STORY SO FAR:', recentStory(game.log) || '(the adventure is just beginning)', '',
    'SCENE:', brief, '',
    'KEY FACTS OF THIS MOMENT (keep all of them):', facts, '',
    'Narrate this moment now.',
  ].join('\n');
  try {
    return { text: await askClaude(DM_SYSTEM, prompt), ai: true };
  } catch (err) {
    console.warn('AI narrator unavailable, using the written story.', err);
    return { text: facts, ai: false, error: err.message };
  }
}

function pipOffline(question) {
  const q = question.toLowerCase();
  // Prefer the longest matching keyword so "group check" beats "check".
  let best = null, bestLen = 0;
  for (const entry of GLOSSARY) {
    for (const key of entry.keys) {
      if (q.includes(key) && key.length > bestLen) { best = entry; bestLen = key.length; }
    }
  }
  return best ? best.answer : PIP_FALLBACK;
}

async function pipAnswer(game, question) {
  if (!aiEnabled()) return { text: pipOffline(question), ai: false };
  const scene = game.screen === 'game' ? adventureFor(game).scenes[game.sceneIndex] : null;
  const prompt = [
    'Current scene: ' + (scene ? adventureFor(game).title + ', ' + scene.title + '. ' + scene.brief : 'Creating characters or choosing an adventure.'),
    'Party:', partySummary(game.party || []), '',
    'A player asks: ' + question,
  ].join('\n');
  try {
    return { text: await askClaude(PIP_SYSTEM, prompt), ai: true };
  } catch (err) {
    return { text: pipOffline(question), ai: false, error: err.message };
  }
}
