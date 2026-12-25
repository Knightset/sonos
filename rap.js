// The Rhyme Game's screens, recording and playback. The rules are in shared/engine.js.
import { BEATS } from './shared/beats.js';
import { SCHEMES } from './shared/rhymes.js';

const RHYME = ['#ffb09e', '#8fd3ff', '#ffd873', '#a6e8a4', '#e3b8ff', '#ffb3d6'];
const RATE = 16000, PRE = 0.25, LOOP = 8; // recordings start a quarter second early; beats are 8 bars long
export function rhymeGame({ h, $, send, toast, state, secs, sound, volume, COLORS, store }) {
  let voices = new Map(), roundSeen = '', mic = null, playing = null, clock = null, take = null, trying = null;
  const me = () => state().players.find((p) => p.id === state().me);
  const bar = () => state().rap.bar / 1000, info = (id) => BEATS.find((b) => b.id === id);

  // ---------- Microphone ----------
  async function openMic() {
    if (mic?.stream.active) return mic;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'Insecure' });
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
    if (mic?.stream.active) { stream.getTracks().forEach((t) => t.stop()); return mic; }
    const ac = sound(), src = ac.createMediaStreamSource(stream), look = ac.createAnalyser(); look.fftSize = 1024; src.connect(look);
    return (mic = { stream, src, look });
  }
  function closeMic() { if (!mic) return; mic.stream.getTracks().forEach((t) => t.stop()); try { mic.src.disconnect(); } catch { /* already gone */ } mic = null; }
  const why = (e) => ({ Insecure: 'Browsers only allow the microphone on https pages or on localhost.', NotAllowedError: 'The microphone is blocked. Allow it for this page in your browser, then try again.', NotFoundError: 'No microphone was found.' }[e?.name] ?? 'The microphone could not be started.');
  const level = () => { if (!mic) return 0; const d = new Float32Array(1024); mic.look.getFloatTimeDomainData(d); return Math.min(1, Math.sqrt(d.reduce((a, x) => a + x * x, 0) / 1024) * 6); };
  function micCheck() {
    const btn = h('button', { class: 'btn', type: 'button', id: 'micbtn', onclick: async () => {
      if (mic) closeMic(); else { try { sound(); await openMic(); } catch (e) { toast(why(e)); } }
      paint();
    } }), note = h('small', {}), bars = h('span', { class: 'level', 'aria-hidden': 'true' }, h('i'));
    const paint = () => { btn.textContent = mic ? 'Turn off' : 'Turn on'; btn.classList.toggle('hot', !mic); note.textContent = mic ? 'It’s on. Say something and watch the bar.' : 'Turn it on before the game starts. Headphones sound best.'; bars.hidden = !mic; };
    paint();
    return h('div', { class: 'set' }, h('span', { class: 'lab' }, 'Your microphone', note), h('span', { class: 'ctl' }, bars, btn));
  }

  // ---------- Beats ----------
  const loaded = new Map();
  function load(id) {
    if (!loaded.has(id)) loaded.set(id, (async () => {
      const r = await fetch(`beats/${id}.mp3`); if (!r.ok) throw Error(r.status);
      const buf = await sound().decodeAudioData(await r.arrayBuffer()), want = LOOP * 240 / info(id).bpm + 0.25, extra = buf.duration - want;
      // Some browsers leave the silence that MP3 files start with. Everyone has to be on the same beat.
      return { buf, skip: extra > 0.015 ? Math.min(extra, 1105 / 44100) : 0 };
    })().catch((e) => { loaded.delete(id); throw e; }));
    return loaded.get(id);
  }
  function wire(node, amount) { const g = sound().createGain(); g.gain.value = amount * volume(); node.connect(g).connect(sound().destination); return g; }
  function source({ buf, skip }, id) { const s = sound().createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = skip; s.loopEnd = skip + LOOP * 240 / info(id).bpm; s.skip = skip; return s; }
  function stopAll() { clock = null; trying = null; const p = playing; playing = null; for (const s of p?.nodes ?? []) { try { s.onended = null; s.stop(); } catch { /* finished */ } } }
  async function tryBeat(id) {
    const same = trying === id; stopAll(); if (same) return marks();
    trying = id; const mine = (playing = { nodes: [], amount: 0.8 }); marks();
    try { const s = source(await load(id), id); if (playing !== mine) return; mine.gain = wire(s, 0.8); mine.nodes.push(s); s.start(0, s.skip); } catch { if (playing === mine) stopAll(); toast('That beat did not load. Try again.'); marks(); }
  }
  const marks = () => document.querySelectorAll('.beat').forEach((b) => { const on = b.dataset.id === trying, x = b.querySelector('.try'); b.classList.toggle('playing', on); if (x) { x.setAttribute('aria-label', on ? 'Stop' : `Hear ${b.dataset.name}`); } });
  const PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M5 2.5v15l12-7.5z"/><path class="s" d="M4 4h12v12H4z"/></svg>';
  // The list of beats in the lobby. Anyone can listen; the host picks.
  function beatList(s, put, host) {
    const row = (id, name, extra) => { const b = h('div', { class: 'beat' + (id === 'any' ? ' any' : '') }); b.dataset.id = id; b.dataset.name = name; if (id !== 'any') { const t = h('button', { type: 'button', class: 'try', onclick: () => tryBeat(id) }); t.innerHTML = PLAY; b.append(t); }
      b.append(h('button', { type: 'button', class: 'pickbeat', disabled: !host, onclick: () => put(id) }, h('b', {}, name), ...extra)); return b; };
    const box = h('div', { class: 'beats-list', role: 'group', 'aria-label': 'Beats, slowest first' }, row('any', 'Surprise me', [h('span', {}, 'A random beat each round')]), ...BEATS.map((b) => row(b.id, b.name, [h('span', {}, b.style), h('i', {}, `${b.bpm} bpm`)])));
    setTimeout(marks); return box;
  }
  function schemeBox(key) {
    const s = SCHEMES[key], pat = key === 'NONE' ? '····' : key;
    return h('div', { class: 'example', id: 'example' }, h('p', {}, s.about), h('ol', {}, ...s.show.map(([line, w], i) => h('li', {}, h('i', { class: 'r' + pat[i] }, pat[i]), h('span', {}, line + ' ', h('b', { class: 'r' + pat[i] }, w))))));
  }

  // Plays a rap over its beat. `wait` is how long until line one; a negative value joins partway.
  async function playTake(voice, wait, done) {
    stopAll(); const id = state().rap.beat.id, B = bar(), n = state().rap.beat.lines, mine = (playing = { nodes: [] }), began = performance.now(), s = source(await load(id), id); if (playing !== mine) return;
    wait -= (performance.now() - began) / 1000;
    const ac = sound(), v = ac.createBufferSource(), buf = ac.createBuffer(1, voice.length, RATE); buf.copyToChannel(voice, 0); v.buffer = buf;
    if (wait >= 0 && wait < PRE + 0.05) wait = PRE + 0.05;
    const late = Math.max(0, -wait), t = ac.currentTime + Math.max(0, wait);
    wire(s, 0.55); wire(v, 1); mine.nodes.push(s, v);
    if (PRE + late < buf.duration) { if (late) v.start(t, PRE + late); else v.start(t - PRE); }
    s.start(t, s.skip + late % (LOOP * B)); s.stop(t + Math.max(0.1, n * B + 0.4 - late));
    clock = { at: t - late, bar: B, lines: n };
    s.onended = () => { if (playing === mine) { stopAll(); done?.(); } };
  }

  // ---------- Recording ----------
  // Everything is timed from the moment the round began, so all players hear the same bar at the same time.
  async function perform() {
    stopAll(); const r = state().rap, B = bar(), n = r.beat.lines, id = r.beat.id, zero = performance.now() - (state().len - secs() * 1000);
    const mine = (playing = { nodes: [] }), run = (take = { parts: [], round: state().round, live: true });
    const alive = () => take === run && state()?.phase === 'record';
    const into = () => (performance.now() - zero - r.settle) / 1000 - B; // seconds since line one
    load(id).then((b) => {
      if (playing !== mine) return;
      const s = source(b, id), ac = sound(), p = into(), t0 = ac.currentTime + 0.08, w = -(p + 0.08) - B;
      // The bar before line one is the last bar of the loop, with clicks on top.
      const start = t0 + Math.max(0, w), pos = Math.max(0, p + 0.08 + B); wire(s, 0.65); mine.nodes.push(s);
      s.start(start, s.skip + ((LOOP - 1) * B + pos) % (LOOP * B));
      clock = { at: start - pos + B, bar: B, lines: n }; s.stop(clock.at + B * n + 0.5); run.at = clock.at;
      for (let k = 0; k < 4; k++) { const c = clock.at - B + k * B / 4; if (c < ac.currentTime) continue; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = k ? 900 : 1350; g.gain.setValueAtTime(0.12 * volume(), c); g.gain.exponentialRampToValueAtTime(0.001, c + 0.06); o.connect(g).connect(ac.destination); o.start(c); o.stop(c + 0.07); mine.nodes.push(o); }
    }).catch(() => { if (alive()) toast('The beat did not load.'); });
    let tap;
    try {
      const m = await openMic(), ac = sound(); if (!alive()) return;
      const keep = (at, data) => { if (run.live) run.parts.push([at, data]); };
      try {
        if (!ac.grab) { await ac.audioWorklet.addModule('rec-worklet.js'); ac.grab = true; }
        tap = new AudioWorkletNode(ac, 'grab', { numberOfOutputs: 0 }); tap.port.onmessage = (e) => keep(e.data.at, e.data.data);
      } catch {
        tap = ac.createScriptProcessor(2048, 1, 1); tap.onaudioprocess = (e) => keep(Math.round((e.playbackTime ?? ac.currentTime) * ac.sampleRate) - 2048, e.inputBuffer.getChannelData(0).slice()); tap.connect(ac.destination);
      }
      m.src.connect(tap); run.mic = true; paintRecord();
    } catch (e) { if (alive()) { toast(why(e)); run.failed = true; paintRecord(); } }
    clearTimeout(run.timer);
    run.end = async () => {
      if (!run.live) return; run.live = false;
      try { mic?.src.disconnect(tap); tap?.disconnect(); } catch { /* already gone */ }
      if (!alive()) return;
      const ac = sound(), lag = Math.min(0.4, (ac.outputLatency || 0) + (ac.baseLatency || 0) + 0.02);
      let v = null;
      if (run.parts.length && run.at) {
        const from = Math.round((run.at + lag - PRE) * ac.sampleRate), len = Math.round((B * n + PRE + 0.7) * ac.sampleRate), wave = new Float32Array(len);
        for (const [at, d] of run.parts) for (let i = 0; i < d.length; i++) { const k = at + i - from; if (k >= 0 && k < len) wave[k] = d[i]; }
        const out = await shape(wave, ac.sampleRate); if (out) v = pack(out); else toast('Your recording came out silent. Check your microphone.');
      }
      if (alive()) send({ t: 'take', v });
    };
    run.timer = setTimeout(run.end, Math.max(0, (B * n - into() + 1.2) * 1000));
  }
  // Shrinks a recording to phone-call size and evens out how loud it is.
  async function shape(wave, rate) {
    const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext, len = Math.ceil(wave.length / rate * RATE), c = new Offline(1, len, RATE);
    const b = c.createBuffer(1, wave.length, rate), s = c.createBufferSource(), low = c.createBiquadFilter(), squash = c.createDynamicsCompressor();
    b.copyToChannel(wave, 0); s.buffer = b; low.type = 'highpass'; low.frequency.value = 90; squash.threshold.value = -30; squash.ratio.value = 4;
    s.connect(low).connect(squash).connect(c.destination); s.start();
    const out = (await c.startRendering()).getChannelData(0).slice();
    let top = 0; for (const x of out) top = Math.max(top, Math.abs(x));
    if (top < 0.004) return null;
    const k = Math.min(20, 0.95 / top); for (let i = 0; i < out.length; i++) out[i] *= k;
    return out;
  }
  function pack(w) { // 8-bit mu-law, then base64
    const b = new Uint8Array(w.length);
    for (let i = 0; i < w.length; i++) { const x = Math.max(-1, Math.min(1, w[i])); b[i] = Math.round((Math.sign(x) * Math.log1p(255 * Math.abs(x)) / Math.log(256) + 1) * 127.5); }
    let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s);
  }
  function unpack(t) {
    const s = atob(t), w = new Float32Array(s.length);
    for (let i = 0; i < s.length; i++) { const y = s.charCodeAt(i) / 127.5 - 1; w[i] = Math.sign(y) * (256 ** Math.abs(y) - 1) / 255; }
    return w;
  }

  // ---------- Screens ----------
  const screen = (...kids) => { const r = state().rap, b = info(r.beat.id); return [h('div', { class: 'play rapping' }, h('div', { class: 'meta' }, h('span', {}, `Round ${state().round} of ${r.of}`), h('span', {}, `${b.name}, ${b.bpm} bpm`)), ...kids)]; };
  // One row per line and one block per beat. Only the last block has a word.
  function blocks(words) {
    // Words that rhyme share a color, and every four lines start new ones.
    const key = state().rap.scheme, kinds = [...new Set(key)], tint = (i) => key === 'NONE' ? 'var(--art)' : RHYME[(Math.floor(i / key.length) * kinds.length + kinds.indexOf(key[i % key.length])) % RHYME.length];
    return h('div', { class: 'blocks' }, h('div', { class: 'rows' }, ...words.map((w, i) => h('div', { class: 'rowb' }, h('i', { class: 'bk' }), h('i', { class: 'bk' }), h('i', { class: 'bk' }), h('b', { class: 'bk word', style: `background:${tint(i)}` }, w))), h('i', { class: 'ball', 'aria-hidden': 'true' })));
  }
  function drawRecord() {
    if (me()?.done) { stopAll(); take = null; } else perform();
    setTimeout(paintRecord);
    return screen(h('div', { class: 'show' }, h('h2', { id: 'rechead' }), blocks(state().rap.words), h('p', { id: 'recnote' })));
  }
  function paintRecord() {
    const p = me(), note = $('recnote'); if (!note || state()?.phase !== 'record') return;
    const left = state().players.filter((x) => x.online && !x.done).length;
    note.textContent = p.done ? (left ? `Waiting for ${left} more` : '') : take?.failed ? 'No microphone, so you’re sitting this one out.' : take?.mic ? 'Recording. End each line on the word in the last block.' : 'Starting your microphone…';
    document.querySelector('.rapping')?.classList.toggle('live', !p.done && !!take?.mic);
  }
  const badge = (t) => h('span', { class: 'dot', style: `background:${COLORS[t.color]}` }, [...t.name][0].toUpperCase());
  // The first rap gets a little longer before it starts, so everyone has it.
  const playNow = (v) => playTake(v, (state().rap.now ? 1.8 : 3) - (state().len / 1000 - secs())).catch(() => {});
  function drawListen() {
    take = null; const r = state().rap, t = r.takes[r.now], v = voices.get(t.n);
    if (v) playNow(v); else stopAll(); // a recording still on its way starts as soon as it's here
    if (sound().state !== 'running') toast('Click anywhere to turn the sound on.');
    return screen(h('div', { class: 'show' }, h('div', { class: 'who1' }, badge(t), h('h2', {}, t.mine ? `${t.name} (you)` : t.name)), h('p', {}, `Rap ${r.now + 1} of ${r.takes.length}`), blocks(t.words)));
  }
  const again = (t) => h('button', { class: 'btn quiet hear', type: 'button', disabled: !voices.has(t.n), onclick: (e) => {
    const b = e.currentTarget, on = b.classList.contains('on'); stopAll(); document.querySelectorAll('.hear').forEach((x) => { x.classList.remove('on'); x.textContent = 'Play'; });
    if (!on) { b.classList.add('on'); b.textContent = 'Stop'; playTake(voices.get(t.n), 0.3, () => { b.classList.remove('on'); b.textContent = 'Play'; }); }
  } }, 'Play');
  function drawVote() {
    stopAll();
    return screen(h('div', { class: 'show' }, h('h2', {}, state().rap.stars ? 'Rate each rap' : 'Which one was best?'), h('span', { class: 'secs' }), h('div', { class: 'cards', id: 'cards' }, ...state().rap.takes.map((t) => h('div', { class: 'card', id: 'take' + t.n }, badge(t), h('b', {}, t.name), again(t), h('div', { class: 'pick' })))), h('p', { id: 'votenote' })));
  }
  function updateVote() {
    const r = state().rap;
    for (const t of r.takes) {
      const box = $('take' + t.n)?.querySelector('.pick'); if (!box) continue;
      const key = String(t.vote); if (box.dataset.k === key && box.childElementCount) continue; box.dataset.k = key; $('take' + t.n).classList.toggle('chosen', !r.stars && !!t.vote);
      box.replaceChildren(...(t.mine ? [h('small', {}, 'This is yours')] : r.stars
        ? [1, 2, 3, 4, 5].map((v) => h('button', { type: 'button', class: 'star' + (v <= t.vote ? ' on' : ''), 'aria-label': `${v} out of 5 for ${t.name}`, 'aria-pressed': String(v === t.vote), onclick: () => send({ t: 'vote', n: t.n, v }) }, '★'))
        : [h('button', { type: 'button', class: 'btn' + (t.vote ? ' hot' : ''), 'aria-pressed': String(!!t.vote), onclick: () => send({ t: 'vote', n: t.n, v: 1 }) }, t.vote ? 'Your vote' : 'Vote')]));
    }
    const left = state().players.filter((p) => p.online && !p.done).length;
    $('votenote').textContent = me()?.done ? (left ? `Waiting for ${left} more` : '') : '';
  }
  function drawVerdict() {
    stopAll(); const r = state().rap, l = r.takes, won = l.filter((t) => t.won);
    const head = !l.length ? 'Nobody recorded a rap' : l.length === 1 && !won.length ? 'That’s your rap' : !won.length ? 'Nobody voted' : won.length > 1 ? 'It’s a tie!' : `${won[0].name} takes the round!`;
    return screen(h('div', { class: 'show' }, h('h2', {}, head), h('div', { class: 'cards' }, ...l.map((t) => h('div', { class: 'card' + (t.won ? ' chosen' : '') }, badge(t), h('b', {}, t.name), again(t),
      l.length > 1 && h('div', { class: 'pick' }, h('small', {}, `${r.stars ? (t.votes ? `${t.avg.toFixed(1)} out of 5` : 'No ratings') : `${t.votes} vote${t.votes === 1 ? '' : 's'}`}, +${t.points}`)))))));
  }
  const draw = { record: drawRecord, listen: drawListen, vote: drawVote, verdict: drawVerdict };

  // ---------- The ball ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  function frame() {
    const i = document.querySelector('.level i'); if (i) i.style.transform = `scaleX(${level()})`;
    const box = document.querySelector('.blocks'); if (!box) return;
    const all = [...box.querySelectorAll('.bk')], ball = box.querySelector('.ball'), n = all.length;
    // Beats since line one. Negative during the count-in.
    const b = clock ? (sound().currentTime - (sound().outputLatency || 0) - clock.at) / clock.bar * 4 : null;
    if (state().phase === 'record' && $('rechead')) $('rechead').textContent = me()?.done ? 'Done!' : b === null || b < -4 ? 'Get ready' : b < 0 ? String(Math.ceil(-b)) : b < n ? 'Go!' : 'Nice!';
    $('rechead')?.classList.toggle('count', b !== null && b >= -4 && b < 0);
    const k = b === null ? -1 : Math.floor(b);
    all.forEach((e, j) => { e.classList.toggle('on', j === k); e.classList.toggle('past', j < k); });
    ball.hidden = b === null || b < -4 || b > n;
    if (ball.hidden) return;
    const f = b - k, from = all[Math.max(0, Math.min(n - 1, k))], to = all[Math.max(0, Math.min(n - 1, k + 1))], at = (e) => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop];
    const [x1, y1] = at(from), [x2, y2] = at(to), jump = calm.matches ? 0 : 4 * f * (1 - f) * Math.min(34, from.offsetHeight * 0.75);
    ball.style.transform = `translate(${x1 + (x2 - x1) * f}px,${y1 + (y2 - y1) * f - jump}px)`;
    // Long raps scroll so the current line stays in sight.
    const want = Math.max(0, from.offsetTop - from.offsetHeight * 1.6); box.scrollTop += (want - box.scrollTop) * 0.12;
  }
  return {
    draw, micCheck, beatList, schemeBox, frame, tryBeat,
    stop: (leaving) => { if (take) { take.live = false; clearTimeout(take.timer); take = null; } stopAll(); if (leaving) closeMic(); },
    quiet: () => { if (trying) { stopAll(); marks(); } },
    has: (phase) => phase in draw,
    voice(m) { if (m.round !== roundSeen) { roundSeen = m.round; voices = new Map(); } voices.set(m.n, unpack(m.v)); const s = state(); if (s?.phase === 'listen' && s.rap.takes[s.rap.now].n === m.n && !playing) playNow(voices.get(m.n)); },
    update() { const p = state().phase; if (p === 'record') paintRecord(); else if (p === 'vote') updateVote(); },
    preload: (id) => { if (id !== 'any') load(id).catch(() => {}); },
    volume() { if (playing?.gain) playing.gain.gain.value = playing.amount * volume(); },
    note(p) {
      const s = state();
      if (s.phase === 'record') return p.done ? [p.ok ? 'Recorded' : 'Sitting out', p.ok ? 'good' : ''] : ['Rapping', ''];
      if (s.phase === 'vote') return p.done ? ['Voted', 'good'] : ['', ''];
      if (s.phase === 'verdict' && p.gain) return [`+${p.gain}`, 'good'];
      return ['', ''];
    },
  };
}
