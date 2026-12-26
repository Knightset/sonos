// The game itself. Runs on the server for online rooms and in the browser for solo play.
import { QUESTIONS as TEXT } from './questions.js';
import { PHOTOS } from './photos.js';
import { WORDS } from './words.js';
import { RHYMES, SCHEMES } from './rhymes.js';
import { BEATS } from './beats.js';
import { EMOJI } from './emoji.js';
import { clean, defaults, CLUE_SHARE, PICTURE_SHARE, MUSIC_PICTURES, RARE, kindOf } from './settings.js';

const QUESTIONS = [...TEXT, ...PHOTOS];

export const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/&/g, ' and ');
export const norm = (s) => {
  const t = fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return (t.replace(/^(the|a|an) (?=.)/, '') || t).replace(/ /g, '');
};
// Spelling answers have to be the exact word. Only capitals, accents (hard to type) and stray spaces around it don't matter.
export const spell = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").trim().replace(/\s+/g, ' ');

export function distance(a, b, max = 4) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    p2 = p; p = c;
  }
  return p[b.length];
}
const slack = (len, mode) => mode === 'strict' ? 0 : mode === 'loose'
  ? (len >= 11 ? 3 : len >= 7 ? 2 : len >= 4 ? 1 : 0) : (len >= 9 ? 2 : len >= 5 ? 1 : 0);

// Real answers from the same category never count as typos of each other (Austria / Australia).
const known = {};
for (const [cat, , , answers] of QUESTIONS) for (const a of answers) (known[cat] ??= new Set()).add(norm(a));

const words = (s) => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !['the', 'a', 'an', 'of', 'and'].includes(w));
// Cars are judged kindly: the model alone is enough ("Mustang"), and so is extra detail ("Ford Mustang GT").
const MAKES = ['alfa romeo', 'alfa', 'aston martin', 'land rover', 'rolls royce', 'mercedes benz', 'mercedes amg', 'mercedes', 'volkswagen', 'vw', 'chevrolet', 'chevy', 'ac', 'acura', 'audi', 'austin', 'bentley', 'bmw', 'bugatti', 'cadillac', 'checker', 'chrysler', 'citroen', 'dmc', 'dodge', 'ferrari', 'fiat', 'ford', 'gmc', 'honda', 'hummer', 'hyundai', 'jaguar', 'jag', 'jeep', 'kia', 'koenigsegg', 'lada', 'lamborghini', 'lambo', 'lexus', 'lincoln', 'lotus', 'lucid', 'maserati', 'mazda', 'mclaren', 'mini', 'mitsubishi', 'morgan', 'morris', 'nissan', 'pagani', 'peel', 'plymouth', 'pontiac', 'porsche', 'ram', 'reliant', 'renault', 'rivian', 'shelby', 'smart', 'subaru', 'suzuki', 'tesla', 'toyota', 'volvo', 'willys'];
const SAME = { vw: 'volkswagen', chevy: 'chevrolet', mercedes: 'mercedes benz', 'mercedes amg': 'mercedes benz', lambo: 'lamborghini', jag: 'jaguar', alfa: 'alfa romeo' };
const plain = (s) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '');
const car = (s) => { const t = plain(s), m = MAKES.find((x) => t === x || t.startsWith(x + ' ')) ?? ''; return { make: SAME[m] ?? m, model: t.slice(m.length).trim() }; };
let models;
function sameCar(guess, answers) {
  const g = car(guess), all = answers.map(car);
  if (!g.model) return false;
  models ??= new Set(QUESTIONS.filter((q) => q[0] === 'cars').flatMap((q) => q[3].map((a) => car(a).model.replace(/ /g, ''))));
  return all.some((a) => {
    if (!a.model || (g.make && a.make && g.make !== a.make && !all.some((x) => x.make === g.make))) return false;
    const x = g.model.replace(/ /g, ''), y = a.model.replace(/ /g, '');
    return x === y || ` ${g.model} `.includes(` ${a.model} `) || (y.length >= 5 && !/\d/.test(x + y) && distance(x, y) <= (y.length >= 8 ? 2 : 1) && !models.has(x));
  });
}
export function judge(guess, answers, mode, cat) {
  const g = norm(guess);
  if (!g) return 'no';
  if (cat === 'cars' && sameCar(guess, answers)) return 'yes';
  const list = answers.map(norm).filter(Boolean);
  if (list.includes(g)) return 'yes';
  // Part of the right answer ("Shark" for "Great white shark", "Ford" for "Ford Mustang") isn't enough, but they're told so.
  const said = words(guess), part = !['flags', 'outlines'].includes(cat) && said.some((w) => w.length > 2 || /\d/.test(w)) && answers.some((a) => { const all = words(a); return said.every((w) => all.includes(w)); });
  if (part) return 'more';
  if (known[cat]?.has(g)) return 'no';
  let close = false;
  const nums = (s) => words(s).filter((w) => /\d/.test(w)).join();
  for (const [i, a] of answers.map(norm).entries()) {
    // Numbers have to match exactly: a BMW X3 is not a BMW X5.
    if (!a || nums(guess) !== nums(answers[i])) continue;
    const d = distance(g, a), ok = slack(a.length, mode);
    if (d <= ok) return 'yes';
    if (a.length >= 5 && d <= Math.max(ok + 1, 2) && d < a.length / 2) close = true;
  }
  return close ? 'close' : 'no';
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : '';
const IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const BOTS = ['Biscuit', 'Doodle', 'Pickle', 'Waffle', 'Noodle', 'Turnip'];
const SKILL = { low: [0.35, 0.6, 0.95], mid: [0.6, 0.4, 0.8], high: [0.85, 0.2, 0.55] };
const COLORS = 12;
const GAMES = ['quiz', 'bee', 'rap'];
const FACE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const FACE_MOST = 60000, GIF_MOST = 900000, CHAT_GIF_MOST = 2800000;
// Moving pictures in the chat come from these places, or are sent along as a file.
const GIF_FROM = /^(https:\/\/(static\.klipy\.com|media\.gifs\.so|media\d?\.giphy\.com|i\.giphy\.com)\/[\w\-./%]+(\?[\w\-.=&%]*)?|assets\/gifs\/[a-z-]+\.gif)$/;
const AHEAD = 8; // how many quiz questions are picked and loaded in advance
const AUDIO_SECS = 20; // music questions, whatever the timer is set to
export const VOICE_RATE = 16000;
const VOICE = /^[A-Za-z0-9+/]+={0,2}$/;
const barMs = (beat) => 240000 / beat.bpm;

export class Room {
  // send(playerId, message) delivers to one person; onEmpty() runs when nobody is left.
  // photo(src) gets a picture ready and resolves to the address players should load.
  constructor({ code, game = 'quiz', send, onEmpty = () => {}, photo = async (src) => src, extra = [], local = false, direct = false }) {
    // direct: players load pictures from the very address in the question list, so they can start before the host has checked it.
    Object.assign(this, { code, send, onEmpty, photo, extra, local, direct });
    this.lately = [];
    this.game = GAMES.includes(game) ? game : 'quiz';
    this.s = defaults();
    this.players = new Map();
    this.banned = new Set();
    this.host = null;
    this.phase = 'lobby';
    this.custom = { quiz: [], bee: [] };
    this.used = { quiz: new Set(), bee: new Set() };
    this.queue = [];
    this.timers = new Set();
    this.round = 0;
    this.nextColor = 0;
  }

  // Games where players have lives.
  knock() { return this.game === 'bee' && this.s.bMode !== 'points'; }
  bombing() { return this.game === 'bee' && this.s.bMode === 'bomb'; }

  // ---- People ----
  humans() { return [...this.players.values()].filter((p) => !p.bot); }
  join(id, name, face) {
    const old = this.players.get(id);
    if (old) { old.online = true; this.setFace(old, face ?? old.face); this.sendFaces(id); old.imgFor = null; old.soon = null; clearTimeout(old.gone); this.resend(old); this.sync(); this.soon(); return null; }
    if (this.banned.has(id)) return 'The host removed you from this room.';
    if (this.humans().length >= this.s.max) return 'This room is full.';
    if (this.phase !== 'lobby' && !this.s.late) return 'A game is running and this room does not allow joining mid-game.';
    let n = text(name, 18) || 'Player', base = n, i = 2;
    while ([...this.players.values()].some((p) => p.name.toLowerCase() === n.toLowerCase())) n = `${base.slice(0, 15)} ${i++}`;
    this.add({ id, name: n, bot: false });
    if (!this.host) this.host = id;
    this.say(`${n} joined`);
    this.sendFaces(id);
    this.setFace(this.players.get(id), face);
    this.resend(this.players.get(id));
    this.sync(); this.soon(); if (!this.queue.length) this.warm();
    return null;
  }
  // Profile pictures travel on their own, so they aren't sent again with every update.
  setFace(p, v) {
    p.face = typeof v === 'string' && v.length < (v.startsWith('data:image/gif') ? GIF_MOST : FACE_MOST) && FACE.test(v) ? v : null;
    this.all({ t: 'faces', v: { [p.id]: p.face } });
  }
  sendFaces(id) { this.send(id, { t: 'faces', v: Object.fromEntries(this.humans().map((p) => [p.id, p.face ?? null])) }); }
  add(p) {
    // Someone arriving during a knockout game watches until the next one.
    const out = this.phase !== 'lobby' && this.knock();
    this.players.set(p.id, { online: true, score: 0, lives: out ? 0 : this.s.bLives, out, color: this.nextColor++ % COLORS, streak: 0, right: 0, best: 0, ...this.blank(), ...p });
    if (this.game === 'rap' && this.beat) this.players.get(p.id).words = this.wordsFor();
    if (['bomb', 'boom'].includes(this.phase)) this.seats.push(p.id);
  }
  blank() { return { done: false, ok: false, ms: 0, gain: 0, said: null, guesses: [], tries: 0, replays: 0 }; }
  drop(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.online = false;
    if (this.host === id) this.passHost();
    p.gone = setTimeout(() => this.leave(id), 45000);
    if (!this.humans().some((x) => x.online)) {
      // Keep an empty room for a moment in case it was only a refresh.
      clearTimeout(this.empty);
      this.empty = setTimeout(() => { if (!this.humans().some((x) => x.online)) this.close(); }, 50000);
    }
    this.sync(); this.checkDone();
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    clearTimeout(p.gone);
    this.players.delete(id);
    if (this.host === id) this.passHost();
    if (this.phase === 'bomb' && this.turn === id) { this.stopTimers(); this.after(0, () => this.passBomb(id)); }
    if (!this.humans().length) return this.close();
    this.say(`${p.name} left`);
    this.sync(); this.checkDone();
  }
  passHost() {
    const next = this.humans().find((p) => p.online && p.id !== this.host);
    if (next) { this.host = next.id; this.say(`${next.name} is now the host`); }
    else if (!this.players.has(this.host)) this.host = this.humans()[0]?.id ?? null;
  }
  close() {
    this.stopTimers(); clearTimeout(this.empty);
    for (const p of this.players.values()) clearTimeout(p.gone);
    clearTimeout(this.warming); this.players.clear(); this.closed = true; this.onEmpty();
  }

  // ---- Messages from players ----
  handle(id, m) {
    const p = this.players.get(id);
    if (!p || !m || typeof m !== 'object') return;
    const host = id === this.host;
    if (m.t === 'guess') return this.phase === 'bomb' ? this.defuse(p, text(m.v, 80)) : this.guess(p, text(m.v, 80));
    if (m.t === 'type') return this.typing(p, text(m.v, 60));
    if (m.t === 'replay') return this.replay(p);
    if (m.t === 'chat') {
      const v = text(m.v, 200);
      if (v && this.s.chat) this.all({ t: 'chat', id, name: p.name, color: p.color, v: this.hides(v, p) ? '(hidden: that gives it away)' : v });
      return;
    }
    if (m.t === 'gif') {
      const now = Date.now();
      if (!this.s.chat || now - (p.gifAt ?? 0) < 1200 || typeof m.v !== 'string' || !(m.v.length < 400 ? GIF_FROM.test(m.v) : m.v.length < CHAT_GIF_MOST && IMG.test(m.v))) return;
      p.gifAt = now; this.all({ t: 'chat', id, name: p.name, color: p.color, v: '', gif: m.v });
      return;
    }
    if (m.t === 'react') {
      const now = Date.now();
      if (!EMOJI.includes(m.v) || now - (p.reactAt ?? 0) < 250) return;
      p.reactAt = now; this.all({ t: 'react', id, v: m.v });
      return;
    }
    if (m.t === 'ring') { p.ring = typeof m.v === 'string' && (m.v === 'rainbow' || /^#[0-9a-f]{6}$/i.test(m.v)) ? m.v : null; return this.sync(); }
    if (m.t === 'got') { for (const x of [...this.queue, this.next]) if (x && this.asset(x) === m.v) x.have.add(id); return; }
    if (m.t === 'leave') return this.leave(id);
    if (m.t === 'face') return this.setFace(p, m.v);
    if (m.t === 'take') return this.take(p, m.v);
    if (m.t === 'redo') return this.redo(p);
    if (m.t === 'vote') return this.vote(p, m.n, m.v);
    if (!host) return;
    if (m.t === 'kick' && m.id !== id && this.players.has(m.id)) {
      const k = this.players.get(m.id);
      if (k.bot) return;
      this.banned.add(m.id); this.send(m.id, { t: 'kicked' }); this.leave(m.id);
    } else if (m.t === 'host' && this.players.get(m.id)?.online && !this.players.get(m.id).bot) {
      this.host = m.id; this.say(`${this.players.get(m.id).name} is now the host`); this.sync();
    } else if (m.t === 'stop' && this.phase !== 'lobby') this.toLobby();
    else if (m.t === 'next') this.onward();
    else if (m.t === 'play' && this.phase === 'listen') this.listen(Number.isInteger(m.n) && this.takes[m.n] ? m.n : this.now);
    // The host can change game at any time. Everyone stays in the room.
    else if (m.t === 'game' && GAMES.includes(m.v) && this.phase !== 'lobby') { this.game = m.v; this.setBots(); this.toLobby(); }
    else if (this.phase !== 'lobby') return;
    else if (m.t === 'set') { this.s = clean(m.v, this.s); this.setBots(); this.sync(); this.warm(); }
    else if (m.t === 'game' && GAMES.includes(m.v)) { this.game = m.v; this.setBots(); this.sync(); this.warm(); }
    else if (m.t === 'custom') this.setCustom(m.game, m.v);
    else if (m.t === 'start') this.start(id);
  }
  setCustom(game, list) {
    if (!Array.isArray(list)) return;
    if (game === 'quiz') {
      this.custom.quiz = list.slice(0, 200).map((q) => ({
        q: text(q?.q, 200), a: (Array.isArray(q?.a) ? q.a : []).slice(0, 12).map((x) => text(x, 80)).filter((x) => norm(x)),
        img: typeof q?.img === 'string' && q.img.length < 200000 && IMG.test(q.img) ? q.img : null,
      })).filter((q) => q.a.length && (q.q || q.img));
      if (!this.custom.quiz.length && this.s.qCustom !== 'off') this.s.qCustom = 'off';
    } else if (game === 'bee') {
      this.custom.bee = list.slice(0, 300).map((w) => ({ w: text(w?.w, 60), d: text(w?.d, 160) })).filter((w) => spell(w.w));
      if (!this.custom.bee.length && this.s.bCustom !== 'off') this.s.bCustom = 'off';
    }
    this.used[game === 'bee' ? 'bee' : 'quiz'] = new Set();
    this.sync(); this.warm();
  }
  setBots() {
    const bots = [...this.players.values()].filter((p) => p.bot);
    const want = this.game === 'rap' ? 0 : this.s.bots; // computers can't rap
    for (const b of bots.slice(want)) this.players.delete(b.id);
    for (let i = bots.length; i < want; i++) this.add({ id: 'bot' + i, name: BOTS[i], bot: true });
  }

  // ---- Question picking ----
  pool() {
    const s = this.s;
    if (this.game === 'rap') return s.rDiff.flatMap((d) => RHYMES[d]);
    if (this.game === 'quiz') {
      const mine = this.custom.quiz.map((q, i) => ({ key: 'c' + i, cat: 'custom', diff: 0, q: q.q || 'What is this?', a: q.a, media: q.img ? { img: q.img } : {} }));
      if (s.qCustom === 'only') return mine;
      const bank = [...QUESTIONS, ...this.extra].flatMap((q, i) => s.qCats.includes(q[0]) && s.qDiff.includes(String(q[1])) && (s.qKind === 'all' || kindOf(q[4]) === s.qKind) ? [{ key: i, cat: q[0], diff: q[1], q: q[2], a: q[3], media: q[4] }] : []);
      return s.qCustom === 'mix' ? [...bank, ...mine] : bank;
    }
    const mine = this.custom.bee.map((w, i) => ({ key: 'c' + i, cat: 'custom', a: [w.w], def: w.d, media: { say: w.w } }));
    if (s.bCustom === 'only') return mine;
    const bank = WORDS.flatMap((w, i) => s.bDiff.includes(w[0]) ? [{ key: i, cat: w[0], a: [w[1]], def: w[2], media: { voice: [typeof w[3] === 'string' ? w[3] : w[0], w[4]] } }] : []);
    return s.bCustom === 'mix' ? [...bank, ...mine] : bank;
  }
  // Which categories have questions of the chosen type and difficulty, so the lobby can fade the others.
  catsWithQuestions() {
    const s = this.s, on = new Set();
    for (const q of [...QUESTIONS, ...this.extra]) if (!on.has(q[0]) && s.qDiff.includes(String(q[1])) && (s.qKind === 'all' || kindOf(q[4]) === s.qKind)) on.add(q[0]);
    return [...on];
  }
  // Spelling words are chosen one ahead, so their recording is there in time too.
  word() {
    const now = this.wordNext?.pool === this.s.bDiff.join() ? this.wordNext.x : this.pick(), x = this.pick();
    this.wordNext = { pool: this.s.bDiff.join(), x }; this.ahead = x.media.voice?.[0] ?? null; this.soon();
    return now;
  }
  pick() {
    const used = this.used[this.game];
    const all = this.pool();
    let free = all.filter((x) => !used.has(x.key));
    if (!free.length) { for (const x of all) used.delete(x.key); free = all; }
    if (this.game === 'bee' && this.s.bRamp && this.s.bCustom !== 'only') {
      const lv = this.s.bDiff, span = this.s.bMode === 'points' ? this.s.bRounds : 6 * lv.length;
      const want = lv[Math.min(lv.length - 1, Math.floor(((this.round - 1) / span) * lv.length))];
      const at = free.filter((x) => x.cat === want || x.cat === 'custom');
      if (at.length) free = at;
    }
    // Every category that is switched on has exactly the same chance, however many questions it holds. The only thing that
    // changes it is having just been asked, which makes a category less likely for a few questions, the same way for all.
    if (this.game === 'quiz') {
      const wordy = (x) => !!x.media?.clues, cats = [...new Set(all.map((x) => x.cat))];
      const odds = cats.map((c) => { const ago = this.lately.lastIndexOf(c); return ago < 0 ? 1 : [0.12, 0.35, 0.6, 0.8][this.lately.length - 1 - ago] ?? 1; });
      let n = Math.random() * odds.reduce((t, o) => t + o, 0);
      const c = cats.find((_, i) => (n -= odds[i]) < 0) ?? cats[0];
      this.lately = [...this.lately, c].slice(-4);
      // A small category that has been used up starts over, so it keeps its share.
      if (!free.some((x) => x.cat === c)) for (const x of all) if (x.cat === c) { used.delete(x.key); free.push(x); }
      free = free.filter((x) => x.cat === c);
      const share = CLUE_SHARE;
      // Some kinds of question are kept rare, so the rest of the category isn't drowned out.
      const odd = { clue: share, ...RARE }, kind = (x) => wordy(x) ? 'clue' : Object.keys(RARE).find((k) => x.q.includes(k)) ?? 'main';
      // In a long game, seen pictures come round again before the rare kinds take over.
      if (!free.some((x) => kind(x) === 'main')) for (const x of all) if (x.cat === c && kind(x) === 'main') { used.delete(x.key); free.push(x); }
      const kinds = Object.groupBy ? Object.groupBy(free, kind) : free.reduce((o, x) => { (o[kind(x)] ??= []).push(x); return o; }, {});
      if (kinds.main) {
        let roll = Math.random(), set = kinds.main;
        for (const [k, l] of Object.entries(kinds)) if (k !== 'main' && (roll -= odd[k]) < 0) { set = l; break; }
        // Pictures come first, even in a category with lots of song clips.
        const seenPics = set.filter((x) => !x.media?.clips), heard = set.filter((x) => x.media?.clips);
        free = seenPics.length && heard.length ? (Math.random() < (c === 'music' ? MUSIC_PICTURES : PICTURE_SHARE) ? seenPics : heard) : set;
      }
    }
    const x = free[Math.floor(Math.random() * free.length)];
    used.add(x.key); x.have = new Set();
    if (x.media?.about) x.about = x.media.about;
    if (x.media?.clues) { x.clues = x.media.clues; x.media = {}; }
    const kind = x.media?.clips ? 'clip' : 'pic', list = x.media?.clips ?? x.media?.pics;
    if (list) {
      // One picture out of the several this answer may have.
      const [src, by, link, crop, hide] = list[Math.floor(Math.random() * list.length)];
      x.credit = { by, link }; x.media = {}; x.loading = true; if (this.direct && kind === 'pic') x.early = src;
      Promise.resolve(this.photo(src)).then((url) => { x.media = { [kind]: url, ...(crop && { crop }), ...(hide && { hide }) }; }, () => { x.bad = true; }).finally(() => { x.loading = false; x.readyAt = Date.now(); this.soon(); });
    }
    return x;
  }

  // ---- Getting the next questions ready ----
  // The next few questions are picked early, and everyone's browser loads their pictures before they're asked.
  asset(x) { if (x.early) return 'pic:' + x.early; const m = x.media ?? {}; return m.pic ? 'pic:' + m.pic : m.flag ? 'flag:' + m.flag : m.map ? 'map:' + m.map : m.clip ? 'clip:' + m.clip : null; }
  fill() {
    this.queue = this.queue.filter((x) => !x.bad);
    while (this.queue.length < Math.min(AHEAD, this.pool().length)) this.queue.push(this.pick());
    this.soon();
  }
  soon() {
    if (this.closed) return;
    const list = this.game === 'bee' ? (this.ahead ? ['voice:' + this.ahead] : []) : this.game !== 'quiz' ? [] : this.queue.filter((x) => !x.bad && (x.early || !x.loading)).map((x) => this.asset(x)).filter(Boolean), v = JSON.stringify(list);
    for (const p of this.humans()) if (p.online && p.soon !== v && list.length) { p.soon = v; this.send(p.id, { t: 'soon', v: list }); }
  }
  empties() { for (const x of this.queue) this.used.quiz.delete(x.key); this.queue = []; }
  // In the lobby, once the host stops changing options for a moment.
  warm() {
    clearTimeout(this.warming); if (this.phase !== 'lobby') return;
    this.empties(); if (this.game !== 'quiz' || this.closed) return;
    this.warming = setTimeout(() => { if (this.phase === 'lobby' && this.game === 'quiz' && !this.closed && this.pool().length) { this.warmed = Date.now(); this.fill(); } }, 250);
    this.warming.unref?.();
  }
  // Everyone has this picture already, or has had a fair chance to load it.
  settled(x) {
    if (x.loading || x.bad) return false;
    const a = this.asset(x); if (!a || a.startsWith('clip:')) return true;
    return Date.now() - (x.readyAt ?? 0) > 8000 || this.humans().every((p) => !p.online || x.have.has(p.id));
  }

  // ---- Rounds ----
  after(ms, fn) { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); return t; }
  stopTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  start(id) {
    if (!this.pool().length) return this.send(id, { t: 'error', v: this.game === 'quiz' ? (this.s.qCustom === 'only' ? 'Add some questions of your own first, or turn off “Only mine”.' : 'No questions match these settings. Pick another category, question type or difficulty.') : 'Add some words of your own first, or turn off “Only mine”.' });
    this.round = 0; this.cur = null; this.beat = null; this.takes = []; this.next = null; this.wordNext = null; this.lately = [];
    clearTimeout(this.warming);
    // Song links go stale after a while in the lobby.
    if (Date.now() - (this.warmed ?? 0) > 300000) this.empties();
    if (this.game === 'quiz') this.fill();
    for (const p of this.players.values()) Object.assign(p, { imgFor: null, score: 0, lives: this.s.bLives, out: false, streak: 0, right: 0, best: 0 }, this.blank());
    this.startCount = this.players.size;
    // The rhyme game counts in on its own beat, with the blocks already showing.
    if (this.game === 'rap') return this.record();
    this.phase = 'countdown'; this.until = Date.now() + 3000;
    this.sync();
    this.after(3000, () => this.bombing() ? this.lightFuse() : this.ask());
  }

  // ---- Spelling Bomb ----
  // One player at a time. The bomb's timer keeps running as it is passed on, and only a blast refills it.
  lightFuse() {
    this.seats = shuffle([...this.players.keys()]); this.last = null; this.turn = this.seats.at(-1);
    this.passBomb(this.turn, this.s.bFuse * 1000);
  }
  // Hands the bomb to the next living player after `from`, with a new word.
  passBomb(from, ms) {
    ms ??= Math.max(Math.min(this.s.bFuse, this.s.bLeast) * 1000, this.until - Date.now());
    const live = (id) => { const p = this.players.get(id); return p && !p.out; }, n = this.seats.length, at = this.seats.indexOf(from);
    const ring = Array.from({ length: n }, (_, i) => this.seats[(at + 1 + i) % n]).filter(live);
    // Skip people who lost their connection, unless nobody else is left.
    const next = ring.find((id) => this.players.get(id).online) ?? ring[0];
    if (!next || this.over()) return this.finish();
    this.stopTimers();
    this.round++; this.cur = this.word(); this.turn = next; this.typed = '';
    for (const p of this.players.values()) Object.assign(p, this.blank());
    this.phase = 'bomb'; this.len = Math.max(ms, this.s.bFuse * 1000); this.began = Date.now(); this.until = this.began + ms;
    this.fuse = this.after(ms, () => this.boom());
    this.sync();
    const p = this.players.get(next); if (p.bot) this.botSpell(p);
  }
  typing(p, v) {
    if (this.phase !== 'bomb' || p.id !== this.turn) return;
    this.typed = v;
    for (const x of this.players.values()) if (!x.bot && x.online && x.id !== p.id) this.send(x.id, { t: 'typing', v });
  }
  defuse(p, v) {
    if (p.id !== this.turn || !v) return;
    if (!this.cur.a.some((a) => spell(a) === spell(v))) {
      p.streak = 0; this.typing(p, v);
      // A wrong spelling burns some of the fuse.
      const lost = this.s.bLose ? this.s.bLoss : 0;
      this.all({ t: 'missed', id: p.id, lost });
      this.send(p.id, { t: 'mark', r: 'no', left: null });
      if (!lost) return;
      this.until -= lost * 1000; clearTimeout(this.fuse); this.timers.delete(this.fuse);
      const left = this.until - Date.now();
      if (left <= 0) return this.boom();
      this.fuse = this.after(left, () => this.boom());
      return this.sync();
    }
    p.streak++; p.right++; p.best = Math.max(p.best, p.streak); p.score += 10;
    // A correct word buys the bomb some time, but never more than it started with.
    const had = Math.max(0, this.until - Date.now()), full = this.s.bFuse * 1000, now = Math.max(had, Math.min(full, had + this.s.bGain * 1000));
    const next = Math.max(now, Math.min(full, this.s.bLeast * 1000));
    this.last = { id: p.id, word: this.cur.a[0], gain: Math.round((next - had) / 1000) };
    this.send(p.id, { t: 'mark', r: 'yes', left: null });
    this.passBomb(p.id, next);
  }
  boom() {
    const p = this.players.get(this.turn);
    if (p) { p.lives--; p.streak = 0; if (p.lives <= 0) { p.out = true; p.outAt = this.round; } }
    this.last = null; this.stopTimers(); this.phase = 'boom'; this.until = Date.now() + 3000;
    this.sync();
    const from = this.turn;
    this.after(3000, () => this.over() ? this.finish() : this.passBomb(from, this.s.bFuse * 1000));
  }
  // Computers type letter by letter, like everyone else, and may need a few tries.
  botSpell(p) {
    const [hit, lo, hi] = SKILL[this.s.botSkill], word = this.cur.a[0].toLowerCase(), lvl = ['easy', 'medium', 'hard', 'expert'].indexOf(this.cur.cat) + 1, round = this.round;
    const go = (wait) => {
      const say = Math.random() < hit * (1.25 - 0.15 * Math.max(1, lvl)) ? word : wobble(word), pace = 110 + 160 * (lo + Math.random() * (hi - lo));
      let t = wait;
      const mine = (fn) => () => { if (this.phase === 'bomb' && this.round === round && this.turn === p.id) fn(); };
      for (let i = 1; i <= say.length; i++) this.after(t += pace * (0.6 + Math.random() * 0.8), mine(() => this.typing(p, say.slice(0, i))));
      this.after(t + 350, mine(() => { this.defuse(p, say); if (this.round === round) go(700); }));
    };
    go(1300);
  }

  // ---- Rhyme game ----
  // Everyone records in their own time. When all are ready, the host plays the raps one by one for the whole
  // room, like flipping through the albums in Gartic Phone. Then a vote, the verdict, and the next round.
  phaseFor(phase, ms, next) {
    this.stopTimers(); this.phase = phase; this.len = ms; this.until = Date.now() + ms;
    this.after(ms, next);
  }
  // The host's "next" button.
  onward() {
    if (this.phase === 'record') this.hurry();
    else if (this.phase === 'listen') this.listen(this.now + 1);
    else if (this.phase === 'vote') this.verdict();
    else if (this.phase === 'verdict') this.round >= this.s.rRounds ? this.finish() : this.record();
  }
  rhymes() {
    const n = this.s.rLines, bank = shuffle(this.pool().map((g) => [...g])), scheme = this.s.rScheme, out = [];
    while (out.length < n) {
      // Each letter in the scheme gets a sound of its own.
      const mine = {};
      for (const c of new Set(scheme)) {
        const need = [...scheme].filter((x) => x === c).length, at = bank.findIndex((g) => g.length >= need);
        mine[c] = shuffle(bank.splice(at, 1)[0]);
      }
      for (const c of scheme) out.push(mine[c].pop());
    }
    return out.slice(0, n);
  }
  // Players don't get each other's words, as long as there are enough rhymes to go round.
  wordsFor() {
    if (this.s.rWords !== 'random') return this.shared;
    let best = null, least = Infinity;
    for (let i = 0; i < 40 && least; i++) { const w = this.rhymes(), same = w.filter((x) => this.taken.has(x)).length; if (same < least) { best = w; least = same; } }
    for (const w of best) this.taken.add(w);
    return best;
  }
  record() {
    this.round++; this.takes = []; this.ballots = new Map();
    // Recordings are labelled with the round they belong to, across games too, so an old one can never play in a new round.
    this.lap = `${Date.now().toString(36)}-${this.round}`;
    const s = this.s, bank = BEATS.filter((b) => b.id !== this.beat?.id), b = BEATS.find((x) => x.id === s.rBeat) ?? bank[Math.floor(Math.random() * bank.length)];
    this.beat = { id: b.id, bpm: b.bpm, lines: s.rLines };
    // The same words for everyone, or a different set for each player. The rhyme scheme is the same either way.
    this.shared = this.rhymes(); this.taken = new Set();
    for (const p of this.players.values()) Object.assign(p, this.blank(), { words: this.wordsFor(), votes: 0, out: false });
    const limit = +s.rTime * 1000;
    this.stopTimers(); this.phase = 'record'; this.hurried = false; this.len = limit; this.until = Date.now() + limit;
    if (limit) this.after(limit, () => this.hurry());
    this.sync();
  }
  // Time's up, or the host is done waiting. Whatever people have recorded so far is sent in.
  hurry() {
    if (this.hurried) return;
    this.hurried = true; this.stopTimers(); this.until = Date.now();
    this.all({ t: 'hurry' }); this.sync();
    this.after(6000, () => this.listen(0));
  }
  take(p, v) {
    if (this.phase !== 'record' || p.done || p.bot) return;
    if (v !== null) {
      const most = Math.ceil((barMs(this.beat) * this.beat.lines / 1000 + 2) * VOICE_RATE * 4 / 3) + 8;
      if (typeof v !== 'string' || v.length > most || v.length % 4 || !VOICE.test(v)) return this.send(p.id, { t: 'error', v: 'That recording could not be sent. Try once more.' });
      this.takes.push({ id: p.id, name: p.name, color: p.color, words: p.words, data: v });
    }
    p.done = true; p.ok = v !== null;
    this.sync(); this.checkDone();
  }
  // Changed their mind while others are still recording.
  redo(p) {
    if (this.phase !== 'record' || !p.done || this.hurried) return;
    this.takes = this.takes.filter((t) => t.id !== p.id); p.done = p.ok = false; this.sync();
  }
  // Plays rap number i for the whole room, then waits for the host to move on.
  listen(i) {
    if (this.phase === 'record') { shuffle(this.takes).forEach((t, n) => { t.n = n; }); this.plays = 0; this.sent = new Set(); }
    if (!this.takes.length) return this.verdict();
    if (i >= this.takes.length) return this.takes.length > 1 ? this.poll() : this.verdict();
    this.now = i; this.plays++; this.heard = false; this.lead = this.plays === 1 ? 3500 : 2200;
    this.takes[i].heard = true;
    this.phaseFor('listen', this.lead + barMs(this.beat) * this.beat.lines + 900, () => { this.heard = true; this.sync(); });
    this.sync();
    // The next rap is sent along early, so it has arrived by the time it's played.
    for (const n of [i, i + 1]) if (this.takes[n] && !this.sent.has(n)) { this.sent.add(n); this.all({ t: 'voice', lap: this.lap, n, v: this.takes[n].data }); }
  }
  // The order changes after the vote, so takes are always found by number.
  // Someone who reconnects needs the recordings played so far.
  resend(p) {
    if (this.game !== 'rap' || p.bot || !['listen', 'vote', 'verdict'].includes(this.phase)) return;
    this.takes.forEach((t) => { if (this.sent.has(t.n)) this.send(p.id, { t: 'voice', lap: this.lap, n: t.n, v: t.data }); });
  }
  // With only two raps, "pick the best but not your own" always ties, so those are rated instead.
  stars() { return this.s.rVote === 'stars' || this.takes.length < 3; }
  poll() {
    this.takes.forEach((t) => { if (!this.sent.has(t.n)) { this.sent.add(t.n); this.all({ t: 'voice', lap: this.lap, n: t.n, v: t.data }); } });
    for (const p of this.players.values()) p.done = false;
    this.phaseFor('vote', this.s.rVoteTime * 1000, () => this.verdict());
    this.sync();
  }
  vote(p, n, v) {
    if (this.phase !== 'vote' || p.bot || !Number.isInteger(n) || !this.takes[n] || this.takes[n].id === p.id) return;
    const mine = this.ballots.get(p.id) ?? {};
    if (this.stars()) { if (![1, 2, 3, 4, 5].includes(v)) return; mine[n] = v; this.ballots.set(p.id, mine); } else this.ballots.set(p.id, { [n]: 1 });
    p.done = Object.keys(this.ballots.get(p.id)).length >= (this.stars() ? this.takes.filter((t) => t.id !== p.id).length : 1);
    this.sync(); this.checkDone();
  }
  verdict() {
    const stars = this.stars();
    for (const [n, t] of this.takes.entries()) {
      const got = [...this.ballots.values()].map((b) => b[n]).filter(Boolean);
      t.votes = got.length; t.avg = got.length ? got.reduce((a, b) => a + b, 0) / got.length : 0;
      t.points = stars ? Math.round(t.avg * 2) : t.votes * 10;
    }
    const top = Math.max(0, ...this.takes.map((t) => t.points));
    for (const t of this.takes) {
      t.won = top > 0 && t.points === top;
      const p = this.players.get(t.id); if (!p) continue;
      p.gain = t.points; p.score += t.points; p.right += t.won ? 1 : 0;
    }
    this.takes.sort((a, b) => b.points - a.points);
    this.phaseFor('verdict', Math.max(6, this.s.reveal) * 1000 + 4000, () => this.round >= this.s.rRounds ? this.finish() : this.record());
    this.sync();
  }
  rapView(id, me) {
    const at = this.phase, stars = this.stars?.() && this.takes?.length;
    const v = { beat: this.beat, of: this.s.rRounds, scheme: this.s.rScheme, own: this.s.rWords === 'random', first: this.s.rPlace === 'first', lap: this.lap, bar: barMs(this.beat) };
    if (at === 'record') Object.assign(v, { words: me?.words ?? this.shared, limit: +this.s.rTime, hurried: this.hurried });
    if (at === 'listen') Object.assign(v, { now: this.now, plays: this.plays, heard: this.heard, lead: this.lead });
    if (['listen', 'vote', 'verdict'].includes(at)) {
      v.stars = !!stars;
      v.takes = this.takes.map((t) => ({
        n: t.n, id: t.id, mine: t.id === id, heard: !!t.heard, name: t.name, color: t.color, words: t.words,
        vote: this.ballots.get(id)?.[t.n] ?? 0, ...(at === 'verdict' ? { points: t.points, votes: t.votes, avg: t.avg, won: t.won } : {}),
      }));
    }
    return v;
  }
  // Quiz questions come from the queue: the first one whose picture everybody has.
  ask(waited = 0) {
    if (this.game === 'quiz') {
      this.fill();
      const q = this.queue, fresh = q.findIndex((x) => this.settled(x) && x.cat !== this.cur?.cat), at = q[0] && this.settled(q[0]) ? 0 : fresh >= 0 ? fresh : q.findIndex((x) => this.settled(x)), any = q.findIndex((x) => !x.loading && !x.bad);
      if (at < 0 && (any < 0 ? waited < 9000 : waited < 3500)) return void this.after(100, () => this.ask(waited + 100));
      this.next = q.splice(Math.max(0, at >= 0 ? at : any), 1)[0];
    }
    this.round++;
    this.cur = this.game === 'quiz' ? this.next : this.word();
    this.next = null; if (this.game === 'quiz') this.fill();
    for (const p of this.players.values()) Object.assign(p, this.blank());
    const bee = this.game === 'bee';
    let secs = bee ? this.s.bTime * (1 - this.s.bShrink / 100) ** (this.round - 1) : kindOf(this.cur.media) === 'audio' ? AUDIO_SECS : this.s.qTime;
    secs = Math.max(3, secs);
    // The word needs a moment to be heard before the clock matters.
    this.lead = bee ? 1200 : 0;
    this.len = secs * 1000;
    this.began = Date.now() + this.lead; this.until = this.began + this.len;
    this.rank = 0; this.phase = 'ask'; this.hint = null; this.clueCount = 1;
    this.sync();
    this.after(this.lead + this.len, () => this.reveal());
    if (!bee && this.s.qHints) this.planHints();
    // Clue cards start with the hardest clue and add the others as time passes.
    if (this.cur.clues) for (let k = 1; k < this.cur.clues.length; k++) {
      this.after(this.len * k * 0.3, () => { if (this.phase === 'ask') { this.clueCount = k + 1; this.sync(); } });
    }
    for (const p of this.players.values()) if (p.bot && !p.out) this.botPlay(p);
  }
  planHints() {
    const a = [...this.cur.a[0]];
    const spots = shuffle(a.flatMap((c, i) => /[\p{L}\p{N}]/u.test(c) ? [i] : []));
    const show = new Set(), n = Math.max(1, Math.floor(spots.length * 0.4)), round = this.round;
    const steps = Math.min(4, n);
    for (let k = 0; k < steps; k++) this.after(this.len * (0.5 + 0.1 * k), () => {
      if (this.phase !== 'ask' || this.round !== round) return;
      for (const i of spots.slice(0, Math.ceil(n * (k + 1) / steps))) show.add(i);
      this.hint = a.map((c, i) => /[\p{L}\p{N}]/u.test(c) && !show.has(i) ? '_' : c).join('');
      if (steps && spots.length > 1) this.sync();
    });
  }
  botPlay(p) {
    const [hit, lo, hi] = SKILL[this.s.botSkill];
    const lvl = this.game === 'quiz' ? this.cur.diff : ['easy', 'medium', 'hard', 'expert'].indexOf(this.cur.cat) + 1;
    const ok = Math.random() < hit * (1.25 - 0.15 * Math.max(1, lvl));
    const at = this.lead + this.len * (lo + Math.random() * (hi - lo));
    const round = this.round;
    this.after(at, () => {
      if (this.phase !== 'ask' || this.round !== round || p.done) return;
      if (ok) this.guess(p, this.cur.a[0]);
      else if (this.game === 'bee') this.guess(p, wobble(this.cur.a[0]));
      else {
        // A believable wrong answer: one from the same kind of question.
        const like = QUESTIONS.filter((q) => q[0] === this.cur.cat && q[2] === this.cur.q && judge(q[3][0], this.cur.a, 'loose', this.cur.cat) === 'no');
        if (like.length) this.guess(p, like[Math.floor(Math.random() * like.length)][3][0]);
      }
    });
  }
  // Points count the moment they're scored.
  earn(p, n) { p.gain += n; p.score = Math.max(0, p.score + n); }
  guess(p, v) {
    if (this.phase !== 'ask' || p.done || p.out || !v) return;
    const s = this.s, now = Date.now();
    const used = Math.max(0, now - this.began), left = Math.max(0, 1 - used / this.len);
    p.tries++;
    if (this.game === 'quiz') {
      const r = judge(v, this.cur.a, s.qTypos, this.cur.cat), cap = +s.qGuesses;
      if (r === 'yes') {
        p.streak++; p.right++; p.best = Math.max(p.best, p.streak);
        this.earn(p, (s.qScoring === 'flat' ? 10 : s.qScoring === 'timed' ? Math.max(1, Math.ceil(left * 10)) : Math.max(1, 10 - this.rank))
          + (this.rank === 0 ? s.qFirst : 0) + (s.qStreak ? Math.min(5, p.streak - 1) : 0));
        this.rank++; Object.assign(p, { done: true, ok: true, ms: used, said: v });
      } else {
        p.guesses.push(v); p.guesses = p.guesses.slice(-8);
        if (s.qPenalty) this.earn(p, -s.qPenalty);
        if (cap && p.tries >= cap) p.done = true;
      }
      this.send(p.id, { t: 'mark', r, left: cap ? cap - p.tries : null });
    } else {
      const ok = this.cur.a.some((a) => spell(a) === spell(v)), cap = +s.bTries;
      if (ok) {
        p.streak++; p.right++; p.best = Math.max(p.best, p.streak);
        this.earn(p, 10 + (s.bSpeed ? Math.round(left * 5) : 0));
        Object.assign(p, { done: true, ok: true, ms: used });
      } else { p.guesses.push(v); p.guesses = p.guesses.slice(-8); if (cap && p.tries >= cap) p.done = true; }
      this.send(p.id, { t: 'mark', r: ok ? 'yes' : 'no', left: cap ? cap - p.tries : null });
    }
    this.sync(); this.checkDone();
  }
  replay(p) {
    if (this.phase === 'bomb') return this.send(p.id, { t: 'play' });
    if (this.phase !== 'ask' || this.game !== 'bee' || p.replays >= +this.s.bReplays) return;
    p.replays++;
    this.send(p.id, { t: 'play' }); this.sync();
  }
  checkDone() {
    if (!this.s.skip && this.phase !== 'record') return;
    if (['record', 'vote'].includes(this.phase)) {
      // Someone whose rap is the only one left to vote on has nothing to choose.
      const busy = this.humans().filter((p) => p.online && !p.done);
      if (this.phase === 'vote' ? busy.length : busy.length || !this.humans().some((p) => p.online)) return;
      return { record: () => this.listen(0), vote: () => this.verdict() }[this.phase]();
    }
    if (this.phase !== 'ask') return;
    const live = [...this.players.values()].filter((p) => p.online && !p.out);
    if (live.every((p) => p.done)) { this.stopTimers(); this.phase = 'wait'; this.after(500, () => this.reveal()); }
  }
  reveal() {
    this.stopTimers();
    const lives = this.knock();
    const playing = [...this.players.values()].filter((p) => !p.out);
    for (const p of playing) {
      if (!p.ok) p.streak = 0;
      if (lives) { p.lostLife = !p.ok; if (!p.ok) p.lives--; }
    }
    if (lives) {
      // If a word knocks out everyone at once, they all get another go.
      const falling = playing.filter((p) => p.lives <= 0);
      this.saved = playing.length > 1 && falling.length === playing.length;
      for (const p of falling) { if (this.saved) p.lives = 1; else { p.out = true; p.outAt = this.round; } }
    }
    this.phase = 'reveal'; this.until = Date.now() + this.s.reveal * 1000;
    this.sync();
    this.after(this.s.reveal * 1000, () => this.over() ? this.finish() : this.ask());
  }
  over() {
    const all = [...this.players.values()];
    if (this.game === 'rap') return this.round >= this.s.rRounds;
    if (this.game === 'quiz') {
      if (this.s.qEnd === 'rounds') return this.round >= this.s.qRounds;
      const top = Math.max(...all.map((p) => p.score));
      return top >= this.s.qTarget && all.filter((p) => p.score === top).length === 1 || this.round >= 500;
    }
    if (this.s.bMode === 'points') return this.round >= this.s.bRounds;
    // Nobody wants to watch computers pass a bomb to each other all night.
    if (this.bombing() && !all.some((p) => !p.out && !p.bot)) return true;
    return all.filter((p) => !p.out).length <= (this.startCount > 1 ? 1 : 0);
  }
  order() {
    const lives = this.knock();
    return [...this.players.values()].sort((a, b) => lives && this.phase !== 'lobby'
      ? (a.out - b.out) || (b.lives - a.lives) || ((b.outAt ?? 0) - (a.outAt ?? 0)) || (b.score - a.score) : b.score - a.score);
  }
  finish() {
    this.stopTimers(); this.phase = 'over'; this.until = Date.now() + 25000;
    this.sync();
    this.after(25000, () => this.toLobby());
  }
  toLobby() { this.stopTimers(); this.turn = null; this.phase = 'lobby'; this.takes = []; this.cur = null; this.next = null; this.sync(); this.warm(); }

  // ---- What each player gets to see ----
  hides(v, p) {
    if (!['ask', 'wait', 'bomb'].includes(this.phase)) return false;
    return this.cur.a.some((a) => { const n = norm(a), g = norm(v); return n.length > 1 && (n.length > 3 ? g.includes(n) : g === n); });
  }
  view(id) {
    const me = this.players.get(id), bee = this.game === 'bee', c = this.cur;
    const asking = ['ask', 'wait', 'bomb'].includes(this.phase), shown = this.phase === 'reveal' || this.phase === 'boom';
    const v = {
      t: 'state', code: this.code, game: this.game, phase: this.phase, s: this.s, me: id, host: this.host, round: this.round, local: this.local,
      left: Math.max(0, (this.until ?? 0) - Date.now()), len: this.phase === 'reveal' ? this.s.reveal * 1000 : this.len, saved: shown && !!this.saved && bee && this.s.bMode === 'lives',
      custom: { quiz: this.custom.quiz.length, bee: this.custom.bee.length }, available: this.phase === 'lobby' ? this.pool().length : undefined, cats: this.phase === 'lobby' && this.game === 'quiz' ? this.catsWithQuestions() : undefined,
      bomb: ['bomb', 'boom'].includes(this.phase) ? { turn: this.turn, seats: this.seats.filter((x) => this.players.has(x)), typed: this.typed, last: this.last } : undefined,
      rap: this.game === 'rap' && this.beat && !['lobby', 'countdown'].includes(this.phase) ? this.rapView(id, me) : undefined,
      players: this.order().map((p) => {
        const open = p.id === id || !asking || (!bee && this.s.qShow === 'live');
        const guesses = open && !(!bee && this.s.qShow === 'never' && p.id !== id) ? p.guesses.slice(-1) : [];
        return { id: p.id, name: p.name, color: p.color, ring: p.ring ?? null, bot: p.bot, online: p.online, score: p.score, lives: p.lives, out: p.out, done: p.done, ok: p.ok, ms: p.ms, gain: shown || asking || this.phase === 'verdict' ? p.gain : 0, streak: p.streak, right: p.right, best: p.best, guess: guesses[0] ?? null, said: asking && p.id !== id ? null : p.said };
      }),
    };
    if (c && (asking || shown)) {
      v.q = { cat: c.cat, diff: c.diff, media: c.media };
      // Pictures are big, so each player is sent one only once per question.
      if (c.media.img) { if (me && me.imgFor !== this.round) me.imgFor = this.round; else v.q.media = { img: true }; }
      if (bee) {
        if (this.s.bDef || shown) v.q.def = c.def;
        if (this.s.bLen) v.q.n = c.a[0].length;
        v.q.replays = this.bombing() || +this.s.bReplays >= 99 ? null : +this.s.bReplays - (me?.replays ?? 0);
      } else { v.q.text = c.q; if (c.about) v.q.about = c.about; if (asking && this.hint) v.q.hint = this.hint; if (c.clues) v.q.clues = shown ? c.clues : c.clues.slice(0, this.clueCount); }
      if (shown) { v.q.answer = c.a[0]; if (c.credit) v.q.credit = c.credit; }
    }
    return v;
  }
  all(m) { for (const p of this.players.values()) if (!p.bot && p.online) this.send(p.id, m); }
  say(v) { this.all({ t: 'chat', v }); }
  sync() { for (const p of this.players.values()) if (!p.bot && p.online) this.send(p.id, this.view(p.id)); }
}

function wobble(w) {
  const i = 1 + Math.floor(Math.random() * Math.max(1, w.length - 2)), r = Math.random();
  const out = r < 0.4 ? w.slice(0, i) + w.slice(i + 1) : r < 0.7 ? w.slice(0, i) + w[i] + w.slice(i) : w.slice(0, i) + 'aeiou'[Math.floor(Math.random() * 5)] + w.slice(i + 1);
  return spell(out) === spell(w) ? w + 'e' : out;
}
