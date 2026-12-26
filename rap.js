// The Rhyme Game's screens, recording and playback. The rules are in shared/engine.js.
import { BEATS } from './shared/beats.js';
import { SCHEMES } from './shared/rhymes.js';

const RHYME = ['#ffb09e', '#8fd3ff', '#ffd873', '#a6e8a4', '#e3b8ff', '#ffb3d6'];
const RATE = 16000, PRE = 0.25, LOOP = 8; // recordings start a quarter second early; beats are 8 bars long
export function rhymeGame({ h, $, send, toast, state, secs, sound, volume, music, face, store }) {
  // Recordings of the current round only, by number. `lap` names the round they belong to.
  let voices = new Map(), lapSeen = '', peek = null, mic = null, playing = null, clock = null, take = null, trying = null;
  const me = () => state().players.find((p) => p.id === state().me);
  const bar = () => state().rap.bar / 1000, info = (id) => BEATS.find((b) => b.id === id);

  // ---------- Microphone ----------
  async function openMic() {
    if (mic?.stream.active) return mic;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'Insecure' });
    const want = store.get('mic', ''), ask = (id) => navigator.mediaDevices.getUserMedia({ audio: { ...(id && { deviceId: { exact: id } }), echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
    // A microphone that was unplugged since last time falls back to the default one.
    const stream = await ask(want).catch((e) => { if (want && ['OverconstrainedError', 'NotFoundError'].includes(e.name)) return ask(); throw e; });
    if (mic?.stream.active) { stream.getTracks().forEach((t) => t.stop()); return mic; }
    const ac = sound(), src = ac.createMediaStreamSource(stream), look = ac.createAnalyser(); look.fftSize = 1024; src.connect(look);
    mic = { stream, src, look, id: stream.getAudioTracks()[0]?.getSettings().deviceId ?? '' }; listMics();
    return mic;
  }
  function closeMic() { if (!mic) return; mic.stream.getTracks().forEach((t) => t.stop()); try { mic.src.disconnect(); } catch { /* already gone */ } mic = null; }
  // Browsers only name the microphones once one has been allowed.
  async function listMics() {
    const boxes = [...document.querySelectorAll('.micpick')]; if (!boxes.length) return;
    const all = ((await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) ?? []).filter((d) => d.kind === 'audioinput' && d.deviceId), want = store.get('mic', ''), now = mic?.id || want;
    for (const b of boxes) {
      b.replaceChildren(...(all.length ? all : [{ deviceId: '', label: '' }]).map((d, i) => h('option', { value: d.deviceId }, d.label || (all.length > 1 ? `Microphone ${i + 1}` : 'Default microphone'))));
      if (all.some((d) => d.deviceId === now)) b.value = now;
    }
  }
  navigator.mediaDevices?.addEventListener?.('devicechange', listMics);
  const micPick = () => { const b = h('select', { class: 'micpick', 'aria-label': 'Choose your microphone', onpointerdown: async () => { if (!mic) try { sound(); await openMic(); paintMic(); } catch { /* the button explains */ } }, onchange: async (e) => {
    store.set('mic', e.target.value); closeMic();
    try { sound(); await openMic(); } catch (x) { toast(why(x)); }
    paintMic();
  } }); setTimeout(listMics); return b; };
  const why = (e) => ({ Insecure: 'Browsers only allow the microphone on https pages or on localhost.', NotAllowedError: 'The microphone is blocked. Allow it for this page in your browser, then try again.', NotFoundError: 'No microphone was found.' }[e?.name] ?? 'The microphone could not be started.');
  const level = () => { if (!mic) return 0; const d = new Float32Array(1024); mic.look.getFloatTimeDomainData(d); return Math.min(1, Math.sqrt(d.reduce((a, x) => a + x * x, 0) / 1024) * 6); };
  function paintMic() {
    const btn = $('micbtn'); if (!btn) return;
    btn.textContent = mic ? 'Turn off' : 'Turn on'; btn.classList.toggle('hot', !mic); $('micnote').textContent = mic ? 'It’s on. Say something and watch the bar.' : 'Pick the one you want to use, then turn it on to test it.'; document.querySelector('.mictest .level').hidden = !mic;
  }
  function micCheck() {
    const box = h('div', { class: 'set wide mictest' }, h('span', { class: 'lab' }, 'Your microphone', h('small', { id: 'micnote' })), h('div', { class: 'microw' }, micPick(), h('span', { class: 'level', 'aria-hidden': 'true' }, h('i')),
      h('button', { class: 'btn', type: 'button', id: 'micbtn', onclick: async () => {
        if (mic) closeMic(); else { try { sound(); await openMic(); } catch (e) { toast(why(e)); } }
        paintMic();
      } })));
    setTimeout(paintMic); return box;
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
  // Beats follow the music slider, voices the sounds slider.
  let gains = [];
  const loud = { beat: () => music(), voice: () => volume() };
  function wire(node, amount, kind = 'beat', from) { const g = sound().createGain(), full = amount * loud[kind](), t = from ?? sound().currentTime; g.gain.value = full;
    // Beats come in a little quiet and grow to full loudness.
    if (kind === 'beat' && full) { g.gain.setValueAtTime(full * 0.3, 0); g.gain.setValueAtTime(full * 0.3, t); g.gain.linearRampToValueAtTime(full, t + 3); }
    node.connect(g).connect(sound().destination); gains.push({ g, amount, kind }); return g; }
  function source({ buf, skip }, id) { const s = sound().createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = skip; s.loopEnd = skip + LOOP * 240 / info(id).bpm; s.skip = skip; return s; }
  function stopAll() { gains = []; clock = null; trying = null; const p = playing; playing = null; for (const s of p?.nodes ?? []) { try { s.onended = null; s.stop(); } catch { /* finished */ } } }
  async function tryBeat(id) {
    const same = trying === id; stopAll(); if (same) return marks();
    trying = id; const mine = (playing = { nodes: [] }); marks();
    try { const s = source(await load(id), id); if (playing !== mine) return; wire(s, 0.8); mine.nodes.push(s); s.start(0, s.skip); } catch { if (playing === mine) stopAll(); toast('That beat did not load. Try again.'); marks(); }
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
  const pattern = (k) => h('span', { class: 'pat', 'aria-hidden': 'true' }, ...(k === 'NONE' ? '····' : k).split('').map((c) => h('i', { class: 'r' + c }, c === '·' ? '' : c)));
  const first = () => state().s.rPlace === 'first';
  function schemeBox(key) {
    const s = SCHEMES[key], pat = key === 'NONE' ? '····' : key;
    return h('div', { class: 'example', id: 'example' }, h('h4', {}, s.name), h('p', {}, s.about), h('ol', {}, ...(first() ? s.first : s.show).map(([a, z], i) => { const w = (t) => h('b', { class: 'r' + pat[i] }, t); return h('li', {}, h('i', { class: 'r' + pat[i] }, pat[i]), h('span', {}, ...(first() ? [w(a), ' ' + z] : [a + ' ', w(z)]))); })));
  }
  // Anyone can open any scheme and see its example. For the host, opening one also picks it.
  function schemeList(put, host) {
    peek = null;
    return h('div', { class: 'schemes' }, h('div', { class: 'schemelist', role: 'group', 'aria-label': 'Rhyme schemes' }, ...Object.entries(SCHEMES).filter(([k]) => k !== 'NONE').map(([k, v]) => { const b = h('button', { type: 'button', onclick: () => { if (host) put(k); else { peek = k; paintSchemes(); } } }, pattern(k), h('b', {}, v.name.replace(/ \(.*/, '')), h('small', {})); b.dataset.k = k; return b; })), h('div', { id: 'examplebox' }));
  }
  function paintSchemes() {
    const box = $('examplebox'); if (!box) return;
    const picked = state().s.rScheme, open = peek ?? picked, host = state().host === state().me;
    document.querySelectorAll('.schemelist button').forEach((b) => { b.classList.toggle('chosen', b.dataset.k === picked); b.classList.toggle('open', b.dataset.k === open); b.setAttribute('aria-pressed', String(b.dataset.k === open)); b.querySelector('small').textContent = b.dataset.k !== picked ? '' : host ? 'Picked' : 'Host’s pick'; });
    const key = open + first(); if (box.dataset.k !== key) { box.dataset.k = key; box.replaceChildren(schemeBox(open)); }
  }

  // Plays a rap over its beat, or just the beat when there is no voice. `wait` is how long until line one; a negative value joins partway.
  async function playTake(voice, wait, done) {
    stopAll(); const id = state().rap.beat.id, B = bar(), n = state().rap.beat.lines, mine = (playing = { nodes: [] }), began = performance.now(), s = source(await load(id), id); if (playing !== mine) return;
    wait -= (performance.now() - began) / 1000;
    const ac = sound(), v = voice && ac.createBufferSource(), buf = voice && ac.createBuffer(1, voice.length, RATE); if (voice) { buf.copyToChannel(voice, 0); v.buffer = buf; }
    if (wait >= 0 && wait < PRE + 0.05) wait = PRE + 0.05;
    const late = Math.max(0, -wait), t = ac.currentTime + Math.max(0, wait);
    wire(s, voice ? 0.55 : 0.7, 'beat', t); mine.nodes.push(s); if (voice) { wire(v, 1, 'voice'); mine.nodes.push(v); }
    if (voice && PRE + late < buf.duration) { if (late) v.start(t, PRE + late); else v.start(t - PRE); }
    s.start(t, s.skip + late % (LOOP * B)); s.stop(t + Math.max(0.1, n * B + 0.4 - late));
    clock = { at: t - late, bar: B, lines: n };
    s.onended = () => { if (playing === mine) { stopAll(); done?.(); } };
  }

  // ---------- Recording ----------
  // Each player records in their own time: hear the beat, record, listen back, try again, and send it when happy.
  // `take.state` is idle, rec, busy or ready.
  async function record() {
    stopAll(); const r = state().rap, B = bar(), n = r.beat.lines, id = r.beat.id;
    const run = (take = { lap: state().rap.lap, state: 'rec', parts: [], live: true, old: take?.voice ? take : null }), alive = () => take === run && run.live && state()?.phase === 'record';
    const mine = (playing = { nodes: [] }); paintRecord();
    let m, beat;
    try { sound(); [m, beat] = await Promise.all([openMic(), load(id)]); } catch (e) {
      if (alive()) { toast(e?.name && e.name !== 'Error' ? why(e) : 'The beat did not load. Try again.'); take = run.old ?? idle(); stopAll(); paintRecord(); }
      return;
    }
    if (!alive()) return;
    const ac = sound(), keep = (at, data) => { if (run.live) run.parts.push([at, data]); };
    try {
      if (!ac.grab) { await ac.audioWorklet.addModule('rec-worklet.js'); ac.grab = true; }
      run.tap = new AudioWorkletNode(ac, 'grab', { numberOfOutputs: 0 }); run.tap.port.onmessage = (e) => keep(e.data.at, e.data.data);
    } catch {
      run.tap = ac.createScriptProcessor(2048, 1, 1); run.tap.onaudioprocess = (e) => keep(Math.round((e.playbackTime ?? ac.currentTime) * ac.sampleRate) - 2048, e.inputBuffer.getChannelData(0).slice()); run.tap.connect(ac.destination);
    }
    if (!alive()) return unplug(run);
    m.src.connect(run.tap);
    // One bar counts in: the last bar of the loop, with clicks on top. Then line one.
    const s = source(beat, id), start = ac.currentTime + 0.35; wire(s, 0.65, 'beat', start); mine.nodes.push(s);
    s.start(start, s.skip + (LOOP - 1) * B); run.at = start + B; clock = { at: run.at, bar: B, lines: n }; s.stop(run.at + B * n + 0.5);
    for (let k = 0; k < 4; k++) { const c = start + k * B / 4, o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = k ? 900 : 1350; g.gain.setValueAtTime(0.12 * volume(), c); g.gain.exponentialRampToValueAtTime(0.001, c + 0.06); o.connect(g).connect(ac.destination); o.start(c); o.stop(c + 0.07); mine.nodes.push(o); }
    run.timer = setTimeout(() => endRecording(run), (run.at + B * n + 0.6 - ac.currentTime) * 1000);
    paintRecord();
  }
  const idle = () => ({ lap: state().rap.lap, state: 'idle' });
  function unplug(run) { clearTimeout(run.timer); if (!run.tap) return; try { mic?.src.disconnect(run.tap); run.tap.disconnect(); } catch { /* already gone */ } }
  // Turns what was recorded into a take that can be played back and sent.
  async function endRecording(run) {
    if (!run.live) return; run.live = false; run.state = 'busy'; unplug(run); stopAll(); paintRecord();
    const ac = sound(), B = bar(), n = state().rap.beat.lines, lag = Math.min(0.4, (ac.outputLatency || 0) + (ac.baseLatency || 0) + 0.02); let out = null;
    if (run.parts.length && run.at) {
      const from = Math.round((run.at + lag - PRE) * ac.sampleRate), len = Math.round((B * n + PRE + 0.5) * ac.sampleRate), wave = new Float32Array(len);
      for (const [at, d] of run.parts) for (let i = 0; i < d.length; i++) { const k = at + i - from; if (k >= 0 && k < len) wave[k] = d[i]; }
      out = await shape(wave, ac.sampleRate);
    }
    run.parts = [];
    if (take !== run) return;
    if (out) { run.voice = out; run.state = 'ready'; } else { toast('Your recording came out silent. Check your microphone.'); take = run.old ?? idle(); }
    paintRecord();
  }
  // Stops a recording that went wrong. The one before it, if there is one, is kept.
  function scrap() { const run = take; if (!run?.live) return; run.live = false; unplug(run); stopAll(); take = run.old ?? idle(); paintRecord(); }
  function deliver() { stopAll(); send({ t: 'take', v: take?.voice ? pack(take.voice) : null }); }
  // The time is up, or the host is moving on: whatever there is gets sent.
  async function hurry() {
    if (state()?.phase !== 'record' || me()?.done) return;
    if (take?.live && take.at && !take.old && sound().currentTime > take.at + bar()) await endRecording(take); else if (take?.live) scrap();
    for (let i = 0; i < 40 && take?.state === 'busy'; i++) await new Promise((ok) => setTimeout(ok, 50));
    if (state()?.phase === 'record' && !me()?.done) deliver();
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
  // One row per line and one block per beat. Only the last block has a word, or the first one if the host chose that.
  function blocks(words) {
    // Words that rhyme share a color, and every four lines start new ones.
    const key = state().rap.scheme, kinds = [...new Set(key)], tint = (i) => key === 'NONE' ? 'var(--art)' : RHYME[(Math.floor(i / key.length) * kinds.length + kinds.indexOf(key[i % key.length])) % RHYME.length];
    return h('div', { class: 'blocks' }, h('div', { class: 'rows' }, ...words.map((w, i) => { const word = h('b', { class: 'bk word', style: `background:${tint(i)}` }, w), rest = [1, 2, 3].map(() => h('i', { class: 'bk' })); return h('div', { class: 'rowb' + (state().rap.first ? ' front' : '') }, ...(state().rap.first ? [word, ...rest] : [...rest, word])); }), h('i', { class: 'ball', 'aria-hidden': 'true' })));
  }
  const isHost = () => state().host === state().me;
  const mover = (label, id = 'movenext') => isHost() && h('button', { type: 'button', class: 'btn', id, onclick: () => send({ t: 'next' }) }, label);
  function drawRecord() {
    if (take?.lap !== state().rap.lap || !take) take = idle();
    if (lapSeen !== state().rap.lap) { lapSeen = state().rap.lap; voices = new Map(); }
    stopAll(); setTimeout(paintRecord);
    return screen(h('div', { class: 'show' }, h('h2', { id: 'rechead' }), blocks(state().rap.words), h('div', { class: 'waitbox', id: 'waitbox', role: 'status', hidden: true }), h('div', { class: 'row', id: 'recbtns' }), h('p', { id: 'recnote' }),
      h('div', { class: 'microw small' }, h('span', {}, 'Microphone'), micPick(), h('span', { class: 'level', 'aria-hidden': 'true' }, h('i')))), h('div', { class: 'row', id: 'recwait' }));
  }
  let recKey = '';
  function paintRecord() {
    const p = me(), box = $('recbtns'); if (!box || state()?.phase !== 'record') return;
    const r = state().rap, left = state().players.filter((x) => x.online && !x.done), others = left.filter((x) => x.id !== p.id).length, hearing = !!playing && take?.state !== 'rec';
    const key = [p.done, p.ok, take?.state, !!take?.at, hearing, r.hurried, !!take?.old].join();
    if (key !== recKey || !box.childElementCount) {
      recKey = key;
      const b = (label, cls, fn, id) => h('button', { type: 'button', class: 'btn ' + cls, onclick: fn, id }, label), v = take?.voice;
      const listen = () => { if (hearing) { stopAll(); return paintRecord(); } playTake(v ?? null, 0.3, paintRecord).then(paintRecord, () => { stopAll(); toast('The beat did not load. Try again.'); paintRecord(); }); paintRecord(); };
      box.replaceChildren(...(r.hurried && !p.done ? [] : p.done ? [!r.hurried && b(p.ok ? 'Change my recording' : 'Record after all', 'quiet', () => send({ t: 'redo' }), 'redo')]
        : take.state === 'rec' ? [b('Stop', 'big', scrap, 'recstop')] : take.state === 'busy' ? []
        : take.state === 'ready' ? [b(hearing ? 'Stop' : 'Listen back', 'big', listen, 'recplay'), b('Record again', 'big quiet', record, 'recgo'), b('I’m done', 'big hot', deliver, 'recdone')]
        : [b(hearing ? 'Stop' : 'Hear the beat', 'big quiet', listen, 'recplay'), b('Record', 'big hot', record, 'recgo'), b('Sit this one out', 'quiet', deliver, 'recskip')]).filter(Boolean));
    }
    const mineOnly = r.own ? ' These words are only yours.' : '', rule = r.first ? 'Start each line with the word in the first block.' : 'End each line on the word in the last block.';
    // Once you're done, the words make way for a big, clear list of who is still at it.
    const waiting = r.hurried || p.done, wb = $('waitbox'); wb.hidden = !waiting; document.querySelector('.rapping')?.classList.toggle('waiting', waiting);
    if (waiting) {
      const all = state().players.filter((x) => x.online), out = all.filter((x) => !x.done), names = out.map((x) => x.name), list = names.length < 3 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
      const say = r.hurried ? 'Collecting everyone’s recordings' : out.length ? `Waiting for ${list} to finish recording` : 'Everyone is done';
      const k = say + all.map((x) => x.id + x.done + x.ok).join();
      if (wb.dataset.k !== k) {
        wb.dataset.k = k;
        wb.replaceChildren(h('h3', {}, say, h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i', {}, '.'), h('i', {}, '.'), h('i', {}, '.'))),
          h('p', { class: 'count' }, `${all.length - out.length} of ${all.length} ready`), h('div', { class: 'who' + 'list' }, ...all.map((x) => h('div', { class: x.done ? (x.ok ? 'ready' : 'skips') : 'busy' }, face(x), h('b', {}, x.name), h('small', {}, x.done ? (x.ok ? '✓ Ready' : 'Sitting out') : 'Recording')))),
          h('p', {}, 'Next: everyone listens to the raps together, one by one.'));
      }
    }
    $('recnote').textContent = waiting ? '' : take.state === 'rec' ? (take.at ? 'Recording. ' + rule : 'Starting your microphone…') : take.state === 'busy' ? 'One moment…' : take.state === 'ready' ? 'Happy with it? You can record as many times as you like.' : 'Take your time. ' + rule + mineOnly;
    const move = isHost() && !r.hurried && p.done && others > 0;
    $('recwait').replaceChildren(...(move ? [mover('Start without them')] : []));
    document.querySelector('.rapping')?.classList.toggle('live', take?.state === 'rec' && !!take.at);
  }
  // ---------- Listening together ----------
  // Rap by rap, for everyone at once. The host moves it along.
  const playNow = (v) => playTake(v, state().rap.lead / 1000 - (state().len / 1000 - secs())).catch(() => {});
  function drawListen() {
    take = null; const r = state().rap; if (lapSeen !== r.lap) { lapSeen = r.lap; voices = new Map(); } const t = r.takes[r.now], v = voices.get(t.n);
    if (v) playNow(v); else stopAll(); // a recording still on its way starts as soon as it's here
    if (sound().state !== 'running') toast('Click anywhere to turn the sound on.');
    const strip = h('div', { class: 'strip', role: 'group', 'aria-label': 'Everyone’s raps' }, ...r.takes.map((x, i) => h('button', { type: 'button', disabled: !isHost(), class: i === r.now ? 'now' : x.heard ? 'heard' : '', title: isHost() ? `Play ${x.name}` : x.name, onclick: () => send({ t: 'play', n: i }) }, face(x), h('b', {}, x.name))));
    const last = r.now + 1 >= r.takes.length, next = last ? (r.takes.length > 1 ? 'On to the vote' : 'Finish') : `Next: ${r.takes[r.now + 1].name}`;
    return screen(strip, h('div', { class: 'show' }, h('div', { class: 'who1' }, face(t, 'huge'), h('h2', {}, t.mine ? `${t.name} (you)` : t.name)), blocks(t.words)),
      h('div', { class: 'row', id: 'moves' }, isHost() && h('button', { type: 'button', class: 'btn big quiet', id: 'encore', onclick: () => send({ t: 'play' }) }, 'Play again'), isHost() && h('button', { type: 'button', class: 'btn big', id: 'movenext', onclick: () => send({ t: 'next' }) }, next)), h('p', { id: 'listennote' }));
  }
  function updateListen() {
    const r = state().rap; $('movenext')?.classList.toggle('hot', r.heard);
    if ($('listennote')) $('listennote').textContent = `Rap ${r.now + 1} of ${r.takes.length}` + (r.heard && !isHost() ? '. Waiting for the host to go on…' : ''); $('listennote')?.classList.toggle('pill', r.heard && !isHost());
  }
  const again = (t) => h('button', { class: 'btn quiet hear', type: 'button', disabled: !voices.has(t.n), onclick: (e) => {
    const b = e.currentTarget, on = b.classList.contains('on'); stopAll(); document.querySelectorAll('.hear').forEach((x) => { x.classList.remove('on'); x.textContent = 'Play'; });
    if (!on) { b.classList.add('on'); b.textContent = 'Stop'; playTake(voices.get(t.n), 0.3, () => { b.classList.remove('on'); b.textContent = 'Play'; }); }
  } }, 'Play');
  function drawVote() {
    stopAll();
    return screen(h('div', { class: 'show' }, h('h2', {}, state().rap.stars ? 'Rate each rap' : 'Which one was best?'), h('span', { class: 'secs' }), h('div', { class: 'cards', id: 'cards' }, ...state().rap.takes.map((t) => h('div', { class: 'card', id: 'take' + t.n }, face(t), h('b', {}, t.name), again(t), h('div', { class: 'pick' })))), h('p', { id: 'votenote' })), h('div', { class: 'row' }, mover('End the vote')));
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
    const slow = state().players.filter((p) => p.online && !p.done).map((p) => p.name); $('votenote').textContent = me()?.done && left ? `Your vote is in. Waiting for ${slow.length < 4 ? slow.join(', ') : slow.length + ' more'}…` : ''; $('votenote').classList.toggle('pill', !!me()?.done && !!left);
  }
  function drawVerdict() {
    stopAll(); const r = state().rap, l = r.takes, won = l.filter((t) => t.won);
    const head = !l.length ? 'Nobody recorded a rap' : l.length === 1 && !won.length ? 'That’s your rap' : !won.length ? 'Nobody voted' : won.length > 1 ? 'It’s a tie!' : `${won[0].name} takes the round!`;
    return screen(h('div', { class: 'show' }, h('h2', {}, head), h('div', { class: 'cards' }, ...l.map((t) => h('div', { class: 'card' + (t.won ? ' chosen' : '') }, face(t), h('b', {}, t.name), again(t),
      l.length > 1 && h('div', { class: 'pick' }, h('small', {}, `${r.stars ? (t.votes ? `${t.avg.toFixed(1)} out of 5` : 'No ratings') : `${t.votes} vote${t.votes === 1 ? '' : 's'}`}, +${t.points}`)))))), h('div', { class: 'row' }, mover(state().round >= r.of ? 'See the final scores' : 'Next round')));
  }
  const draw = { record: drawRecord, listen: drawListen, vote: drawVote, verdict: drawVerdict };

  // ---------- The ball ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  function frame() {
    document.querySelectorAll('.level i').forEach((i) => { i.style.transform = `scaleX(${level()})`; });
    const box = document.querySelector('.blocks'); if (!box) return;
    const all = [...box.querySelectorAll('.bk')], ball = box.querySelector('.ball'), n = all.length;
    // Beats since line one. Negative during the count-in.
    const b = clock ? (sound().currentTime - (sound().outputLatency || 0) - clock.at) / clock.bar * 4 : null;
    const rec = take?.state === 'rec', counting = rec && b !== null && b >= -4 && b < 0;
    if (state().phase === 'record' && $('rechead')) { const w = me()?.done ? (me().ok ? 'Your rap is in!' : 'Sitting this one out') : !rec ? (take?.state === 'ready' ? 'How was that?' : 'Write your rap') : b === null || b < -4 ? 'Get ready' : b < 0 ? String(Math.ceil(-b)) : b < n ? 'Go!' : 'Nice!'; if ($('rechead').textContent !== w) $('rechead').textContent = w; }
    $('rechead')?.classList.toggle('count', counting);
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
    draw, micCheck, beatList, schemeList, paintSchemes, frame, tryBeat, hurry,
    stop: (leaving) => { if (take) { take.live = false; unplug(take); take = null; } stopAll(); if (leaving) closeMic(); },
    quiet: () => { if (trying) { stopAll(); marks(); } },
    has: (phase) => phase in draw,
    voice(m) { if (m.lap !== state()?.rap?.lap) return; if (m.lap !== lapSeen) { lapSeen = m.lap; voices = new Map(); } voices.set(m.n, unpack(m.v)); const s = state(); if (s?.phase === 'listen' && s.rap.takes[s.rap.now].n === m.n && !playing) playNow(voices.get(m.n)); },
    update() { const p = state().phase; if (p === 'record') paintRecord(); else if (p === 'listen') updateListen(); else if (p === 'vote') updateVote(); },
    preload: (id) => { if (id !== 'any') load(id).catch(() => {}); },
    volume() { for (const x of gains) { x.g.gain.cancelScheduledValues(0); x.g.gain.value = x.amount * loud[x.kind](); } },
    note(p) {
      const s = state();
      if (s.phase === 'record') return p.done ? [p.ok ? '✓ Ready' : 'Sitting out', p.ok ? 'good' : ''] : ['Recording…', ''];
      if (s.phase === 'listen') { const i = s.rap.takes.findIndex((t) => t.id === p.id); return i < 0 ? ['', ''] : i === s.rap.now ? ['Playing now', 'good'] : s.rap.takes[i].heard ? ['Played', ''] : ['Coming up', '']; }
      if (s.phase === 'vote') return p.done ? ['Voted', 'good'] : ['', ''];
      if (s.phase === 'verdict' && p.gain) return [`+${p.gain}`, 'good'];
      return ['', ''];
    },
  };
}
