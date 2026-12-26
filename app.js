import { SETTINGS, CATEGORIES, LOCAL_TIPS } from './shared/settings.js';
import { rhymeGame } from './rap.js';
import { spellingBomb } from './bomb.js';
import { startPet } from './pet.js';
import { funStuff } from './fun.js';

const LOCAL = window.BLURT_LOCAL;
// Without a server (GitHub Pages), rooms run in the browser of whoever creates them. See net.js.
const P2P = window.BLURT_P2P;
const LETTERS = P2P ? 6 : 4, codeOf = (v) => { const c = v.trim().toUpperCase(); return c.length === LETTERS && /^[A-Z]+$/.test(c) ? c : null; };
const $ = (id) => document.getElementById(id);
// Builds an element. Text always goes in as text, never as HTML.
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'list') e[k] = v;
    else if (v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('blurt.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('blurt.' + k, JSON.stringify(v)); } catch { /* storage is off or full */ } },
};
const COLORS = ['#ff9b85', '#ffd166', '#7ddf9a', '#7cc8ff', '#f7a8d8', '#c7b3ff', '#8ee3e0', '#e6c39a', '#d6e86b', '#ffb454', '#a9c1d9', '#f0898f'];
const DIFF = { 1: 'Easy', 2: 'Medium', 3: 'Hard', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

let st = null;        // latest state from the game
let deadline = 0;     // when the current phase ends, on this device's clock
let stageKey = '';
let picture = null;
let toastTimer;
const toast = (v) => { $('toast').textContent = v; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000); };

// ---------- Sound ----------
const packs = {};
const pack = (name) => packs[name] ??= fetch(`assets/${name}.json`).then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).catch((e) => { delete packs[name]; throw e; });
const player = new Audio();
let ac, playNo = 0;
const volume = () => $('volume').value / 100;
$('volume').value = store.get('volume', 80);
$('volume').addEventListener('input', () => { store.set('volume', +$('volume').value); player.volume = volume(); rap.volume(); });
$('volume').addEventListener('change', () => beep([659]));
// Songs and beats have a slider of their own.
const LOUDEST = 0.2; // full slider: songs and beats sit well below the voices and sound effects
const music = () => $('music').value / 100 * LOUDEST;
$('music').value = store.get('music', store.get('volume', 80));
$('music').addEventListener('input', () => { store.set('music', +$('music').value); songVolume(); rap.volume(); });
let typing = store.get('typing', true);
const typingLabel = () => { $('typing').setAttribute('aria-pressed', String(typing)); $('typing').title = `Typing sound is ${typing ? 'on' : 'off'}`; };
$('typing').onclick = () => { typing = !typing; store.set('typing', typing); typingLabel(); if (typing) keySound(4); };
typingLabel();
// Phones only allow sound after a tap, so the first one unlocks the player.
addEventListener('pointerdown', () => {
  try { ac ??= new AudioContext(); ac.resume(); } catch { /* no effects */ }
  if (!song.src) { song.muted = true; song.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; song.play().catch(() => {}).finally(() => { song.muted = false; }); }
  if (!player.src) { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; player.play().catch(() => {}); }
}, { once: true });
function beep(notes, len = 0.11, loud = 1) {
  if (!ac || !volume()) return;
  notes.forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * len;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.16 * loud * volume(), t); g.gain.exponentialRampToValueAtTime(0.001, t + len * 1.6);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len * 1.7);
  });
}
// A soft key tap. Each one lands on a slightly different pitch, climbing as the answer gets longer.
let keyNoise;
function keySound(length, erase) {
  if (!typing || !ac || !volume()) return;
  const t = ac.currentTime, shift = 2 ** ((Math.random() * 5 - 2.5 + Math.min(length, 14) * 0.5 - (erase ? 9 : 0)) / 12);
  if (!keyNoise) {
    keyNoise = ac.createBuffer(1, ac.sampleRate * 0.03, ac.sampleRate);
    const d = keyNoise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(), o = ac.createOscillator(), g = ac.createGain();
  n.buffer = keyNoise; n.playbackRate.value = shift; f.type = 'bandpass'; f.frequency.value = 2600 * shift; f.Q.value = 0.9; ng.gain.value = 0.5 * volume();
  n.connect(f).connect(ng).connect(ac.destination); n.start(t);
  o.type = 'sine'; o.frequency.setValueAtTime(520 * shift, t); o.frequency.exponentialRampToValueAtTime(380 * shift, t + 0.05);
  g.gain.setValueAtTime(0.13 * volume(), t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.08);
}
const song = new Audio();
// Everyone can pause the song for themselves. The question's clock keeps going.
const paintSong = () => { const on = !song.paused && !song.ended; document.querySelector('.song')?.classList.toggle('on', on); const b = $('songplay'); if (b) { b.textContent = on ? 'Pause music' : 'Play music'; b.classList.toggle('hot', !on); } };
song.onplay = song.onpause = song.onended = paintSong;
// A song starts quiet and grows to the chosen loudness within a second. Pausing and playing again brings it straight back.
let swell = 1, swelling;
const songVolume = () => { song.volume = Math.min(1, music() * 0.8 * swell); };
function fadeIn() {
  clearInterval(swelling); swell = 0.12; songVolume(); const from = performance.now();
  swelling = setInterval(() => { const k = Math.min(1, (performance.now() - from) / 900); swell = 0.12 + 0.88 * k; songVolume(); if (k === 1) clearInterval(swelling); }, 60);
}
function toggleSong(src) { if (song.paused || song.ended) { if (!song.src.startsWith('http')) return playSong(src, true); clearInterval(swelling); swell = 1; songVolume(); song.play().catch(() => playSong(src, true)); } else song.pause(); }
function playSong(src, again) {
  const url = new URL(src, location.href).href;
  if (song.src !== url) song.src = url;
  else if (!again) return;
  song.currentTime = 0; fadeIn();
  song.play().catch((e) => { if (e.name === 'NotAllowedError') toast('Your browser blocked the sound. Press Play music to hear the song.'); });
}
function stopSong() { clearInterval(swelling); if (!song.paused) song.pause(); song.removeAttribute('src'); }
async function sayWord(media) {
  const no = ++playNo, rate = st.s.bVoice / 100;
  const btn = document.querySelector('.say');
  btn?.classList.remove('on'); void btn?.offsetWidth; btn?.classList.add('on');
  try {
    if (media.voice) {
      const clip = (await pack('voice-' + media.voice[0]))[media.voice[1]];
      if (no !== playNo) return;
      player.src = 'data:audio/mpeg;base64,' + clip;
      player.preservesPitch = true; player.playbackRate = rate; player.volume = volume();
      await player.play();
    } else {
      if (!window.speechSynthesis) throw Error('no voice');
      const u = new SpeechSynthesisUtterance(media.say);
      u.lang = 'en-US'; u.rate = 0.85 * rate; u.volume = volume();
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
    toast(e?.name === 'NotAllowedError' ? 'Your browser blocked the sound. Press the speaker to hear the word.' : 'The word could not be played.');
  }
}

// ---------- Profile pictures ----------
// The colored circle with someone's first letter, or their own picture. `faces` holds the pictures, by player.
const faces = new Map(), mugOf = (p) => faces.get(p.id) ?? (p.id === st?.me ? store.get('face', null) : null);
const fill = (e, src, name) => e.replaceChildren(src ? h('img', { src, alt: '', draggable: false }) : [...(name || '?')][0].toUpperCase());
// The border around a picture: a color, a rainbow, or none.
const ringOf = (p) => p.id === st?.me ? store.get('ring', null) : p.ring !== undefined ? p.ring : st?.players.find((x) => x.id === p.id)?.ring ?? null;
const ringOn = (e, v) => { e.classList.toggle('rainbow', v === 'rainbow'); e.style.setProperty('--ring', v && v !== 'rainbow' ? v : 'transparent'); };
function face(p, cls = '') { const e = h('span', { class: `dot ${cls}`, style: `background-color:${COLORS[p.color ?? 0]}` }); ringOn(e, ringOf(p)); e.dataset.who = p.id ?? ''; e.dataset.name = p.name; fill(e, mugOf(p), p.name); return e; }
// Moving pictures are kept as one file each, so redrawing the list doesn't start them over.
const blobOf = (v) => URL.createObjectURL(new Blob([Uint8Array.from(atob(v.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/gif' }));
function gotFaces(v) {
  for (const [id, src] of Object.entries(v)) {
    const old = faces.get(id); if (old?.startsWith('blob:')) URL.revokeObjectURL(old);
    if (src) faces.set(id, src.startsWith('data:image/gif') ? blobOf(src) : src); else faces.delete(id);
  }
  document.querySelectorAll('.dot[data-who]').forEach((e) => { if (e.dataset.who in v) fill(e, faces.get(e.dataset.who), e.dataset.name); });
}
function setMyFace(v) {
  store.set('face', v); paintMug(); if (st) { gotFaces({ [st.me]: v }); send({ t: 'face', v }); }
}
function paintMug() {
  for (const [dot, text] of [[$('mug'), $('mugtext')], $('hellomug').children]) { fill(dot, store.get('face', null), $('name').value.trim() || '+'); text.textContent = store.get('face', null) ? 'Change picture' : 'Add a picture'; ringOn(dot, store.get('ring', null)); }
}
function setMyRing(v) { store.set('ring', v); paintMug(); if (st) { send({ t: 'ring', v }); document.querySelectorAll('.dot[data-who]').forEach((e) => { if (e.dataset.who === st.me) ringOn(e, v); }); } }
// Pick a file, then drag and zoom until the part you want is in the circle.
function faceEditor() {
  const d = $('editor'), SIZE = 300, OUT = 192, c = h('canvas', { width: SIZE * 2, height: SIZE * 2, class: 'crop', tabIndex: 0, 'aria-label': 'Drag to move the picture' }), x = c.getContext('2d');
  let img = null, zoom = 1, px = 0, py = 0, held = null, movie = null, playing = 0;
  const scale = () => SIZE / Math.min(img.width, img.height) * zoom;
  const clamp = () => { const w = img.width * scale() / 2 - SIZE / 2, q = img.height * scale() / 2 - SIZE / 2; px = Math.max(-w, Math.min(w, px)); py = Math.max(-q, Math.min(q, py)); };
  const paint = (ctx, size) => { const k = size / SIZE * scale(); ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.drawImage(img, size / 2 + px * size / SIZE - img.width * k / 2, size / 2 + py * size / SIZE - img.height * k / 2, img.width * k, img.height * k); };
  const show = () => { if (!img) return; clamp(); paint(x, SIZE * 2); };
  const slider = h('input', { type: 'range', id: 'cropzoom', min: 1, max: 4, step: 0.01, value: 1, 'aria-label': 'Zoom', oninput: (e) => { const was = zoom; zoom = +e.target.value; px *= zoom / was; py *= zoom / was; show(); } });
  const tools = h('div', { class: 'croptools', hidden: true }, c, h('label', { class: 'zoom' }, 'Zoom', slider), h('p', {}, 'Drag the picture to move it.'));
  c.onpointerdown = (e) => { held = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => { if (!held) return; const k = SIZE / c.clientWidth; px += (e.clientX - held[0]) * k; py += (e.clientY - held[1]) * k; held = [e.clientX, e.clientY]; show(); };
  c.onpointerup = c.onpointercancel = () => { held = null; };
  c.onwheel = (e) => { e.preventDefault(); slider.value = Math.max(1, Math.min(4, zoom * (e.deltaY < 0 ? 1.08 : 0.926))); slider.dispatchEvent(new Event('input')); };
  c.onkeydown = (e) => { const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (m) { e.preventDefault(); px += m[0]; py += m[1]; show(); } };
  // A GIF plays while you crop it.
  const roll = (n) => { clearTimeout(playing); if (!movie || !d.open) return; img = movie.frames[n]; show(); playing = setTimeout(() => roll((n + 1) % movie.frames.length), movie.delays[n]); };
  d.addEventListener('close', () => clearTimeout(playing), { once: true });
  const save = h('button', { class: 'btn hot', id: 'cropsave', disabled: true, onclick: async () => {
    if (!img) { d.close(); return; }
    if (movie) {
      clearTimeout(playing); save.disabled = true; save.textContent = 'Saving…'; await new Promise((ok) => setTimeout(ok, 30));
      const v = squeeze(movie, (ctx, size, f) => { img = f; paint(ctx, size); });
      if (v) setMyFace(v); else toast('That GIF is too long. Try a shorter one.');
      d.close(); return;
    }
    const o = h('canvas', { width: OUT, height: OUT }); paint(o.getContext('2d'), OUT);
    let q = 0.88, v; do { v = o.toDataURL('image/jpeg', q); q -= 0.12; } while (v.length > 55000 && q > 0.2);
    setMyFace(v); d.close();
  } }, 'Save');
  d.replaceChildren(h('h2', {}, 'Your profile picture'), h('label', { class: 'btn quiet filebtn' }, 'Choose a picture', h('input', { type: 'file', id: 'facefile', accept: 'image/*', onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f);
    clearTimeout(playing); movie = null;
    if (f.type === 'image/gif') try { movie = await openGif(f); } catch { movie = null; }
    if (movie) { img = movie.frames[0]; zoom = 1; px = py = 0; slider.value = 1; tools.hidden = false; save.disabled = false; return roll(0); }
    try { const i = new Image(); i.src = url; await i.decode(); if (!i.width) throw Error(); img = i; zoom = 1; px = py = 0; slider.value = 1; tools.hidden = false; save.disabled = false; show(); } catch { toast('That file could not be read as a picture.'); }
  } })), h('p', { class: 'dim' }, 'Photos and GIFs both work.'), tools, rings(), h('div', { class: 'row end' }, store.get('face', null) && h('button', { class: 'btn quiet', onclick: () => { setMyFace(null); d.close(); } }, 'Remove picture'), h('button', { class: 'btn quiet', onclick: () => d.close() }, 'Close'), save));
  save.disabled = !img; d.showModal();
}
// The border color is saved as soon as it's picked.
function rings() {
  const now = store.get('ring', null), all = [null, 'rainbow', '#ffffff', '#ff4f38', '#ff9f1c', '#ffd60a', '#5fe08f', '#2ec4b6', '#4cc9ff', '#4361ee', '#b388ff', '#ff5dc8', '#0a0a0d'];
  const preview = face({ id: st?.me ?? '', name: $('name').value.trim() || '?', color: st ? me()?.color : 1 }, 'huge'); if (!st) fill(preview, store.get('face', null), $('name').value.trim() || '?'); ringOn(preview, now);
  const custom = h('input', { type: 'color', id: 'ringcolor', value: /^#/.test(now ?? '') ? now : '#ff4f38', 'aria-label': 'Any other border color', oninput: (e) => pick(e.target.value) });
  const pick = (v) => { setMyRing(v); ringOn(preview, v); box.querySelectorAll('.sw').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === (v ?? '')))); };
  const box = h('div', { class: 'swatches' }, ...all.map((v) => { const b = h('button', { type: 'button', class: 'sw' + (v ? v === 'rainbow' ? ' rainbow' : '' : ' none'), title: v === null ? 'No border' : v === 'rainbow' ? 'Rainbow' : v, 'aria-label': v === null ? 'No border' : `Border ${v}`, 'aria-pressed': String((now ?? '') === (v ?? '')), onclick: () => pick(v) }); if (v?.[0] === '#') b.style.background = v; b.dataset.v = v ?? ''; return b; }), h('label', { class: 'any', title: 'Any color' }, custom, 'Any color'));
  return h('div', { class: 'ringrow' }, preview, h('div', {}, h('h3', {}, 'Border color'), box));
}
let gifLib;
// Reads a GIF into full frames. Long ones are thinned out so they stay small enough to send to everyone.
async function openGif(f) {
  gifLib ??= await import('./gif.min.js');
  const { parseGIF, decompressFrames } = gifLib, gif = parseGIF(await f.arrayBuffer()), all = decompressFrames(gif, true);
  if (all.length < 2) throw Error('still');
  const { width: w, height: q } = gif.lsd, k = Math.min(1, 320 / Math.min(w, q)), c = h('canvas', { width: w, height: q }), x = c.getContext('2d', { willReadFrequently: true }), bit = h('canvas'), step = Math.max(1, all.length / 48), frames = [], delays = [];
  let want = 0, owed = 0, before = null;
  all.forEach((fr, i) => {
    const { left, top, width, height } = fr.dims;
    if (before) { if (before.kind === 2) x.clearRect(...before.box); else if (before.kind === 3) x.putImageData(before.was, 0, 0); }
    before = { kind: fr.disposalType, box: [left, top, width, height], was: fr.disposalType === 3 ? x.getImageData(0, 0, w, q) : null };
    bit.width = width; bit.height = height; bit.getContext('2d').putImageData(new ImageData(fr.patch, width, height), 0, 0); x.drawImage(bit, left, top);
    const ms = fr.delay > 15 ? fr.delay : 100;
    if (i >= want) { const o = h('canvas', { width: Math.round(w * k), height: Math.round(q * k) }); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); frames.push(o); delays.push(ms + owed); owed = 0; want += step; } else delays[delays.length - 1] += ms;
  });
  return { frames, delays };
}
function squeeze(movie, paint) {
  const { GIFEncoder, quantize, applyPalette } = gifLib;
  for (const [size, colors] of [[144, 128], [128, 96], [112, 64], [96, 48], [80, 32]]) {
    const c = h('canvas', { width: size, height: size }), x = c.getContext('2d', { willReadFrequently: true }), out = GIFEncoder();
    movie.frames.forEach((f, i) => { paint(x, size, f); const { data } = x.getImageData(0, 0, size, size), pal = quantize(data, colors); out.writeFrame(applyPalette(data, pal), size, size, { palette: pal, delay: movie.delays[i] }); });
    out.finish(); const b = out.bytes(); if (b.length > 600000) continue;
    let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return 'data:image/gif;base64,' + btoa(s);
  }
  return null;
}

// ---------- Rhyme game ----------
const sound = () => { ac ??= new AudioContext(); if (ac.state !== 'running') ac.resume(); return ac; };
const rap = rhymeGame({ h, $, toast, face, store, volume, music, sound, send: (m) => send(m), state: () => st, secs: () => secs() });
const fun = funStuff({ h, $, toast, store, send: (m) => send(m), state: () => st });
const bomb = spellingBomb({ h, $, face, volume, sound, keySound, beep, sayWord, send: (m) => send(m), state: () => st, secs: () => secs() });
const knockout = () => st.game === 'bee' && st.s.bMode !== 'points';
const NAMES = { quiz: 'Quiz', bee: 'Spelling Bee', rap: 'Rhyme Game' };

// ---------- Connection ----------
const token = (() => {
  let t; try { t = sessionStorage.getItem('blurt.token'); } catch { /* fine */ }
  t ||= [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem('blurt.token', t); } catch { /* fine */ }
  return t;
})();
let ws, room, wanted = null, retry = 0;
const send = (m) => { if (LOCAL) room?.handle('me', m); else if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const myName = () => $('name').value.trim() || 'Player';

async function connect() {
  if (P2P) ws = new (await import('./net.js')).PeerSocket();
  else ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { retry = 0; if (wanted) join(wanted); else send({ t: 'rooms' }); };
  ws.onmessage = (e) => receive(JSON.parse(e.data));
  ws.onclose = () => {
    if (st) toast('Connection lost. Reconnecting…');
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
function join(code) { wanted = code; send({ t: 'join', code, name: myName(), face: store.get('face', null), token, again: st?.code === code }); }
// The solo page keeps its photos in small bundles, loaded when first needed.
async function soloPhoto(src) {
  const [bundle, name] = src.split('/'), data = (await pack('photos-' + bundle))[name];
  if (!data) throw Error('missing picture');
  return URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
}
async function create(game) {
  if (!LOCAL) return ws?.readyState === 1 ? send({ t: 'create', game, name: myName(), face: store.get('face', null), token }) : toast('Still connecting. Try again in a moment.');
  const { Room } = await import('./shared/engine.js');
  room = new Room({ code: 'SOLO', game, local: true, photo: soloPhoto, send: (id, m) => { if (id !== 'me') return; const c = structuredClone(m); queueMicrotask(() => receive(c)); } });
  room.join('me', myName(), store.get('face', null));
}
// Two bright notes for your own correct answer, a softer ding when someone else gets it.
const rightSound = () => { beep([784, 1047, 1568], 0.085); }, otherSound = () => { beep([659, 988], 0.07, 0.6); };
// Pictures for the next few questions load ahead of time, so they are there the moment a question is.
// The page beside the chat keeps all its flags in one file.
const flagUrls = {}, flagsIn = window.BLURT_LOCAL ? pack('flags').then((all) => { for (const [k, v] of Object.entries(all)) flagUrls[k] = URL.createObjectURL(new Blob([v], { type: 'image/svg+xml' })); }).catch(() => {}) : null;
const ready = new Map(), flagUrl = (f) => flagUrls[f] ?? `assets/flags/${f}.svg`;
function soon(list) {
  for (const a of list) {
    if (ready.has(a)) { if (ready.get(a).done) send({ t: 'got', v: a }); continue; }
    const at = a.indexOf(':'), kind = a.slice(0, at), v = a.slice(at + 1), r = { done: false }; ready.set(a, r);
    const got = () => { r.done = true; send({ t: 'got', v: a }); };
    if (kind === 'map') pack('maps').then(got, got);
    else if (kind === 'voice') pack('voice-' + v).then(got, got);
    else if (kind === 'clip') { r.audio = new Audio(); r.audio.preload = 'auto'; r.audio.src = v; r.done = true; } else {
      const i = r.img = new Image(); i.fetchPriority = 'high'; i.src = kind === 'flag' ? flagUrl(v) : v;
      i.decode().then(got, () => { if (i.complete && i.naturalWidth) got(); else { ready.delete(a); send({ t: 'got', v: a }); } });
    }
  }
  while (ready.size > 32) ready.delete(ready.keys().next().value);
}
function receive(m) {
  if (m.t === 'state') {
    if (LOCAL && !room) return;
    const first = !st;
    if (st && m.game === 'quiz' && st.round === m.round && st.phase === 'ask') {
      const had = new Set(st.players.filter((p) => p.ok).map((p) => p.id));
      if (m.players.some((p) => p.ok && p.id !== m.me && !had.has(p.id))) otherSound();
    }
    st = m; deadline = performance.now() + m.left;
    if (first) enterRoom();
    render();
  } else if (m.t === 'mark') mark(m);
  else if (m.t === 'faces') gotFaces(m.v);
  else if (m.t === 'soon') soon(m.v);
  else if (m.t === 'react') fun.react(m);
  else if (m.t === 'hurry') rap.hurry();
  else if (m.t === 'voice') rap.voice(m);
  else if (m.t === 'typing') bomb.typing(m.v);
  else if (m.t === 'missed') bomb.missed(m.id, m.lost);
  else if (m.t === 'play') sayWord(st.q.media);
  else if (m.t === 'chat') chatLine(m);
  else if (m.t === 'rooms') listRooms(m.v);
  else if (m.t === 'kicked') { goHome(); toast('The host removed you from the room.'); }
  else if (m.t === 'error') { if (m.home) goHome(); toast(m.v); }
}

// ---------- Front page ----------
$('name').value = store.get('name', '');
$('name').addEventListener('input', () => { store.set('name', $('name').value); paintMug(); });
paintMug(); $('mugbtn').onclick = $('hellomug').onclick = faceEditor;
// Someone new picks a name and a picture first. It's remembered, so this only shows once.
let after = null;
function hello(then, go = 'Continue') {
  if (store.get('name', '').trim()) return then?.();
  after = then; $('hellogo').textContent = go; $('helloname').value = $('name').value;
  if (!$('hello').open) $('hello').showModal();
  $('helloname').focus();
}
$('helloname').addEventListener('input', () => { $('name').value = $('helloname').value; paintMug(); });
$('helloform').onsubmit = (e) => {
  e.preventDefault();
  const v = $('helloname').value.trim();
  if (!v) { $('helloname').value = ''; $('helloname').placeholder = 'Type a name first'; return $('helloname').focus(); }
  $('name').value = v; store.set('name', v); paintMug();
  const then = after; after = null; $('hello').close(); then?.();
};
document.querySelectorAll('[data-new]').forEach((b) => {
  if (LOCAL) b.textContent = { quiz: 'Play the Quiz', bee: 'Play the Spelling Bee', rap: 'Try the Rhyme Game' }[b.dataset.new];
  b.onclick = () => hello(() => create(b.dataset.new));
});
$('joinform').onsubmit = (e) => {
  e.preventDefault();
  const c = codeOf($('code').value);
  if (!c) return toast(`Room codes are ${P2P ? 'six' : 'four'} letters.`);
  if (ws?.readyState !== 1) return toast('Still connecting. Try again in a moment.');
  hello(() => join(c), 'Join room');
};
function listRooms(v) {
  $('rooms').replaceChildren(...(v.length ? v.map((r) => h('div', { class: 'rm' },
    h('span', {}, h('b', {}, NAMES[r.game]), ` with ${r.host}, ${r.n} of ${r.max} players${r.playing ? ', playing now' : ''}`),
    h('button', { class: 'btn', onclick: () => hello(() => join(r.code), 'Join room') }, 'Join'))) : [h('p', {}, 'None open right now. Create a room and turn on “Public room” to list it here.')]));
}
function enterRoom() {
  if (store.get('ring', null)) send({ t: 'ring', v: store.get('ring', null) });
  $('home').hidden = true; $('room').hidden = false; $('log').replaceChildren(); stageKey = '';
  if (!LOCAL) { wanted = st.code; history.replaceState(null, '', '#' + st.code); }
  scrollTo(0, 0);
}
function goHome() {
  st = null; wanted = null; faces.clear(); ready.clear(); fun.close(); playNo++; player.pause(); stopSong(); rap.stop(true); window.speechSynthesis?.cancel();
  if (LOCAL) { const r = room; room = null; r?.close(); } else { history.replaceState(null, '', location.pathname); send({ t: 'rooms' }); }
  $('home').hidden = false; $('room').hidden = true; $('headroom').replaceChildren(); document.body.className = ''; if ($('editor').open) $('editor').close();
}
$('logo').onclick = () => {
  if (!st || (P2P && ws.guests && !confirm('This room runs in your browser. If you leave, it closes for everyone. Leave anyway?'))) return;
  send({ t: 'leave' }); goHome();
};
if (P2P) {
  addEventListener('beforeunload', (e) => { if (ws?.guests) e.preventDefault(); });
  addEventListener('pagehide', () => ws?.shut?.());
}

// ---------- Room ----------
const isHost = () => st.host === st.me;
const me = () => st.players.find((p) => p.id === st.me);

function render() {
  document.body.className = st.game;
  $('room').classList.toggle('nochat', st.local || !st.s.chat);
  renderHead(); renderPlayers();
  // The bomb stays on screen from turn to turn, so its arrow can swing around.
  const key = bomb.on() ? 'bomb' : [st.phase === 'wait' ? 'ask' : st.phase, st.game, ['ask', 'wait', 'reveal'].includes(st.phase) || rap.has(st.phase) ? st.round : '', st.rap?.now ?? '', st.rap?.plays ?? '', st.phase === 'lobby' ? isHost() : ''].join();
  if (!st.q?.media?.clip) stopSong();
  if (key !== stageKey) {
    stageKey = key;
    if (['lobby', 'countdown', 'over'].includes(st.phase)) rap.stop(st.game !== 'rap' || st.phase === 'over');
    $('stage').replaceChildren(...{ lobby: drawLobby, countdown: drawCountdown, ask: drawAsk, wait: drawAsk, reveal: drawReveal, over: drawOver, bomb: bomb.draw, boom: bomb.draw, ...rap.draw }[st.phase]());
    if (st.phase === 'lobby') updateLobby();
    if (st.phase === 'ask' || st.phase === 'wait') { updateAsk(); if (!me()?.out) $('answer')?.focus({ preventScroll: true }); }
    scrollStage();
  } else if (st.phase === 'lobby') updateLobby();
  else if (st.phase === 'ask' || st.phase === 'wait') updateAsk();
  if (rap.has(st.phase)) rap.update();
  if (bomb.on()) bomb.update();
}
// On a phone the stage can be scrolled away when the next screen arrives.
function scrollStage() { if (rap.has(st.phase) && $('stage').getBoundingClientRect().top < 0) $('stage').scrollIntoView(); }
const invite = () => location.origin + location.pathname + '#' + st.code;
async function copyLink() { try { await navigator.clipboard.writeText(invite()); toast('Invite link copied'); } catch { toast(invite()); } }
// Going back ends the game, so the button turns red and says so. On a touch screen the first tap shows the warning.
function backButton(over) {
  const go = () => send({ t: 'stop' }); if (over) return h('button', { class: 'btn quiet', onclick: go }, 'Back to lobby');
  let armed = 0, touch = false;
  const b = h('button', { class: 'btn quiet back', 'aria-describedby': 'backwarn', onpointerdown: (e) => { touch = e.pointerType === 'touch'; }, onclick: () => {
    if (touch && Date.now() > armed) { armed = Date.now() + 4000; b.classList.add('armed'); setTimeout(() => b.classList.remove('armed'), 4000); return; }
    go();
  } }, 'Back to lobby', h('span', { class: 'warn', id: 'backwarn', role: 'tooltip' }, 'This will end the current game for everyone!'));
  return b;
}
let headKey = '';
function renderHead() {
  const over = st.phase === 'over', key = [st.code, st.phase === 'lobby', over, isHost(), st.game].join();
  if (key === headKey && $('headroom').childElementCount) return;
  headKey = key;
  $('headroom').replaceChildren(...[
    !st.local && h('span', {}, 'Room ', h('b', {}, st.code)),
    !st.local && st.phase !== 'lobby' && h('button', { class: 'btn quiet', onclick: copyLink }, 'Copy invite link'),
    isHost() && st.phase !== 'lobby' && backButton(over),
    isHost() && st.phase !== 'lobby' && h('select', { class: 'swap', 'aria-label': 'Change game', onchange: (e) => { if (e.target.value) send({ t: 'game', v: e.target.value }); } },
      h('option', { value: '' }, 'Change game'), ...Object.entries(NAMES).filter(([k]) => k !== st.game).map(([k, n]) => h('option', { value: k }, n))),
    st.phase === 'lobby' && h('button', { class: 'btn quiet', onclick: () => $('logo').click() }, 'Leave')].filter(Boolean));
}
// The same picture element is used again on every redraw, so GIFs keep playing.
const dots = new Map();
function kept(p) {
  const old = dots.get(p.id), key = p.name + p.color;
  if (old?.key === key) { ringOn(old.e, ringOf(p)); return old.e; }
  const e = face(p); dots.set(p.id, { key, e }); return e;
}
function renderPlayers() {
  const knock = knockout();
  const live = st.phase !== 'lobby';
  $('peoplehead').textContent = `Players (${st.players.length})`;
  $('players').replaceChildren(...st.players.map((p) => {
    const asking = st.phase === 'ask' || st.phase === 'wait';
    let note = p.id === st.host && !st.local ? 'Host' : p.bot ? 'Computer' : '', cls = '';
    if (!p.online) note = 'Disconnected';
    else if (live && p.out) note = 'Out';
    else if (asking) {
      if (p.ok) { note = `Got it in ${(p.ms / 1000).toFixed(1)}s`; cls = 'good'; }
      else if (p.done) { note = st.game === 'bee' && p.id !== st.me ? 'Locked in' : 'Out of guesses'; }
      else if (p.guess) { note = p.guess; cls = 'bad'; } else note = '';
    } else if (st.phase === 'reveal') {
      if (p.ok) { note = (p.said && st.game === 'quiz' ? `“${p.said}” in ` : '') + `${(p.ms / 1000).toFixed(1)}s, +${p.gain}`; cls = 'good'; }
      else { note = (p.guess ?? 'No answer') + (p.gain < 0 ? `, ${p.gain}` : ''); cls = 'bad'; }
    }
    if (bomb.on() && p.online && !p.out) [note, cls] = st.bomb.turn === p.id ? [st.phase === 'boom' ? 'Boom!' : 'Has the bomb', 'bad'] : ['', ''];
    if (rap.has(st.phase) && p.online) [note, cls] = rap.note(p);
    return h('li', { class: `pl${p.id === st.me ? ' me' : ''}${p.online ? '' : ' off'}${live && p.out ? ' out' : ''}${live && p.ok && st.game !== 'rap' ? ' ok' : ''}`, 'data-id': p.id },
      p.id === st.me ? h('button', { type: 'button', class: 'mine', title: 'Change your picture or border', 'aria-label': 'Change your picture or border', onclick: faceEditor }, kept(p)) : kept(p),
      h('div', { style: 'display:grid' }, h('span', { class: 'nm' }, h('b', { title: p.name }, p.name), p.id === st.me && fun.button, fun.badge(p.id)), note && h('small', { class: cls }, note)),
      live && h('span', { class: 'pts' + (!knock && p.gain > 0 ? ' up' : '') }, knock ? `${p.lives} ${p.lives === 1 ? 'life' : 'lives'}` : String(p.score)),
      isHost() && p.id !== st.me && !p.bot && h('span', { class: 'tools' },
        h('button', { onclick: () => send({ t: 'host', id: p.id }) }, 'Make host'), h('button', { onclick: () => send({ t: 'kick', id: p.id }) }, 'Remove')));
  }));
}

// ---------- Lobby ----------
function drawLobby() {
  picture = null;
  const host = isHost(), g = st.game;
  const list = SETTINGS.filter((s) => (s.game === g || s.game === 'both') && s.not !== g && s.key !== 'pub' && !(st.local && s.online));
  const rest = list.filter((s) => !s.basic), groups = [...new Set(rest.map((s) => s.group))];
  if (g === 'rap') rap.preload(st.s.rBeat);
  return [h('div', { class: 'lobby' },
    h('div', { class: 'tabs' }, ...Object.entries(NAMES).map(([k, n]) => h('button', { disabled: !host, 'aria-pressed': String(g === k), onclick: () => send({ t: 'game', v: k }) }, n))),
    !st.local && inviteBox(host),
    g === 'rap' && h('div', { class: 'sets' }, rap.micCheck()),
    // Guests can't change settings, but they can listen to the beats and look at the schemes.
    h('div', { class: 'sets' }, ...list.filter((s) => ['beats', 'scheme'].includes(s.look)).map(control)),
    h('fieldset', { disabled: !host, class: 'sets' }, ...list.filter((s) => s.basic && !['beats', 'scheme'].includes(s.look)).map(control)),
    h('details', { class: 'more', open: store.get('more', false), ontoggle: (e) => store.set('more', e.target.open) }, h('summary', {}, 'More options'),
      h('fieldset', { disabled: !host }, ...groups.map((gr) => h('div', {}, h('h3', {}, gr), h('div', { class: 'sets' }, ...rest.filter((s) => s.group === gr).map(control)))))),
    h('div', { class: 'go' }, h('span', { id: 'avail' }), host ? h('button', { class: 'btn hot big', id: 'start', onclick: () => { rap.quiet(); send({ t: 'start' }); } }, 'Start game') : h('b', {}, 'Waiting for the host to start')))];
}
// How friends get in. Rooms are private unless the host lists them.
function inviteBox(host) {
  const link = h('input', { readOnly: true, value: invite(), 'aria-label': 'Invite link', onfocus: (e) => e.target.select() });
  return h('div', { class: 'invite' }, h('h3', {}, 'Invite friends'),
    h('div', { class: 'row' }, link, h('button', { class: 'btn', type: 'button', onclick: copyLink }, 'Copy link'),
      navigator.share && h('button', { class: 'btn quiet', type: 'button', onclick: () => navigator.share({ title: 'sonos', text: 'Play sonos with me', url: invite() }).catch(() => {}) }, 'Share')),
    h('p', {}, 'They open the link, or type the code ', h('b', {}, st.code), ' on the front page.'),
    h('fieldset', { disabled: !host }, control(SETTINGS.find((s) => s.key === 'pub'))));
}
// The page beside the chat has no songs, and its word questions are different, so its notes are too.
const tipFor = (s, k) => !st.local ? s.tips?.[k] : s.key === 'qCats' ? LOCAL_TIPS[k] ?? s.tips[k] : s.key === 'qKind' && k === 'audio' ? s.tips.audio + ' Songs only play on the full website.' : null;
// A category's note sits right above it, and slides sideways if it would stick out of the row.
function fitTip(e) {
  const l = e.currentTarget, tip = l.querySelector('.tip'); if (!tip) return;
  const row = l.parentElement.getBoundingClientRect(), at = l.getBoundingClientRect(), left = at.left + (at.width - tip.offsetWidth) / 2;
  tip.style.left = Math.max(row.left, Math.min(row.right - tip.offsetWidth, left)) - at.left - l.clientLeft + 'px';
}
// On a phone, holding a category shows its note without turning it on or off.
let held = null, holding = 0;
const letGo = () => { clearTimeout(holding); held?.classList.remove('noted'); held = null; };
function hold(e) {
  if (e.pointerType === 'mouse') return;
  const l = e.currentTarget, x = e.clientX, y = e.clientY, off = new AbortController(), on = { signal: off.signal };
  letGo(); let shown = false;
  holding = setTimeout(() => { shown = true; held = l; fitTip({ currentTarget: l }); l.classList.add('noted'); navigator.vibrate?.(12); }, 420);
  const stop = () => { off.abort(); if (!shown) return clearTimeout(holding); holding = setTimeout(letGo, 3500); };
  addEventListener('pointermove', (m) => { if (Math.hypot(m.clientX - x, m.clientY - y) > 12 && !shown) clearTimeout(holding); }, on);
  addEventListener('pointerup', () => { if (shown) { const no = (c) => c.preventDefault(); l.addEventListener('click', no, { capture: true, once: true }); setTimeout(() => l.removeEventListener('click', no, true), 350); } stop(); }, on);
  addEventListener('pointercancel', stop, on);
}
// One setting per row: what it is on the left, the choice on the right. Big choices get the full width.
function control(s) {
  const id = 'set-' + s.key, put = (v) => send({ t: 'set', v: { [s.key]: v } });
  const label = (...more) => h('span', { class: 'lab' }, s.label, s.help && h('small', {}, s.help), ...more), row = (ctl, wide) => h('div', { class: 'set' + (wide ? ' wide' : ''), id: 'box-' + s.key }, ...ctl);
  if (s.type === 'toggle') return h('label', { class: 'set', id: 'box-' + s.key }, label(), h('span', { class: 'ctl' }, h('input', { type: 'checkbox', class: 'switch', id, onchange: (e) => put(e.target.checked) })));
  if (s.type === 'range') return h('label', { class: 'set', id: 'box-' + s.key }, label(), h('span', { class: 'ctl' },
    h('input', { type: 'range', id, min: s.min, max: s.max, step: s.step, oninput: (e) => { $('out-' + s.key).textContent = e.target.value + (s.unit ?? ''); }, onchange: (e) => put(+e.target.value) }), h('output', { id: 'out-' + s.key })));
  if (s.look === 'beats') return row([label(h('small', {}, 'Press play to hear one. Slowest first.')), rap.beatList(s, put, isHost())], true);
  const pick = (k, n, tip) => h('label', {}, h('input', { type: 'radio', name: s.key, value: k, onchange: () => put(k), ...(tip && { 'aria-describedby': `tip-${s.key}-${k}` }) }), n, tip && h('span', { class: 'tip', role: 'tooltip', id: `tip-${s.key}-${k}` }, tip));
  if (s.look === 'scheme') return row([label(h('small', {}, isHost() ? 'Lines with the same color rhyme.' : 'Lines with the same color rhyme. Press any of them to see an example.')), rap.schemeList(put, isHost())], true);
  if (s.look === 'modes') return row([label(), h('div', { class: 'modes' }, ...Object.entries(s.options).map(([k, n]) => pick(k, h('span', {}, h('b', {}, n), h('small', {}, s.helps[k])))))], true);
  if (s.type === 'select') {
    const mine = s.key === 'qCustom' || s.key === 'bCustom', all = Object.entries(s.options).sort((a, b) => (a[0] === '0' && s.key !== 'bReplays') - (b[0] === '0' && s.key !== 'bReplays'));
    return row([label(), h('div', { class: 'ctl' }, h('div', { class: 'seg' }, ...all.map(([k, n]) => pick(k, n, tipFor(s, k)))), mine && isHost() && h('button', { class: 'btn quiet', type: 'button', id: 'edit-' + s.key, onclick: openEditor }))], all.reduce((t, [, n]) => t + n.length + 4, 0) > 40);
  }
  const all = Object.keys(s.options);
  return row([label(all.length > 5 && isHost() && h('button', { type: 'button', class: 'link', onclick: () => put(all) }, 'Select all'), s.tips && h('small', { class: 'tiphint' }, h('span', { class: 'mouse' }, 'Hover over a category to see what it is.'), h('span', { class: 'touch' }, 'Long press a category to see what it is.'))),
    h('div', { class: 'chips' }, ...all.map((k) => h('label', { onpointerenter: fitTip, onfocusin: fitTip, onpointerdown: hold, oncontextmenu: (e) => { if (e.pointerType !== 'mouse') e.preventDefault(); } }, h('input', { type: 'checkbox', value: k, name: s.key, ...(tipFor(s, k) && { 'aria-describedby': `tip-${s.key}-${k}` }), onchange: (e) => {
      const on = [...document.querySelectorAll(`[name=${s.key}]:checked`)].map((x) => x.value);
      if (!on.length) { e.target.checked = true; return toast('Keep at least one selected.'); }
      put(on);
    } }), s.options[k], tipFor(s, k) && h('span', { class: 'tip', role: 'tooltip', id: `tip-${s.key}-${k}` }, tipFor(s, k))))),
    st.local && s.key === 'qCats' && h('small', {}, 'This page can’t load screenshots, cartoon stills or songs, so those categories have fewer pictures here and some clue cards. The full website has them all.')], true);
}
function updateLobby() {
  for (const s of SETTINGS) {
    const box = $('box-' + s.key); if (!box) continue;
    const v = st.s[s.key];
    box.hidden = !!s.when && !s.when(st.s);
    if (s.type === 'multi') box.querySelectorAll('input').forEach((i) => { i.checked = v.includes(i.value); if (s.key === 'qCats' && st.cats) i.closest('label').classList.toggle('nothing', !st.cats.includes(i.value)); });
    else if (s.type === 'toggle') $('set-' + s.key).checked = v;
    else if (s.look === 'beats') box.querySelectorAll('.beat').forEach((b) => { const on = b.dataset.id === v; b.classList.toggle('chosen', on); b.querySelector('.pickbeat').setAttribute('aria-pressed', String(on)); });
    else if (s.look === 'scheme') rap.paintSchemes();
    else if (s.type === 'select') box.querySelectorAll('[type=radio]').forEach((i) => { i.checked = i.value === v; });
    else if (!$('set-' + s.key).matches(':active')) { $('set-' + s.key).value = v; $('out-' + s.key).textContent = v + (s.unit ?? ''); }
  }
  document.querySelectorAll('.more fieldset>div').forEach((d) => { d.hidden = ![...d.querySelectorAll('.set')].some((x) => !x.hidden); });
  if (st.game === 'rap') { $('avail').textContent = st.local ? 'On your own you can record and listen back. Voting needs friends, in the full website.' : st.players.length < 3 ? 'Best with three or more players' : 'Everyone raps on the same beat'; return; }
  const n = st.custom[st.game], word = st.game === 'quiz' ? 'question' : 'word';
  const edit = $(st.game === 'quiz' ? 'edit-qCustom' : 'edit-bCustom');
  if (edit) edit.textContent = n ? `Edit your ${n} ${word}${n === 1 ? '' : 's'}` : `Add your own ${word}s`;
  if (st.game === 'quiz' && !st.available && st.s.qCustom !== 'only') {
    if (st.local && st.s.qKind === 'audio') { $('avail').textContent = 'This page can’t play songs. Audio only works on the full website.'; return; }
    const names = (st.cats ?? []).map((c) => SETTINGS.find((x) => x.key === 'qCats').options[c]).filter(Boolean);
    $('avail').textContent = names.length ? `Nothing like that in these categories. Turn on ${names.length > 1 ? names.slice(0, -1).join(', ') + ' or ' : ''}${names.at(-1)}.` : 'No questions match. Try another question type or difficulty.'; return;
  }
  $('avail').textContent = st.game === 'bee' && st.s.bMode === 'bomb' && st.players.length < 2 ? 'Best with two or more players' : `${st.available} ${word}${st.available === 1 ? '' : 's'} to play with`;
}

// ---------- Your own questions and words ----------
function openEditor() {
  const d = $('editor'), quiz = st.game === 'quiz';
  const area = h('textarea', { value: store.get(quiz ? 'myQuiz' : 'myWords', ''), spellcheck: false, 'aria-label': quiz ? 'Your questions' : 'Your words', placeholder: quiz ? 'What is my dog called? | Rex; Rexy\nWhere did we meet? | Boston' : 'archipelago | a group of islands\nquiche | a savoury egg tart' });
  let pics = quiz ? store.get('myPics', []) : [];
  const box = h('div', { class: 'pics' });
  const draw = () => box.replaceChildren(...pics.map((p, i) => h('div', {}, h('img', { src: p.img, alt: '' }),
    h('input', { value: p.q, maxLength: 200, placeholder: 'Question (optional)', 'aria-label': 'Question', oninput: (e) => { p.q = e.target.value; } }), h('input', { value: p.a, maxLength: 200, placeholder: 'Answer; other answer', 'aria-label': 'Answer', oninput: (e) => { p.a = e.target.value; } }),
    h('button', { class: 'btn quiet', onclick: () => { pics.splice(i, 1); draw(); } }, 'Remove'))));
  draw();
  d.replaceChildren(h('h2', {}, quiz ? 'Your own questions' : 'Your own words'),
    h('p', {}, quiz ? 'One per line: the question, a | and the answer. Separate other accepted answers with a semicolon.' : 'One per line: the word, then a | and a definition if you want one. These are read by the voice built into each player’s browser.'), area,
    ...(quiz ? [h('label', { class: 'row' }, h('b', {}, 'Picture questions'), h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async (e) => {
      for (const f of [...e.target.files]) {
        if (pics.length >= 50) { toast('You can add up to 50 pictures.'); break; }
        try { pics.push({ q: '', a: '', img: await shrink(f) }); } catch { toast(`${f.name} could not be read as a picture.`); }
      }
      e.target.value = ''; draw();
    } })), box] : []),
    h('div', { class: 'row end' }, h('button', { class: 'btn quiet', onclick: () => d.close() }, 'Cancel'), h('button', { class: 'btn hot', onclick: () => {
      const lines = area.value.split('\n').map((l) => l.trim()).filter(Boolean), cut = (l) => { const i = l.indexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; };
      const alts = (a) => a.split(';').map((x) => x.trim()).filter(Boolean);
      let list;
      if (quiz) {
        const bad = lines.findIndex((l) => !cut(l)[0] || !alts(cut(l)[1]).length);
        if (bad >= 0) return toast(`Line ${bad + 1} needs a question, a | and an answer.`);
        if (pics.some((p) => !alts(p.a).length)) return toast('Every picture needs an answer.');
        list = [...lines.map((l) => ({ q: cut(l)[0], a: alts(cut(l)[1]) })), ...pics.map((p) => ({ q: p.q, a: alts(p.a), img: p.img }))];
        store.set('myQuiz', area.value); store.set('myPics', pics);
      } else { list = lines.map((l) => ({ w: cut(l)[0], d: cut(l)[1] })); store.set('myWords', area.value); }
      const key = quiz ? 'qCustom' : 'bCustom';
      send({ t: 'custom', game: st.game, v: list });
      if (list.length && st.s[key] === 'off') send({ t: 'set', v: { [key]: 'mix' } });
      d.close();
    } }, 'Save')));
  d.showModal();
}
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    let size = 720, q = 0.8, out;
    do {
      const k = Math.min(1, size / Math.max(img.width, img.height)), c = h('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL('image/jpeg', q); size *= 0.8; q = Math.max(0.5, q - 0.05);
    } while (out.length > 150000);
    return out;
  } finally { URL.revokeObjectURL(url); }
}

// ---------- Playing ----------
const secs = () => Math.max(0, (deadline - performance.now()) / 1000);
function drawCountdown() {
  if (st.game === 'bee') { /* recordings are fetched one word ahead */ }
  else { if (st.s.qCats.includes('outlines')) pack('maps').catch(() => {}); }
  beep([440]);
  return [h('div', { class: 'play' }, h('div', { class: 'show' }, h('h2', {}, 'Get ready'), h('div', { class: 'big3 secs' }, '3')))];
}
const SPEAKER = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 36h20l26-22v72L32 64H12z" fill="var(--ink)"/><path d="M69 34q14 16 0 32M81 22q26 28 0 56" fill="none" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/></svg>';
function where() {
  const s = st.s, end = st.game === 'quiz' ? (s.qEnd === 'rounds' ? ` of ${s.qRounds}` : `, first to ${s.qTarget}`) : s.bMode === 'points' ? ` of ${s.bRounds}` : ', knockout';
  return `${st.game === 'quiz' ? 'Question' : 'Word'} ${st.round}${end}`;
}
const what = () => { const q = st.q; return q.cat === 'custom' ? 'Your own' : st.game === 'bee' ? DIFF[q.cat] : `${CATEGORIES[q.cat]}, ${DIFF[q.diff].toLowerCase()}`; };

function media(q) {
  const m = q.media;
  if (m.img) { if (m.img !== true) picture = m.img; return picture && h('img', { class: 'pic', src: picture, alt: 'Picture for this question' }); }
  const slow = (e) => { e.replaceWith(h('p', {}, 'The picture did not load.')); };
  if (m.quote) return h('blockquote', {}, `“${m.quote}”`);
  if (m.clip) {
    playSong(m.clip);
    const back = () => $('answer')?.focus();
    setTimeout(paintSong);
    return h('div', { class: 'songbox' }, h('button', { class: 'song', type: 'button', 'aria-label': 'Pause or play the music', onclick: () => { toggleSong(m.clip); back(); } }, ...Array.from({ length: 9 }, (_, i) => h('i', { style: `animation-delay:${-i * 0.17}s` }))),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'songplay', onclick: () => { toggleSong(m.clip); back(); } }, 'Pause music'), h('button', { class: 'btn quiet', type: 'button', onclick: () => { playSong(m.clip, true); back(); } }, 'From the start')));
  }
  if (m.pic) {
    // The very element that was loaded ahead of time is put on the page, so there is nothing left to wait for.
    const old = ready.get('pic:' + m.pic)?.img, i = old ?? new Image(), frame = h('div', { class: 'picbox' });
    i.className = 'pic'; i.alt = 'Picture for this question'; i.decoding = 'sync'; i.fetchPriority = 'high';
    const [t, r, b, l] = Array.isArray(m.crop) ? m.crop : [0, 0, 0, 0], kw = 1 - (l + r) / 100, kh = 1 - (t + b) / 100;
    // Only the picture itself shows: borders around it are cut off, and the frame takes its exact shape.
    const fit = () => {
      const w = i.naturalWidth * kw, ratio = w / (i.naturalHeight * kh); if (!w) return;
      frame.style.width = `min(100%, ${Math.round(Math.max(w * 1.8, 420))}px, calc(var(--pich) * ${ratio.toFixed(4)}))`; frame.style.aspectRatio = ratio.toFixed(4);
      // Letters stay unreadable at any size: the taller the covered strip, the stronger the blur.
      const tall = Math.min(innerHeight * 0.68, Math.min(frame.parentElement?.clientWidth || innerWidth, w * 1.8) / ratio) / kh;
      inner.querySelectorAll('span').forEach((e) => e.style.setProperty('--fog', Math.round(Math.max(14, tall * parseFloat(e.style.height) / 100 * 0.45)) + 'px'));
    };
    const inner = h('div', { class: 'picin', style: `left:${-l / kw}%;top:${-t / kh}%;width:${100 / kw}%;height:${100 / kh}%` }, i);
    i.onload = fit; i.onerror = () => { if (i.dataset.again) return slow(frame); i.dataset.again = 1; setTimeout(() => { i.src = m.pic + (m.pic.includes('?') ? '&' : '?') + 'again'; }, 600); };
    if (!old) i.src = m.pic; else if (i.complete && !i.naturalWidth) { i.src = ''; i.src = m.pic; }
    // Some pictures have their own name in them. It stays covered until the answer is out.
    if (m.hide && st.phase !== 'reveal') inner.append(...m.hide.map(([x, y, w, e, paint]) => h('span', { class: paint ? 'solid' : '', style: `left:${x}%;top:${y}%;width:${w}%;height:${e}%` + (paint ? `;background:${paint}` : '') })));
    frame.append(inner); if (i.complete) queueMicrotask(fit); return frame;
  }
  if (m.flag) {
    // Drawings, not photos, so every flag is equally sharp at any size.
    const i = h('img', { class: 'pic flag', alt: 'A flag', width: 640, height: 480, decoding: 'sync' }), go = () => { i.onerror = () => slow(i); i.src = flagUrl(m.flag); };
    if (flagsIn && !flagUrls[m.flag]) flagsIn.then(go); else go();
    return i;
  }
  if (m.map) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 400 300'); s.setAttribute('class', 'map'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Outline of a country'); s.append(p);
    pack('maps').then((f) => p.setAttribute('d', f[m.map])).catch(() => slow(s));
    return s;
  }
  return null;
}
function drawAsk() {
  const q = st.q, bee = st.game === 'bee', mine = me();
  const pic = bee ? null : media(q);
  let show;
  if (bee) {
    const b = h('button', { class: 'say', id: 'replay', 'aria-label': 'Hear the word again', onclick: () => { send({ t: 'replay' }); $('answer')?.focus(); } }); b.innerHTML = SPEAKER;
    show = h('div', { class: 'show' }, b, h('p', { id: 'replays' }), q.def && h('h2', {}, q.def), q.n && h('p', { class: 'hint' }, `${q.n} letters`));
    if (st.left > 1500) sayWord(q.media);
  } else show = h('div', { class: 'show' + (pic || q.clues ? '' : ' text') }, h('h2', {}, q.text), q.about && h('p', { class: 'about' }, h('b', {}, 'Hint: '), q.about), pic, q.clues && h('ol', { class: 'clues', id: 'clues' }), h('p', { class: 'hint', id: 'hint' }));
  return [h('div', { class: 'bar' }, h('i', { id: 'bar' })), h('div', { class: 'play' },
    h('div', { class: 'meta' }, h('span', {}, where()), h('span', { class: 'secs' }), h('span', {}, what())), show,
    mine?.out ? h('p', { class: 'yours' }, 'You’re out. Watch how the rest do.') : h('form', { class: 'answer', id: 'form', onsubmit: (e) => {
      e.preventDefault(); const i = $('answer'), v = i.value.trim(); if (!v) return;
      if (i.readOnly) return;
      send({ t: 'guess', v }); if (!bee) i.value = ''; else i.select();
    } }, h('input', { id: 'answer', maxLength: 80, oninput: (e) => keySound(e.target.value.length, e.inputType?.startsWith('delete')), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, enterKeyHint: 'send', placeholder: bee ? 'Type the word, then Enter' : 'Type your answer, then Enter', 'aria-label': 'Your answer' }), h('div', { class: 'fb', id: 'fb', role: 'status' })))];
}
function updateAsk() {
  const q = st.q, p = me(), i = $('answer');
  if ($('clues') && $('clues').childElementCount !== q.clues.length) $('clues').append(...q.clues.slice($('clues').childElementCount).map((c) => h('li', {}, c)));
  if ($('hint')) $('hint').textContent = q.hint ? [...q.hint].join('\u200a') : '';
  if ($('replay')) { const n = q.replays; $('replay').disabled = n !== null && n <= 0; $('replays').textContent = n === null ? 'Press to hear it again' : n > 0 ? `${n} replay${n === 1 ? '' : 's'} left` : 'No replays left'; }
  if (i && p?.done && !i.readOnly) i.readOnly = true;
}
function mark(m) {
  const f = $('form'), i = $('answer'), b = $('fb'); if (!f) return;
  f.classList.remove('no'); void f.offsetWidth;
  if (m.r === 'yes') {
    f.classList.add('yes'); b.className = 'fb good'; b.textContent = 'Correct!'; i.readOnly = true; if (st.game === 'quiz') rightSound(); else beep([523, 784]);
    if (st.game === 'quiz') i.value = '';
  } else {
    f.classList.add('no'); b.className = 'fb bad';
    const more = m.left === null ? '' : m.left ? ` ${m.left} left.` : st.game === 'quiz' ? ' No guesses left.' : ' No tries left.';
    b.textContent = (m.r === 'close' ? 'So close!' : m.r === 'more' ? 'Right track! Type the full name.' : 'Not quite.') + more; beep([196]);
  }
}
// Marks the letters of a wrong spelling that don't line up with the right one.
function compare(typed, right) {
  const a = [...typed], b = [...right.toLowerCase()], L = a.map((c) => c.toLowerCase());
  const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = L[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = [];
  for (let i = 0, j = 0; i < a.length; i++) {
    while (j < b.length && L[i] !== b[j] && t[i][j + 1] >= t[i + 1][j]) j++;
    if (j < b.length && L[i] === b[j]) { out.push(a[i]); j++; } else out.push(h('span', { class: 'x' }, a[i]));
  }
  return out;
}
function drawReveal() {
  const q = st.q, p = me(), bee = st.game === 'bee', got = st.players.filter((x) => x.ok).length;
  const pic = bee ? null : media(q);
  return [h('div', { class: 'bar' }, h('i', { id: 'bar' })), h('div', { class: 'play' },
    h('div', { class: 'meta' }, h('span', {}, where()), h('span', {}, what())),
    h('div', { class: 'show' }, pic ?? (q.clues ? h('ol', { class: 'clues' }, ...q.clues.map((c) => h('li', {}, c))) : h('h2', {}, bee ? q.def ?? '' : q.text)), h('div', { class: 'ans' }, q.answer),
      bee && p && !p.ok && p.guess && h('p', { class: 'yours' }, 'You wrote ', ...compare(p.guess, q.answer)),
      st.saved && h('p', { class: 'yours' }, 'Everyone missed it, so nobody is knocked out.'),
      h('p', {}, st.players.length > 1 ? (got ? `${got} of ${st.players.length} got it` : 'Nobody got it') : p?.ok ? 'You got it' : 'Missed this one'),
      q.credit && h('p', { class: 'credit' }, q.media.clip ? 'Listen on Deezer: ' : 'Picture: ', q.credit.link ? h('a', { href: q.credit.link, target: '_blank', rel: 'noopener' }, q.credit.by) : q.credit.by)))];
}
function drawOver() {
  const knock = knockout(), l = st.players, solo = l.length === 1, raps = st.game === 'rap';
  beep([523, 659, 784, 1047], 0.14);
  const top = l.slice(0, 3), order = [top[1], top[0], top[2]].filter(Boolean), tall = (p) => ({ 0: 170, 1: 130, 2: 100 }[l.indexOf(p)]);
  const score = (p) => knock ? `${p.right} word${p.right === 1 ? '' : 's'}` : `${p.score} points`;
  const tie = !knock && l.length > 1 && l[0].score === l[1].score;
  return [h('div', { class: 'play' }, h('div', { class: 'show' }, h('h2', {}, solo && raps ? 'That’s a wrap!' : solo ? `You finished with ${score(l[0])}` : tie ? 'It’s a tie!' : `${l[0].name} wins!`),
    !solo && h('div', { class: 'podium' }, ...order.map((p) => h('div', { style: `min-height:${tall(p)}px` }, p.name, h('small', {}, score(p))))),
    !(solo && raps) && h('table', {}, h('thead', {}, h('tr', {}, ...(raps ? ['Player', 'Rounds won', 'Points'] : ['Player', 'Correct', 'Best streak', knock ? 'Lives' : 'Points']).map((x) => h('th', {}, x)))),
      h('tbody', {}, ...l.map((p) => h('tr', {}, h('td', {}, p.name), h('td', {}, String(p.right)), !raps && h('td', {}, String(p.best)), h('td', {}, String(knock ? p.lives : p.score))))))),
    isHost() ? h('div', { class: 'row' }, h('button', { class: 'btn hot big', onclick: () => { send({ t: 'stop' }); send({ t: 'start' }); } }, 'Play again'), h('button', { class: 'btn quiet big', onclick: () => send({ t: 'stop' }) }, 'Change settings')) : h('p', {}, 'Back to the lobby in a moment'))];
}
let lastTick = 0;
(function frame() {
  requestAnimationFrame(frame);
  if (st?.phase === 'lobby' && st.game === 'rap') rap.frame();
  if (!st || st.phase === 'lobby') return;
  if (rap.has(st.phase)) rap.frame();
  if (bomb.on()) return bomb.frame();
  const left = Math.min(secs(), (st.phase === 'countdown' ? 3000 : st.len ?? 1e9) / 1000), n = Math.ceil(left);
  const s = document.querySelector('.secs');
  if (s && s.textContent !== String(n)) {
    s.textContent = n;
    if (n !== lastTick && n > 0 && (st.phase === 'countdown' || (st.phase === 'ask' && n <= 3 && !me()?.done))) beep([st.phase === 'countdown' ? 440 : 330], 0.06);
    lastTick = n;
  }
  if ($('bar')) $('bar').style.transform = `scaleX(${st.phase === 'wait' ? 0 : left * 1000 / st.len})`;
})();

// ---------- Chat ----------
function chatGif(v, sized) {
  const e = fun.show(v); e.classList.add('chatgif'); if (e.tagName === 'VIDEO') e.muted = true; e.removeAttribute('loading');
  e.addEventListener(e.tagName === 'VIDEO' ? 'loadedmetadata' : 'load', sized, { once: true }); e.addEventListener('error', () => e.replaceWith('(GIF did not load)'), { once: true });
  return e;
}
function chatLine(m) {
  const log = $('log'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const down = () => { log.scrollTop = log.scrollHeight; };
  log.append(m.gif ? h('p', {}, h('b', {}, m.name + ': '), chatGif(m.gif, () => { if (end) down(); })) : m.id ? h('p', {}, h('b', {}, m.name + ': '), m.v) : h('p', { class: 'sys' }, m.v));
  while (log.childElementCount > 150) log.firstChild.remove();
  if (end) log.scrollTop = log.scrollHeight;
}
$('chatform').onsubmit = (e) => { e.preventDefault(); const v = $('chatin').value.trim(); if (v) send({ t: 'chat', v }); $('chatin').value = ''; };

// ---------- Go ----------
if (LOCAL) { document.querySelectorAll('.online').forEach((e) => { e.hidden = true; }); hello(); }
else {
  const linked = () => codeOf(location.hash.slice(1));
  $('code').maxLength = LETTERS; if (P2P) $('code').placeholder = 'ABCDEF';
  // Known players following an invite go straight in. Someone new picks a name first.
  const enter = (c) => { if (ws?.readyState === 1) join(c); else wanted = c; };
  if (linked()) { $('code').value = linked(); hello(() => enter(linked()), 'Join room'); } else hello();
  connect();
  addEventListener('hashchange', () => { const c = linked(); if (c && c !== st?.code) hello(() => enter(c), 'Join room'); });
  setInterval(() => { if (!st && document.visibilityState === 'visible') send({ t: 'rooms' }); }, 5000);
}
startPet({ h, $, store });
// The top bar stays in view. Other things that stick need to know how tall it is.
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--head', Math.ceil(e.target.getBoundingClientRect().height) + 'px')).observe(document.querySelector('header'));
