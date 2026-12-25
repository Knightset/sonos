// Spelling Bomb's screen: the bomb in the middle, everyone around it, and an arrow at whoever's turn it is.
const BOMB = `<svg viewBox="0 0 200 200" aria-hidden="true">
<path class="fuse" d="M132 52q14-30 36-22" fill="none" stroke="#c9a36a" stroke-width="7" stroke-linecap="round"/>
<g class="spark"><path d="M170 8l5 13 13-5-7 12 13 6-14 4 5 14-12-8-7 13-2-15-15 2 11-10-11-10 15 0z" fill="#ffc83d"/><circle cx="169" cy="31" r="6" fill="#fff6d8"/></g>
<path d="M112 42l26 14-9 17-26-14z" fill="#4a4a58"/><circle cx="96" cy="116" r="74" fill="#2c2c36"/><circle cx="96" cy="116" r="74" fill="none" stroke="#565666" stroke-width="5"/><path d="M46 96q8-28 34-36" fill="none" stroke="#8c8c9e" stroke-width="9" stroke-linecap="round"/></svg>`;
const BLAST = '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M100 4l18 44 42-28-14 48 50 6-42 28 34 40-50-8-2 52-36-38-36 38-2-52-50 8 34-40-42-28 50-6-14-48 42 28z" fill="#ff4f38"/><path d="M100 48l11 27 26-15-9 29 30 5-26 17 19 24-30-5-2 31-19-23-19 23-2-31-30 5 19-24-26-17 30-5-9-29 26 15z" fill="#ffc83d"/></svg>';
export function spellingBomb({ h, $, send, state, secs, face, sayWord, keySound, beep, sound, volume }) {
  let turnSeen = '', angle = -90, places = new Map(), ticked = 0, sent = 0, waiting = null;
  const mine = () => state().bomb.turn === state().me && state().phase === 'bomb';
  function boomSound() {
    const ac = sound(), v = volume(); if (!v || ac.state !== 'running') return;
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(1800, ac.currentTime); f.frequency.exponentialRampToValueAtTime(90, ac.currentTime + 0.8); g.gain.value = 0.9 * v; s.connect(f).connect(g).connect(ac.destination); s.start();
  }
  // Tells the others what is being typed, at most every 60 ms.
  function share(v) {
    clearTimeout(waiting); const gap = 60 - (performance.now() - sent), go = () => { sent = performance.now(); if (mine()) send({ t: 'type', v }); };
    if (gap <= 0) go(); else waiting = setTimeout(go, gap);
  }
  function draw() {
    turnSeen = ''; places = new Map();
    const bomb = h('button', { type: 'button', class: 'bomb', id: 'bomb', 'aria-label': 'Hear the word again', onclick: () => { send({ t: 'replay' }); $('answer')?.focus(); } }); bomb.innerHTML = BOMB; bomb.append(h('b', { id: 'fusetime' }), h('i', { id: 'gain', 'aria-hidden': 'true' }));
    const blast = h('div', { class: 'blast', id: 'blast', hidden: true }); blast.innerHTML = BLAST;
    const arrow = h('div', { class: 'arrow', id: 'arrow', 'aria-hidden': 'true' }); arrow.innerHTML = '<svg viewBox="0 0 64 100"><path d="M32 5L59 45H43V94H21V45H5z" fill="var(--hot)" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>';
    const again = h('button', { type: 'button', class: 'again', id: 'again', 'aria-label': 'Hear the word again', title: 'Hear the word again', onclick: () => $('bomb').click() });
    again.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 36h20l26-22v72L32 64H12z" fill="currentColor"/><path d="M69 34q14 16 0 32M81 22q26 28 0 56" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>';
    return [h('div', { class: 'play bombing' }, h('div', { class: 'whose', id: 'whose', role: 'status' }), h('p', { class: 'def', id: 'bombdef' }),
      h('div', { class: 'ring', id: 'ring' }, arrow, bomb, blast, again, h('b', { id: 'rightword', hidden: true })),
      h('form', { class: 'answer', id: 'form', onsubmit: (e) => { e.preventDefault(); const v = $('answer').value.trim(); if (v && mine()) { clearTimeout(waiting); send({ t: 'guess', v }); $('answer').select(); } } },
        h('input', { id: 'answer', maxLength: 60, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, enterKeyHint: 'send', 'aria-label': 'Your spelling', oninput: (e) => { keySound(e.target.value.length, e.inputType?.startsWith('delete')); share(e.target.value); const t = seat(state().me)?.querySelector('.typed'); if (t) t.textContent = e.target.value; } }),
        h('div', { class: 'fb', id: 'fb', role: 'status' })))];
  }
  const seat = (id) => places.get(id)?.el;
  function seats() {
    const s = state(), ring = $('ring'), ids = s.bomb.seats, at = Math.max(0, ids.indexOf(s.me)), n = ids.length;
    for (const [id, p] of places) if (!ids.includes(id)) { p.el.remove(); places.delete(id); }
    ring.style.setProperty('--seat', `${Math.max(62, Math.min(120, 1000 / Math.max(8, n)))}px`);
    ids.forEach((id, i) => {
      const p = s.players.find((x) => x.id === id); if (!p) return;
      let q = places.get(id);
      if (!q) { const el = h('div', { class: 'seat' }, face(p), h('b', {}, p.name), h('span', { class: 'hearts' }), h('span', { class: 'typed' })); ring.append(el); places.set(id, q = { el }); }
      // You always sit at the bottom.
      const a = Math.PI / 2 + (i - at) * 2 * Math.PI / n; q.x = 50 + 41 * Math.cos(a); q.y = 50 + 38.5 * Math.sin(a);
      q.el.style.left = q.x + '%'; q.el.style.top = q.y + '%';
      q.el.classList.toggle('turn', id === s.bomb.turn); q.el.classList.toggle('out', p.out); q.el.classList.toggle('off', !p.online);
      const hearts = q.el.querySelector('.hearts'), text = p.out ? 'Out' : p.lives > 5 ? `${p.lives} ♥` : '♥'.repeat(p.lives); if (hearts.textContent !== text) hearts.textContent = text;
      q.el.querySelector('.typed').textContent = id === s.bomb.turn ? (id === s.me && s.phase === 'bomb' ? $('answer').value : s.bomb.typed) : s.bomb.last?.id === id ? s.bomb.last.word : '';
      q.el.querySelector('.typed').classList.toggle('good', s.bomb.last?.id === id && id !== s.bomb.turn);
    });
  }
  function aim() {
    const p = places.get(state()?.bomb?.turn), ring = $('ring'); if (!p || !ring) return;
    const want = Math.atan2((p.y - 50) * ring.clientHeight, (p.x - 50) * ring.clientWidth) * 180 / Math.PI + 90;
    angle += ((want - angle) % 360 + 540) % 360 - 180; // the short way round
    $('arrow').style.transform = `rotate(${angle}deg)`;
    // The arrow floats in the gap between the bomb and the player, as big as the gap allows.
    const dx = (p.x - 50) / 100 * ring.clientWidth, dy = (p.y - 50) / 100 * ring.clientHeight, far = Math.hypot(dx, dy), box = p.el, c = Math.abs(dx) / far, s = Math.abs(dy) / far;
    const edge = Math.min(c ? box.offsetWidth / 2 / c : 1e9, s ? box.offsetHeight / 2 / s : 1e9), bomb = $('bomb').offsetWidth / 2 || 80, below = dy > 0 && s > 0.8;
    const again = $('again'), side = far - edge - bomb < 120; again.classList.toggle('side', side);
    const gap = far - edge - bomb, from = bomb + (below && !side ? 52 : gap < 90 ? 8 : 20), room = far - edge - from - 4, long = Math.max(46, Math.min(112, room)), svg = $('arrow').firstChild;
    svg.style.height = long + 'px'; svg.style.width = long * 0.64 + 'px'; svg.style.left = -long * 0.32 + 'px'; svg.style.top = -(from + long + Math.max(0, Math.min(26, (room - long) / 2))) + 'px';
  }
  function update() {
    const s = state(), key = s.phase + s.round, i = $('answer'), boom = s.phase === 'boom', who = s.players.find((p) => p.id === s.bomb.turn), fresh = key !== turnSeen;
    if (fresh) {
      turnSeen = key; ticked = 0;
      $('form').className = 'answer'; $('fb').className = 'fb'; $('fb').textContent = '';
      const up = $('gain'); up.className = ''; up.textContent = ''; $('rightword').textContent = boom ? s.q.answer : '';
      if (!boom && s.bomb.last?.gain > 0) { up.textContent = `+${s.bomb.last.gain}`; void up.offsetWidth; up.className = 'up'; }
      if (boom) boomSound(); else { i.value = ''; if (mine()) beep([660, 880, 1175], 0.07); sayWord(s.q.media); }
      const w = $('whose'); w.className = 'whose' + (mine() ? ' me' : ''); w.textContent = boom ? 'Boom!' : mine() ? 'Your turn!' : `${who?.name ?? 'Someone'}’s turn`; void w.offsetWidth; w.classList.add('pop');
      document.querySelector('.bombing').classList.toggle('myturn', mine());
      i.readOnly = !mine(); i.placeholder = mine() ? 'Type the word here' : boom ? '' : `${who?.name ?? 'Someone'} is spelling…`;
      if (mine()) i.focus({ preventScroll: true });
      if (boom) i.value = '';
    }
    $('bomb').hidden = $('again').hidden = boom; $('blast').hidden = $('rightword').hidden = !boom; $('form').classList.toggle('waiting', !mine());
    $('bombdef').replaceChildren(...(boom ? [h('span', {}, who?.out ? `${who.name} is out!` : `${who?.name ?? 'They'} lost a life`)] : [h('span', {}, s.q.def ?? 'Listen…'), s.q.n && h('small', {}, `${s.q.n} letters`)].filter(Boolean)));
    seats(); aim();
  }
  function frame() {
    const s = state(), b = $('fusetime'); if (!b || s.phase !== 'bomb') return;
    const left = secs(), n = Math.ceil(left); b.textContent = n;
    const hurry = left < 5; $('bomb').classList.toggle('hurry', hurry); $('bomb').style.setProperty('--shake', hurry ? (5 - left) / 5 : 0);
    if (hurry && n !== ticked && n > 0) { ticked = n; beep([mine() ? 520 : 330], 0.06); }
  }
  addEventListener('resize', () => { if (state()?.bomb) aim(); });
  return {
    draw, update, frame, on: () => !!state()?.bomb,
    typing(v) { const s = state(); if (!s.bomb) return; s.bomb.typed = v; const t = seat(s.bomb.turn)?.querySelector('.typed'); if (t) t.textContent = v; },
    missed(id, lost) {
      const up = $('gain'); if (lost && up) { up.textContent = `\u2212${lost}`; up.className = ''; void up.offsetWidth; up.className = 'up lost'; }
      const e = seat(id); if (!e) return; e.classList.remove('miss'); void e.offsetWidth; e.classList.add('miss'); },
  };
}
