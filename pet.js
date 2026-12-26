// A little pixel pet that lives on the page's divider lines. It walks, sits, naps, watches the pointer,
// and can be picked up and dropped somewhere else. Only you see your own.
//
// Each frame is drawn as text, one letter per pixel, facing right. The eyes are added on top so they can look around.
const PETS = {
  cat: {
    name: 'Cat', speed: 34, coats: [
      { k: '#4a2413', o: '#f6a04d', d: '#d9752b', w: '#fff3e0', p: '#ff9aa8' }, { k: '#17171f', o: '#4b4b5c', d: '#33333f', w: '#d9d9e6', p: '#ff9aa8' }, { k: '#43434f', o: '#f7f5f2', d: '#cfccd6', w: '#ffffff', p: '#ffa8b5' },
      { k: '#39424f', o: '#9fb0c4', d: '#7489a3', w: '#eef3f8', p: '#ffa8b5' }, { k: '#4b3322', o: '#ecd4ac', d: '#8a6243', w: '#fff6e6', p: '#ff9aa8' }, { k: '#5b2150', o: '#ff9ddc', d: '#e667b9', w: '#fff0fa', p: '#ff5d8f' }, { k: '#1d3f6b', o: '#7fc4ff', d: '#4b97e0', w: '#eef8ff', p: '#ff9aa8' }], eyes: [[14, 5], [18, 5]], head: 10,
    top: [
      '.............kk....kk.',
      '.............kok..kok.',
      '.............kopkkpok.',
      '.............kooddook.',
      '............koooddoook',
      '............kooooooook',
      '............kooooooook',
      '............kooooooook',
    ],
    stand: [
      '.kk.........kpowkkwopk',
      'kook........koowwwwook',
      'kdk..kkkkkkkkkooooookk',
      'kok.koodoodoodkkkkkk..',
      '.kokooodoodooooook....',
      '..kkoooooooooooook....',
      '...koowwwwwwoooook....',
    ],
    legs: [
      ['...kok.kok..kok.kok...', '...kwk.kwk..kwk.kwk...', '...kkk.kkk..kkk.kkk...'],
      ['...kokkok....kokkok...', '..kwk..kwk..kwk..kwk..', '..kkk..kkk..kkk..kkk..'],
      ['....kokkok..kokkok....', '....kwkwk....kwkwk....', '....kkkkk....kkkkk....'],
    ],
    sit: [
      '............kpowkkwopk',
      '............koowwwwook',
      '..........kkkkoooookk.',
      '........kkoodokkkkk...',
      '.......koodoooowwk....',
      '......koodooooowwk....',
      '.kkk..koooooookowk....',
      'koodkkooodookokokok...',
      'kkoooookookokwkkwk....',
      '..kkkkkkkkkkkkkkkk....',
    ],
    sleep: [
      '......................', '......................', '......................', '......................', '......................', '......................', '......................', '......................',
      '......................', '......................',
      '..............kk..kk..',
      '.....kkkkkkkk.kokkok..',
      '...kkoodoodookoooooook'.slice(0, 22),
      '..koodoodoodokokkokkok',
      '.koooooooooookoowkwook',
      'kooookkkkkkkkkkoooook.',
      'koddooooooooowwkkkkk..',
      '.kkkkkkkkkkkkkkk......',
    ],
  },
  crab: {
    name: 'Crab', speed: 46, sideways: true, coats: [
      { k: '#7d1d14', o: '#f0503c', d: '#c93a27', w: '#fff1ea', p: '#ff9b85' }, { k: '#123a66', o: '#3f92ee', d: '#2a6fc2', w: '#eef7ff', p: '#8fc6ff' }, { k: '#1d5130', o: '#52c878', d: '#349a57', w: '#f0fff4', p: '#a5ecba' },
      { k: '#7a4a05', o: '#ffc23d', d: '#dd9716', w: '#fffaea', p: '#ffe08f' }, { k: '#43206e', o: '#a774f0', d: '#8150c9', w: '#f8f2ff', p: '#d3b5ff' }, { k: '#7a1f55', o: '#ff7ec0', d: '#dd539b', w: '#fff0f8', p: '#ffbfe0' }, { k: '#1b1b24', o: '#5a5a6e', d: '#3f3f4f', w: '#f2f2f8', p: '#8c8ca3' }], eyes: [[7, 2], [13, 2]],
    top: [
      'oo.oo............oo.oo',
      'ookoo.kkkk..kkkk.ookoo',
      'ooooo.wwww..wwww.ooooo',
      '.ooo..wwww..wwww..ooo.',
      '..oo..wwww..wwww..oo..',
      '..oo...oo....oo...oo..',
      '...oo..oo....oo..oo...',
    ],
    stand: [
      '....oooooooooooooo....',
      '...oopooooooooopooo...',
      '..oooooooooooooooooo..',
      '..ooooookkkkkkoooooo..',
      '..ooooooowwwwooooooo..',
      '...dooooooooooooood...',
      '....dddddddddddddd....',
    ],
    legs: [
      ['..dd.dd........dd.dd..', '.dd..dd........dd..dd.', '.d...d..........d...d.'],
      ['..dd.dd........dd.dd..', '.dd.dd..........dd..dd', 'dd..d............d...d'],
      ['...dd.dd......dd.dd...', '..dd..dd......dd..dd..', '..d....d......d....d..'],
    ],
  },
  axolotl: {
    name: 'Axolotl', speed: 24, coats: [
      { k: '#7a2d52', o: '#ffb7cf', d: '#f58db4', w: '#ffe3ec', p: '#e8487f' }, { k: '#6a4a10', o: '#ffe08a', d: '#f2bf4b', w: '#fff7dc', p: '#ff8a5c' }, { k: '#1d1d2b', o: '#5b5878', d: '#43405e', w: '#8f8bb0', p: '#a05cff' },
      { k: '#1c4a63', o: '#9be4f5', d: '#5fbfdc', w: '#e6fbff', p: '#3f86ff' }, { k: '#25543a', o: '#a8ebb8', d: '#6fcb8a', w: '#eafff0', p: '#ff7a9c' }, { k: '#4a2d78', o: '#d0b3ff', d: '#a986ec', w: '#f3eaff', p: '#ff5dc8' }, { k: '#5c5c6b', o: '#ffffff', d: '#dcdce6', w: '#ffffff', p: '#ff6f91' }], eyes: [[12, 6], [17, 6]], round: true,
    top: [
      '......................', '......................',
      '..........pp......pp..',
      '.........p.pp....pp.p.',
      '..........ppkkkkkkpp..',
      '.........p.koooooook.p',
      '..........koooooooook.',
      '.........pkoooooooookp',
    ],
    stand: [
      '..........koooooooook.',
      '.kk......pkdokkkkkodkp',
      'kook.......koowwwwook.',
      'kdook.kkkkkkkkkkkkkk..',
      '.kdookoooooooooook....',
      '..kdoooodoodoooook....',
      '...kkoowwwwwwwoook....',
    ],
    legs: [
      ['.....kokkkkkkkkok.....', '.....kok......kok.....', '.....kk.......kk......'],
      ['....kokkkkkkkkkkok....', '...kok..........kok...', '...kk............kk...'],
      ['......kokkkkkkok......', '......kok....kok......', '.......kk.....kk......'],
    ],
  },
};
const W = 22, H = 18, PX = 3, SPACE = 4;
for (const p of Object.values(PETS)) p.colors = p.coats[0];

export function startPet({ h, $, store }) {
  let kind = store.get('pet', 'cat');
  // Each kind of pet remembers its own color.
  const coat = store.get('coats', {}), dress = (id) => { const p = PETS[id]; p.colors = p.coats[(((coat[id] ?? 0) % p.coats.length) + p.coats.length) % p.coats.length]; };
  Object.keys(PETS).forEach(dress);
  const el = h('canvas', { id: 'pet', width: W * PX, height: H * PX, role: 'img', hidden: true }), ctx = el.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  // The Zs that float up from its head while it sleeps.
  const zzz = h('div', { class: 'zzz', hidden: true, 'aria-hidden': 'true' }, h('i', {}, 'z'), h('i', {}, 'z'), h('i', {}, 'Z'));
  document.body.append(el, zzz);
  const pointer = { x: -1, y: -1, at: 0 };
  // `y` is where its feet are. `on` is the line it stands on.
  const pet = { x: 0, y: 0, vy: 0, dir: 1, mode: 'sit', until: 0, on: null, seed: 0, held: null, squash: 0, blink: 0, love: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function draw(c, p, { legs = 0, pose = 'stand', look = [0, 0], blink = false, dir = 1, bob = 0, px = PX, lift = false } = {}) {
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    if (dir < 0) { g.translate(c.width, 0); g.scale(-1, 1); }
    let rows = pose === 'sleep' && p.sleep ? p.sleep : pose === 'sit' && p.sit ? [...p.top, ...p.sit] : [...p.top, ...p.stand, ...p.legs[lift ? 1 : legs]];
    const squat = (pose === 'sit' && !p.sit) || (pose === 'sleep' && !p.sleep) ? 2 : 0;
    rows = squat ? rows.slice(0, rows.length - squat) : rows;
    const put = (x, y, w, q, color) => { g.fillStyle = color; g.fillRect(x * px, y * px, w * px, q * px); };
    const top = H - rows.length;
    // The cat's whole head nods, mouth included (the lower face shares its rows with the tail, which stays put).
    // The axolotl has no room under its chin, so only the top of its head and its gills move.
    const nods = (x, y) => bob && (y < p.top.length || (y < p.head && x > 8)) ? 1 : 0;
    rows.forEach((r, y) => { for (let x = 0; x < W; x++) { const k = p.colors[r[x]]; if (k) put(x, y + top + nods(x, y), 1, 1, k); } });
    if (pose === 'sleep' && p.sleep) return;
    const shut = blink || pose === 'sleep', off = top + (bob && !p.round ? 1 : 0);
    // Every pet's eyes start in the middle of a 4 by 4 patch of face with nothing else on it, so a glance of one pixel
    // in any direction can't reach the mouth or the outline. A round head has no corners to look into.
    for (const [x, y] of p.eyes) {
      const ex = x + (p.round && look[1] < 0 ? 0 : look[0] * dir), ey = y + off + (p.round && bob ? Math.max(0, look[1]) : look[1]);
      if (shut) put(x, y + off + 1, 2, 1, p.colors.k); else { put(ex, ey, 2, 2, '#1c1016'); put(ex + (dir < 0 ? 1 : 0), ey, 1, 1, '#fff'); }
    }
  }

  // ---------- Where it can stand ----------
  const LINES = [['header', 'bottom'], ['.who', 'bottom'], ['.rooms', 'top'], ['footer', 'top'], ['#people', 'top'], ['#stage', 'top'], ['#chat', 'top'], ['.tabs', 'top'], ['.invite', 'top'], ['.set', 'bottom'], ['.go', 'top'], ['.answer input', 'top'], ['#chatform input', 'top'], ['.pic', 'top']];
  const FLOOR = { e: document.documentElement, floor: true };
  const box = (l) => { if (l.floor) return { a: 0, b: innerWidth, y: innerHeight }; const r = l.e.getBoundingClientRect(); return r.width > 90 && r.height ? { a: r.left, b: r.right, y: r[l.side] } : null; };
  const lines = () => LINES.flatMap(([q, side]) => [...document.querySelectorAll(q)].map((e) => ({ e, side }))).filter((l) => { const r = box(l); return r && r.y > 30 && r.y < innerHeight - 6; }).concat(FLOOR);
  // The parts of a line it can use: wherever its body wouldn't cover a button in the top bar or in the row under it on the front page.
  let bar = [], barAt = 0;
  function gaps(r) {
    const now = performance.now();
    if (now - barAt > 200) {
      barAt = now;
      bar = [...document.querySelectorAll('header>:not(#headroom),#headroom>*,.who button,.who input,.who label,.reactbar')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
    }
    const wide = W * PX, tall = H * PX, near = bar.filter((b) => b.bottom > r.y - tall + 4 && b.top < r.y && b.right > r.a && b.left < r.b).sort((x, y) => x.left - y.left);
    const out = []; let from = r.a - 4;
    for (const b of [...near, { left: r.b + 4 + SPACE, right: 0 }]) { if (b.left - SPACE - from >= wide) out.push([from, b.left - SPACE - wide]); from = Math.max(from, b.right + SPACE); }
    return out;
  }
  const inside = (spots, x, slack = 0) => spots.find(([lo, hi]) => x >= lo - slack && x <= hi + slack);
  const home = () => ({ e: document.querySelector('header'), side: 'bottom' });
  function land(line) { pet.on = line; pet.vy = 0; pet.squash = 1; choose('sit', rnd(1, 2.5)); }
  function choose(mode, secs) { pet.mode = mode; pet.until = performance.now() + secs * 1000; if (mode === 'walk') pet.dir = Math.random() < 0.5 ? -1 : 1; }
  function next() {
    const r = Math.random();
    if (calm.matches) return choose('sit', 30);
    if (pet.mode === 'sleep') return choose('sit', rnd(1, 3));
    if (r < 0.5) choose('walk', rnd(1.5, 6)); else if (r < 0.88) choose('sit', rnd(2, 7)); else choose('sleep', rnd(8, 18));
  }

  // ---------- Every frame ----------
  let before = performance.now(), shown = '';
  function step(now) {
    requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - before) / 1000), p = PETS[kind]; before = now;
    if (!p) return;
    const wide = W * PX, tall = H * PX;
    if (pet.held) { pet.x = pointer.x - wide / 2; pet.y = pointer.y + tall * 0.55; } else if (pet.on) {
      const r = pet.on.e.isConnected && box(pet.on);
      if (!r || r.y < 24 || (r.y > innerHeight + 2 && !pet.on.floor)) { pet.on = null; if (!r || r.y < 24) { pet.y = Math.max(pet.y, 0); } } else {
        pet.y = r.y; const spots = gaps(r), spot = inside(spots, pet.x, 1);
        // No room left between the buttons, so it hops down and comes back up when there is.
        if (!spots.length) { pet.away ||= pet.on.e.matches('header'); pet.on = null; pet.y += 2; } else if (!spot) {
          // The buttons moved. It jumps to the closest free spot.
          const off = ([lo, hi]) => Math.max(lo - pet.x, pet.x - hi), [lo, hi] = spots.sort((a, b) => off(a) - off(b))[0];
          pet.x = Math.max(lo, Math.min(hi, pet.x)); pet.squash = 1;
        } else {
          const [lo, hi] = spot;
          if (pet.mode === 'walk') { pet.x += pet.dir * p.speed * dt; if (pet.x <= lo) pet.dir = 1; if (pet.x >= hi) pet.dir = -1; }
          pet.x = Math.max(lo, Math.min(hi, pet.x));
        }
        if (now > pet.until) next();
      }
    } else {
      // Falling until there is a line underneath. The bottom of the window catches it if nothing else does.
      const was = pet.y; pet.vy = Math.min(1500, pet.vy + 2200 * dt); pet.y += pet.vy * dt;
      const hit = lines().map((l) => [l, box(l)]).filter(([, r]) => r.y >= was - 1 && r.y <= pet.y && inside(gaps(r), pet.x, r.y >= innerHeight ? 1e4 : 24)).sort((a, b) => a[1].y - b[1].y)[0];
      if (hit) { pet.y = hit[1].y; land(hit[0]); } else if (pet.y > innerHeight + tall) { pet.y = -10; pet.vy = 0; pet.x = Math.max(8, Math.min(innerWidth - wide - 8, pet.x)); }
    }
    if (pet.away && pet.on && !pet.held && pet.mode !== 'sleep') {
      const r = box(home()), spots = r && r.y >= 24 ? gaps(r) : [];
      if (spots.length) { const [lo, hi] = spots.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; pet.away = false; pet.x = rnd(lo, hi); pet.y = r.y; land(home()); }
    }
    // It watches the pointer while it moves, and otherwise looks out at you.
    const awake = now - pointer.at < 4000, dx = pointer.x - (pet.x + wide / 2), dy = pointer.y - (pet.y - tall * 0.6), far = Math.hypot(dx, dy) > 24;
    const look = pet.held || !awake || !far ? [0, 0] : [Math.abs(dx) > 30 ? Math.sign(dx) : 0, Math.abs(dy) > 45 ? Math.sign(dy) : 0];
    if (pet.mode === 'sit' && awake && Math.abs(dx) > 40 && !p.sideways) pet.dir = Math.sign(dx);
    if (now > pet.blink + 160) pet.blink = now + rnd(1800, 5200);
    const blink = now > pet.blink, walking = pet.mode === 'walk' && pet.on, legs = walking ? [0, 1, 0, 2][Math.floor(now / 130) % 4] : 0;
    const pose = pet.held || !pet.on ? 'stand' : pet.mode === 'sit' ? 'sit' : pet.mode === 'sleep' ? 'sleep' : 'stand', dir = p.sideways ? 1 : pet.dir;
    const lift = pet.held ? Math.floor(now / 140) % 2 === 0 : false, bob = walking ? legs === 0 : pose !== 'stand' && Math.floor(now / 900) % 2 === 0;
    const key = [kind, legs, pose, look, blink, dir, bob, lift].join();
    if (key !== shown) { shown = key; draw(el, p, { legs, pose, look, blink, dir, bob, lift }); }
    const asleep = pose === 'sleep'; if (zzz.hidden === asleep) zzz.hidden = !asleep;
    if (asleep) { zzz.style.setProperty('--way', dir); zzz.style.transform = `translate(${Math.round(pet.x + wide / 2 + (p.sideways ? 16 : dir * 22))}px,${Math.round(pet.y - (p.sleep ? 30 : 46))}px)`; }
    pet.squash = Math.max(0, pet.squash - dt * 5);
    el.style.transform = `translate(${Math.round(pet.x)}px,${Math.round(pet.y - tall)}px) scaleY(${(1 - 0.22 * Math.sin(pet.squash * Math.PI)).toFixed(3)})`;
  }

  // ---------- Picking it up ----------
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); if (pet.held) pet.held.moved ||= Math.hypot(e.clientX - pet.held.x, e.clientY - pet.held.y) > 5; }, { passive: true });
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); pointer.x = e.clientX; pointer.y = e.clientY; pet.held = { x: e.clientX, y: e.clientY, moved: false }; pet.on = null; pet.away = false; el.classList.add('held'); });
  const drop = () => { if (!pet.held) return; pet.held = null; pet.vy = 0; pet.mode = 'sit'; el.classList.remove('held'); };
  // It likes to stand on the top bar. A plain click goes through it to whatever button is behind.
  el.addEventListener('pointerup', (e) => {
    const tap = pet.held && !pet.held.moved; drop(); if (!tap) return;
    el.style.pointerEvents = 'none'; const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('button,a,select,input'); el.style.pointerEvents = '';
    if (under) { under.focus?.(); under.click(); }
  }); el.addEventListener('pointercancel', drop);

  // ---------- Choosing one ----------
  const menu = $('petmenu'), btn = $('petbtn');
  function icon(c, id) { if (PETS[id]) draw(c, PETS[id], { px: c.width / W }); else c.getContext('2d').clearRect(0, 0, c.width, c.height); }
  function set(id) {
    const had = !!PETS[kind]; kind = id; store.set('pet', id); el.hidden = !PETS[id]; shown = ''; zzz.hidden = true;
    el.setAttribute('aria-label', PETS[id] ? `Your pet ${PETS[id].name.toLowerCase()}. Drag to move it` : '');
    if (PETS[id] && !had) { const r = home().e.getBoundingClientRect(); pet.x = innerWidth * rnd(0.3, 0.55); pet.y = r.bottom; land(home()); }
    icon($('peticon'), PETS[id] ? id : 'none'); btn.classList.toggle('none', !PETS[id]);
    menu.querySelectorAll('.pick').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === id)));
  }
  const open = (on) => { menu.hidden = !on; if (on) { const r = btn.getBoundingClientRect(); menu.style.top = r.bottom + 10 + 'px'; menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)) + 'px'; } btn.setAttribute('aria-expanded', String(on)); };
  menu.append(...[...Object.entries(PETS).map(([id, p]) => [id, p.name]), ['none', 'No pet']].map(([id, name]) => {
    const c = h('canvas', { width: W * 3, height: H * 3, 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'pick', role: 'radio', onclick: () => { set(id); open(false); } }, c, name); b.dataset.id = id; icon(c, id);
    if (!PETS[id]) return h('div', { class: 'petcard' }, b);
    const turn = (by) => { coat[id] = ((coat[id] ?? 0) + by + PETS[id].coats.length) % PETS[id].coats.length; store.set('coats', coat); dress(id); icon(c, id); set(id); };
    const arrow = (by, label, d) => { const a = h('button', { type: 'button', class: 'turn', 'aria-label': `${label} color for the ${name.toLowerCase()}`, title: `${label} color`, onclick: () => turn(by) }); a.innerHTML = `<svg viewBox="0 0 12 20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return a; };
    return h('div', { class: 'petcard' }, arrow(-1, 'Previous', 'M9 3L3 10l6 7'), b, arrow(1, 'Next', 'M3 3l6 7-6 7'));
  }));
  btn.onclick = (e) => { e.stopPropagation(); open(menu.hidden); };
  addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('#petbox,#petmenu')) open(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  $('peticon').width = W * 2; $('peticon').height = H * 2;
  const first = PETS[kind] ? kind : 'none'; kind = 'none'; set(first);
  requestAnimationFrame(step);
}
