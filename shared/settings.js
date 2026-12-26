// Every lobby option, in one place. The lobby screen is drawn from this list and
// the server checks incoming settings against it, so adding an option is one line.

import { BEATS } from './beats.js';
import { SCHEMES } from './rhymes.js';

// Each word gets a capital letter, except little words like "and". New categories get this by themselves.
const titled = (name) => name.replace(/[^\s-]+/g, (w, at) => at && /^(a|an|and|at|by|for|from|in|of|on|or|the|to|vs|with)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1));
export const CATEGORIES = Object.fromEntries(Object.entries({
  games: 'Video games', movies: 'Movies', animation: 'Animation', heroes: 'Superheroes and Villains', music: 'Music', people: 'Famous people', brands: 'Brands',
  animals: 'Animals', food: 'Food', landmarks: 'Landmarks', cars: 'Cars', flags: 'Flags', outlines: 'Country shapes',
}).map(([k, v]) => [k, titled(v)]));
// Shown when someone points at or presses a category.
export const CATEGORY_TIPS = {
  games: 'Name the video game from a screenshot, its music or a famous line. Once in a while it’s a console instead.',
  movies: 'Name the movie from a scene or its music. Some TV show themes too.',
  animation: 'Name the cartoon character, show or animated movie from a picture or theme song.',
  heroes: 'Name the comic book hero or villain in the picture.',
  music: 'Name the song you hear. A few instruments and music symbols too.',
  people: 'Name the famous person in the picture, from rulers and explorers to artists and scientists.',
  brands: 'Name the brand from its logo, with the name hidden.',
  animals: 'Name the animal in the photo. A few dog breeds too.',
  food: 'Name the dish, fruit or other food in the photo.',
  landmarks: 'Name the famous building, monument or natural wonder in the photo.',
  cars: 'Name the car in the photo, with its badges hidden.',
  flags: 'Name the country from its flag.',
  outlines: 'Name the country from its shape on a map.',
};
// The page beside the chat has no screenshots or songs, so these are different there.
export const LOCAL_TIPS = {
  games: 'Name the video game from written clues. Sometimes it’s a picture of a console instead.',
  movies: 'Name the movie from clues.',
  animation: 'Name the cartoon from clues.',
  heroes: 'Name the hero or villain from clues.',
  music: 'Name the song from clues, or the instrument or music symbol in the picture.',
};
// How often a question is words only (clue cards) when pictures or songs are also available. 0.03 is three in a hundred.
export const CLUE_SHARE = 0.03;
// In categories with both pictures and song clips, this many are pictures.
export const PICTURE_SHARE = 0.75;
// Music is mostly songs.
export const MUSIC_PICTURES = 0.1;
// The same for other kinds of question, found by a few words in the question itself.
export const RARE = { quote: 0.07, 'music from': 0.22, 'theme from': 0.12, console: 0.03, 'breed of dog': 0.02 };

// What a question is made of: a picture, a piece of music, or just words.
export const kindOf = (m) => m?.clips || m?.clip ? 'audio' : m?.pics || m?.pic || m?.img || m?.flag || m?.map ? 'pic' : 'text';

export const SETTINGS = [
  // ---- Quiz ----
  { key: 'qDiff', game: 'quiz', basic: true, group: 'Questions', type: 'multi', label: 'Difficulty', options: { 1: 'Easy', 2: 'Medium', 3: 'Hard' }, def: ['1', '2'] },
  { key: 'qCats', game: 'quiz', basic: true, group: 'Questions', type: 'multi', label: 'Categories', options: CATEGORIES, tips: CATEGORY_TIPS, def: Object.keys(CATEGORIES) },
  { key: 'qKind', game: 'quiz', basic: true, group: 'Questions', type: 'select', label: 'Question type', options: { all: 'Everything', pic: 'Pictures only', audio: 'Audio only', text: 'Words only' }, def: 'all',
    // Shown when someone points at or presses that choice.
    tips: { audio: 'Only includes Video Games, Movies, Animation and Music.', text: 'Only includes Video Games.' } },
  { key: 'qCustom', game: 'quiz', group: 'Questions', type: 'select', label: 'Your own questions', options: { off: 'Off', mix: 'Mixed in', only: 'Only mine' }, def: 'off' },
  { key: 'qEnd', game: 'quiz', basic: true, group: 'Winning', type: 'select', label: 'Play until', options: { score: 'Someone hits a score', rounds: 'Questions run out' }, def: 'score' },
  { key: 'qTarget', game: 'quiz', basic: true, group: 'Winning', type: 'range', label: 'Score to win', min: 20, max: 500, step: 10, def: 100, when: (s) => s.qEnd === 'score' },
  { key: 'qRounds', game: 'quiz', basic: true, group: 'Winning', type: 'range', label: 'Number of questions', min: 3, max: 100, step: 1, def: 20, when: (s) => s.qEnd === 'rounds' },
  { key: 'qScoring', game: 'quiz', group: 'Winning', type: 'select', label: 'Points', options: { rank: 'Fastest gets most', timed: 'More time left, more points', flat: 'Always 10' }, def: 'flat' },
  { key: 'qFirst', game: 'quiz', group: 'Winning', type: 'range', label: 'Bonus for first correct', min: 0, max: 10, step: 1, def: 0 },
  { key: 'qPenalty', game: 'quiz', group: 'Winning', type: 'range', label: 'Points lost per wrong guess', min: 0, max: 5, step: 1, def: 0 },
  { key: 'qStreak', game: 'quiz', group: 'Winning', type: 'toggle', label: 'Streak bonus', help: 'Up to 5 extra points for answers in a row', def: false },
  { key: 'qTime', game: 'quiz', basic: true, group: 'Answering', type: 'range', label: 'Time per question', help: 'Music questions always get 20 seconds', min: 5, max: 60, step: 1, unit: 's', def: 20 },
  { key: 'qGuesses', game: 'quiz', group: 'Answering', type: 'select', label: 'Guesses', options: { 0: 'Unlimited', 1: '1', 2: '2', 3: '3', 5: '5' }, def: '0' },
  { key: 'qTypos', game: 'quiz', group: 'Answering', type: 'select', label: 'Typos', options: { strict: 'Not allowed', normal: 'Small ones ok', loose: 'Big ones ok' }, def: 'normal' },
  { key: 'qShow', game: 'quiz', group: 'Answering', type: 'select', label: 'Show wrong guesses', options: { live: 'Live', after: 'After', never: 'Never' }, def: 'live' },
  { key: 'qHints', game: 'quiz', group: 'Answering', type: 'toggle', label: 'Letter hints', help: 'Reveals letters in the second half of the timer', def: false },

  // ---- Spelling Bee ----
  { key: 'bMode', game: 'bee', basic: true, group: 'Winning', type: 'select', look: 'modes', label: 'Mode', options: { points: 'Points', lives: 'Knockout', bomb: 'Spelling Bomb' }, helps: { points: 'Everyone spells the same word. Highest score wins.', lives: 'Everyone spells the same word. Miss it and you lose a life.', bomb: 'Take turns. Spell your word to pass the bomb before it blows up.' }, def: 'points' },
  { key: 'bDiff', game: 'bee', basic: true, group: 'Words', type: 'multi', label: 'Difficulty', options: { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' }, def: ['easy', 'medium'] },
  { key: 'bRamp', game: 'bee', group: 'Words', type: 'toggle', label: 'Get harder as you go', help: 'Starts with the easiest level you picked', def: true },
  { key: 'bCustom', game: 'bee', group: 'Words', type: 'select', label: 'Your own words', options: { off: 'Off', mix: 'Mixed in', only: 'Only mine' }, def: 'off' },
  { key: 'bRounds', game: 'bee', basic: true, group: 'Winning', type: 'range', label: 'Words', min: 3, max: 60, step: 1, def: 15, when: (s) => s.bMode === 'points' },
  { key: 'bLives', game: 'bee', basic: true, group: 'Winning', type: 'range', label: 'Lives', min: 1, max: 10, step: 1, def: 3, when: (s) => s.bMode !== 'points' },
  { key: 'bSpeed', game: 'bee', group: 'Winning', type: 'toggle', label: 'Speed points', help: 'Faster spellers get up to 5 extra points', def: false, when: (s) => s.bMode === 'points' },
  { key: 'bTime', game: 'bee', basic: true, group: 'Spelling', type: 'range', label: 'Time per word', min: 4, max: 60, step: 1, unit: 's', def: 15, when: (s) => s.bMode !== 'bomb' },
  { key: 'bFuse', game: 'bee', basic: true, group: 'Spelling', type: 'range', label: 'Bomb timer', help: 'What the bomb starts with. It keeps running as it’s passed on', min: 8, max: 60, step: 1, unit: 's', def: 20, when: (s) => s.bMode === 'bomb' },
  { key: 'bGain', game: 'bee', basic: true, group: 'Spelling', type: 'range', label: 'Time added per correct word', help: 'So nobody can stall and pass on a bomb that’s about to blow', min: 0, max: 20, step: 1, unit: 's', def: 5, when: (s) => s.bMode === 'bomb' },
  { key: 'bLeast', game: 'bee', group: 'Spelling', type: 'range', label: 'Least time per turn', help: 'A bomb with less time left goes back up to this', min: 3, max: 20, step: 1, unit: 's', def: 5, when: (s) => s.bMode === 'bomb' },
  { key: 'bLose', game: 'bee', basic: true, group: 'Spelling', type: 'toggle', label: 'Lose time for wrong spellings', def: true, when: (s) => s.bMode === 'bomb' },
  { key: 'bLoss', game: 'bee', group: 'Spelling', type: 'range', label: 'Time lost per wrong spelling', min: 1, max: 10, step: 1, unit: 's', def: 2, when: (s) => s.bMode === 'bomb' && s.bLose },
  { key: 'bShrink', game: 'bee', group: 'Spelling', type: 'range', label: 'Timer shrinks each word', min: 0, max: 15, step: 1, unit: '%', def: 0, when: (s) => s.bMode !== 'bomb' },
  { key: 'bTries', game: 'bee', group: 'Spelling', type: 'select', label: 'Tries per word', options: { 1: '1', 2: '2', 3: '3', 0: 'Unlimited' }, def: '1', when: (s) => s.bMode !== 'bomb' },
  { key: 'bReplays', game: 'bee', group: 'Spelling', type: 'select', label: 'Replays', options: { 0: 'None', 1: '1', 2: '2', 3: '3', 99: 'Unlimited' }, def: '99', when: (s) => s.bMode !== 'bomb' },
  { key: 'bVoice', game: 'bee', group: 'Spelling', type: 'range', label: 'Voice speed', min: 60, max: 140, step: 5, unit: '%', def: 100 },
  { key: 'bDef', game: 'bee', group: 'Spelling', type: 'toggle', label: 'Show the definition', def: true },
  { key: 'bLen', game: 'bee', group: 'Spelling', type: 'toggle', label: 'Show the number of letters', def: false },

  // ---- Rhyme game ----
  { key: 'rBeat', game: 'rap', group: 'Beat', type: 'select', look: 'beats', basic: true, label: 'Beat', options: { any: 'Random beat each round', ...Object.fromEntries(BEATS.map((b) => [b.id, b.name])) }, def: 'any' },
  { key: 'rWords', game: 'rap', group: 'Rhymes', type: 'select', basic: true, label: 'Words', help: 'Random gives every player different words', options: { rhyme: 'Same for everyone', random: 'Random for each player' }, def: 'rhyme' },
  { key: 'rPlace', game: 'rap', group: 'Rhymes', type: 'select', basic: true, label: 'Your word goes', options: { last: 'Last in the line', first: 'First in the line' }, def: 'last' },
  { key: 'rScheme', game: 'rap', group: 'Rhymes', type: 'select', look: 'scheme', basic: true, label: 'Rhyme scheme', options: Object.fromEntries(Object.entries(SCHEMES).filter(([k]) => k !== 'NONE').map(([k, v]) => [k, v.name])), def: 'AABB' },
  { key: 'rDiff', game: 'rap', group: 'Rhymes', type: 'multi', basic: true, label: 'Word difficulty', options: { easy: 'Easy', medium: 'Medium', hard: 'Hard' }, def: ['easy', 'medium'] },
  { key: 'rLines', game: 'rap', group: 'Length', type: 'range', basic: true, label: 'Lines per rap', min: 4, max: 16, step: 4, def: 8 },
  { key: 'rRounds', game: 'rap', group: 'Length', type: 'range', basic: true, label: 'Rounds', min: 1, max: 10, step: 1, def: 2 },
  { key: 'rTime', game: 'rap', group: 'Length', type: 'select', basic: true, label: 'Time to record', help: 'Everyone records in their own time, as often as they like', options: { 0: 'No limit', 60: '1 min', 120: '2 min', 180: '3 min', 300: '5 min' }, def: '0' },
  { key: 'rVote', game: 'rap', group: 'Voting', type: 'select', label: 'Voting', options: { best: 'Pick the best', stars: 'Rate 1 to 5' }, def: 'best' },
  { key: 'rVoteTime', game: 'rap', group: 'Voting', type: 'range', label: 'Time to vote', min: 10, max: 90, step: 5, unit: 's', def: 30 },

  // ---- Room (all games) ----
  { key: 'pub', game: 'both', group: 'Room', type: 'toggle', label: 'Public room', help: 'When this is off, only people with your link or code can join', def: false, online: true },
  { key: 'max', game: 'both', group: 'Room', type: 'range', label: 'Player limit', min: 2, max: 30, step: 1, def: 16, online: true },
  { key: 'late', game: 'both', group: 'Room', type: 'toggle', label: 'Join mid-game', def: true, online: true },
  { key: 'chat', game: 'both', group: 'Room', type: 'toggle', label: 'Chat', def: true, online: true },
  { key: 'reveal', game: 'both', group: 'Room', type: 'range', label: 'Pause between rounds', min: 2, max: 15, step: 1, unit: 's', def: 5 },
  { key: 'skip', game: 'both', group: 'Room', type: 'toggle', label: 'Move on when everyone is done', def: true },
  { key: 'bots', game: 'both', group: 'Room', type: 'range', label: 'Computer players', not: 'rap', min: 0, max: 6, step: 1, def: 0 },
  { key: 'botSkill', game: 'both', group: 'Room', type: 'select', label: 'Computer skill', not: 'rap', options: { low: 'Beginner', mid: 'Decent', high: 'Sharp' }, def: 'mid', when: (s) => s.bots > 0 },
];

export const defaults = () => Object.fromEntries(SETTINGS.map((s) => [s.key, Array.isArray(s.def) ? [...s.def] : s.def]));

// Returns a safe copy: unknown keys are dropped and bad values keep the old one.
export function clean(patch, base = defaults()) {
  const out = { ...base };
  if (!patch || typeof patch !== 'object') return out;
  for (const s of SETTINGS) {
    if (!Object.hasOwn(patch, s.key)) continue;
    const v = patch[s.key];
    if (s.type === 'toggle') { if (typeof v === 'boolean') out[s.key] = v; }
    else if (s.type === 'range') {
      if (typeof v === 'number' && Number.isFinite(v)) out[s.key] = Math.min(s.max, Math.max(s.min, s.min + Math.round((v - s.min) / s.step) * s.step));
    } else if (s.type === 'select') { if (Object.hasOwn(s.options, String(v))) out[s.key] = String(v); }
    else if (Array.isArray(v)) {
      const picked = Object.keys(s.options).filter((o) => v.map(String).includes(o));
      if (picked.length) out[s.key] = picked;
    }
  }
  return out;
}
