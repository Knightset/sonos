// Multiplayer without a server, for GitHub Pages and other plain file hosts.
// The browser of whoever creates a room runs the game (shared/engine.js). Friends connect straight to that
// browser over WebRTC. PeerJS's free service is only used to find each other by room code.
// PeerSocket looks like a WebSocket to app.js: the same messages go in and come out.
const PREFIX = 'sonos-party-', SLOTS = 10, QUIET = 25000;
const CODE = /^[A-Z]{6}$/;
const opts = window.SONOS_PEER ?? {};

let lib;
const loadPeer = () => lib ??= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(Error('peerjs')); }; document.head.append(s);
});
const newPeer = async (id) => { await loadPeer(); return id ? new window.Peer(id, opts) : new window.Peer(opts); };
const newCode = () => { const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; return Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => abc[n % abc.length]).join(''); };
// Other players see this id. The token behind it never leaves its owner and the host's browser.
const idFor = async (code, token) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code + ':' + token)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- Pictures and songs. The host checks that one loads before the question is asked.
const seen = new Map();
const image = (src) => new Promise((ok, no) => {
  const i = new Image(), t = setTimeout(() => { i.src = ''; no(Error('slow')); }, 8000);
  i.onload = () => { clearTimeout(t); ok(src); }; i.onerror = () => { clearTimeout(t); no(Error('picture')); }; i.src = src;
});
let calls = 0;
const deezer = (id) => new Promise((ok, no) => {
  // The address of a preview changes every day, so it is looked up each time.
  const name = 'dz' + ++calls, s = document.createElement('script'), done = () => { clearTimeout(t); delete window[name]; s.remove(); };
  const t = setTimeout(() => { done(); window[name] = () => {}; no(Error('slow')); }, 8000);
  window[name] = (r) => { done(); let u; try { u = new URL(r.preview); } catch { /* none */ } if (u?.protocol === 'https:' && u.hostname.endsWith('.dzcdn.net')) ok(u.href); else no(Error('no preview')); };
  s.onerror = () => { done(); no(Error('deezer')); };
  s.src = `https://api.deezer.com/track/${id}?output=jsonp&callback=${name}`; document.head.append(s);
});
// Your own pictures: anything in the repository's my-pictures folder joins the quiz. See the note in that folder.
async function mine(into) {
  const { CATEGORIES } = await import('./shared/settings.js'); const { person } = await import('./shared/names.js');
  const at = window.SONOS_REPO ?? (location.hostname.endsWith('.github.io') ? `${location.hostname.split('.')[0]}/${location.pathname.split('/')[1] || location.hostname}` : null);
  if (!at) return;
  const list = async (dir) => { const r = await fetch(`https://api.github.com/repos/${at}/contents/${dir}`); return r.ok ? r.json() : []; };
  const byName = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [v.toLowerCase(), k])), groups = new Map();
  const ask = { people: 'Who is this famous person?', movies: 'What movie is this from?', games: 'What game is this from?', animation: 'What is this from?', heroes: 'Who is this character?', brands: 'What brand is this?', animals: 'What animal is this?', food: 'What food is this?', landmarks: 'What landmark is this?', cars: 'What car is this?' };
  for (const d of await list('my-pictures')) {
    const cat = byName[d.name.toLowerCase()];
    if (d.type !== 'dir' || !cat) continue;
    for (const f of await list(`my-pictures/${encodeURIComponent(d.name)}`)) {
      if (!/\.(jpe?g|png|webp)$/i.test(f.name)) continue;
      const answers = f.name.replace(/\.\w+$/, '').replace(/ \(\d+\)$/, '').split(';').map((x) => x.trim()).filter(Boolean), key = cat + '|' + answers[0]?.toLowerCase();
      if (!answers.length) continue;
      if (!groups.has(key)) { const who = cat === 'people' ? person(answers) : { diff: 2, answers }; groups.set(key, [cat, who.diff, ask[cat] ?? 'What is this?', who.answers, { pics: [] }]); }
      groups.get(key)[4].pics.push([f.path.split('/').map(encodeURIComponent).join('/'), 'your own collection', null]);
    }
  }
  into.push(...groups.values());
}
function photo(src) {
  if (/^deezer:\d+$/.test(src)) return deezer(src.slice(7));
  if (!seen.has(src)) { const p = image(src); seen.set(src, p); p.catch(() => seen.delete(src)); }
  return seen.get(src);
}

export class PeerSocket {
  readyState = 0;
  constructor() { this.start(); }
  async start() {
    try {
      this.peer = await newPeer();
      this.peer.on('open', () => { if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); } });
      this.peer.on('error', (e) => this.trouble(e));
      this.peer.on('disconnected', () => { if (!this.peer.destroyed && this.readyState === 1) setTimeout(() => { if (!this.peer.destroyed && this.peer.disconnected) this.peer.reconnect(); }, 2000); });
    } catch { this.fail(); }
  }
  trouble(e) {
    if (e.type === 'peer-unavailable') {
      const id = String(e.message).split(' ').pop();
      this.asks?.get(id)?.();
      if (id === PREFIX + this.want) this.missed();
    } else if (this.readyState === 0) this.fail();
  }
  // Start over: app.js makes a new socket and joins the same room again.
  fail() {
    if (this.readyState === 3) return;
    this.readyState = 3; clearInterval(this.beat); clearTimeout(this.wait); try { this.peer?.destroy(); } catch { /* gone */ }
    this.onclose?.();
  }
  out(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
  send(raw) {
    const m = JSON.parse(raw);
    if (m.t === 'rooms') return void this.look();
    if (m.t === 'create') return void this.host(m);
    if (m.t === 'join') return void this.join(m);
    if (this.room) {
      if (m.t === 'leave') return this.shut();
      this.room.handle(this.me, m);
    } else if (this.line?.open) { this.line.send(raw); if (m.t === 'leave') this.hangUp(); }
  }

  // ---- Joining a friend's room
  join(m) {
    const code = String(m.code ?? '').toUpperCase();
    if (this.room) this.shut();
    this.hangUp();
    if (!CODE.test(code)) return this.out({ t: 'error', v: 'Room codes are six letters.', home: true });
    this.want = code; this.ask = m; this.tries ??= 0;
    const line = this.line = this.peer.connect(PREFIX + code, { reliable: true });
    clearTimeout(this.wait);
    this.wait = setTimeout(() => { if (this.line === line && !line.open) { this.hangUp(); this.out({ t: 'error', v: 'Could not connect to that room. Some school and work networks block it, so try another Wi-Fi or mobile data.', home: true }); } }, 20000);
    line.on('open', () => {
      if (this.line !== line) return line.close();
      clearTimeout(this.wait); this.tries = 0; this.heard = Date.now(); this.want = null;
      line.send(JSON.stringify(m));
      clearInterval(this.beat);
      this.beat = setInterval(() => { if (Date.now() - this.heard > QUIET) return this.fail(); line.send('{"t":"ping"}'); }, 5000);
    });
    line.on('data', (d) => {
      if (this.line !== line || typeof d !== 'string') return;
      this.heard = Date.now();
      if (d === '{"t":"ping"}') return;
      let x; try { x = JSON.parse(d); } catch { return; }
      if (x.t === 'closed') { this.hangUp(); return this.out({ t: 'error', v: 'The person who made this room left, so it closed.', home: true }); }
      if (x.t === 'kicked' || (x.t === 'error' && x.home)) this.hangUp();
      this.onmessage?.({ data: d });
    });
    line.on('close', () => { if (this.line === line && this.readyState === 1) this.fail(); });
    line.on('error', () => {});
  }
  missed() {
    // The host's connection may only be down for a moment.
    if (this.ask?.again && this.tries++ < 4) return void setTimeout(() => { if (this.want) this.join(this.ask); }, 2500);
    this.hangUp(); this.out({ t: 'error', v: 'No room has that code. It may have closed.', home: true });
  }
  hangUp() {
    clearInterval(this.beat); clearTimeout(this.wait); this.want = null;
    const l = this.line; this.line = null; if (l) setTimeout(() => l.close(), 300);
  }

  // ---- Running a room
  async host(m) {
    if (this.making || this.room) return;
    this.making = true;
    let peer, code, Room;
    try {
      ({ Room } = await import('./shared/engine.js'));
      for (let i = 0; i < 4 && !peer; i++) {
        code = newCode(); const p = await newPeer(PREFIX + code);
        peer = await new Promise((ok) => { p.on('open', () => ok(p)); p.on('error', () => ok(null)); setTimeout(() => ok(null), 10000); });
        if (!peer) p.destroy();
      }
    } catch { peer = null; }
    this.making = false;
    if (!peer) return this.out({ t: 'error', v: 'The room could not be created. Check your connection and try again.', home: true });
    const lines = this.lines = new Map();
    this.door = peer; this.me = await idFor(code, m.token);
    const extra = []; mine(extra).catch(() => {});
    const room = this.room = new Room({ code, game: m.game, photo, direct: true, extra, onEmpty: () => {}, send: (id, x) => {
      const raw = JSON.stringify(x);
      if (id === this.me) return queueMicrotask(() => { if (this.room === room) { this.onmessage?.({ data: raw }); this.list(); } });
      const l = lines.get(id); if (l?.open) { l.send(raw); if (x.t === 'kicked') { lines.delete(id); setTimeout(() => l.close(), 500); } }
    } });
    peer.on('error', () => {});
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
    peer.on('connection', (l) => this.guest(room, lines, l));
    this.pulse = setInterval(() => { for (const [id, l] of lines) { if (Date.now() - l.heard > QUIET) { lines.delete(id); l.close(); room.drop(id); } else if (l.open) l.send('{"t":"ping"}'); } }, 5000);
    room.join(this.me, m.name, m.face);
  }
  guest(room, lines, l) {
    let id = null, tokens = 30, last = Date.now();
    l.heard = Date.now();
    const gone = () => { if (id && lines.get(id) === l) { lines.delete(id); if (this.room === room) room.drop(id); } };
    l.on('close', gone); l.on('error', gone);
    l.on('data', async (d) => {
      if (this.room !== room || typeof d !== 'string' || d.length > 12e6) return;
      const now = l.heard = Date.now();
      if (d === '{"t":"ping"}') return;
      tokens = Math.min(60, tokens + (now - last) / 40); last = now;
      if (tokens-- < 1) return;
      let m; try { m = JSON.parse(d); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'join') {
        if (id || typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 80) return;
        const who = await idFor(room.code, m.token), before = lines.get(who);
        const refuse = (v) => { l.send(JSON.stringify({ t: 'error', v, home: true })); setTimeout(() => l.close(), 500); };
        if (who === this.me) return refuse('You are already in this room.');
        lines.set(who, l);
        const problem = room.join(who, m.name, m.face);
        if (problem) { if (before) lines.set(who, before); else lines.delete(who); return refuse(problem); }
        id = who;
        if (before && before !== l) before.close();
      } else if (id && lines.get(id) === l) { room.handle(id, m); if (m.t === 'leave') lines.delete(id); }
    });
  }
  get guests() { return this.room ? [...this.lines.values()].filter((l) => l.open).length : 0; }
  shut() {
    const { room, lines, door } = this; if (!room) return;
    this.room = null; clearInterval(this.pulse); this.unlist();
    for (const l of lines.values()) if (l.open) l.send('{"t":"closed"}');
    room.close(); setTimeout(() => door.destroy(), 600);
  }

  // ---- Public rooms. A public room also answers at one of a few fixed addresses, and the front page asks each of them.
  async list() {
    if (!this.room?.s.pub) return this.unlist();
    if (this.sign || this.signing) return;
    this.signing = true; const room = this.room;
    for (const i of Array.from({ length: SLOTS }, (_, n) => n).sort(() => Math.random() - 0.5)) {
      const p = await newPeer(PREFIX + 'public-' + i);
      if (await new Promise((ok) => { p.on('open', () => ok(true)); p.on('error', () => ok(false)); setTimeout(() => ok(false), 6000); })) {
        p.on('connection', (l) => l.on('open', () => { const r = this.room; if (r) l.send(JSON.stringify({ code: r.code, game: r.game, host: r.players.get(r.host)?.name ?? '', n: r.humans().length, max: r.s.max, playing: r.phase !== 'lobby' })); setTimeout(() => l.close(), 1500); }));
        this.sign = p; break;
      }
      p.destroy();
    }
    this.signing = false;
    if (this.room !== room || !room.s.pub) this.unlist();
  }
  unlist() { this.sign?.destroy(); this.sign = null; }
  look() {
    if (this.looking || this.room || this.line || Date.now() - (this.looked ?? 0) < 12000) return;
    this.looking = true; this.looked = Date.now(); this.asks = new Map();
    const found = [];
    Promise.all(Array.from({ length: SLOTS }, (_, i) => new Promise((ok) => {
      const id = PREFIX + 'public-' + i, l = this.peer.connect(id), t = setTimeout(() => { l?.close(); ok(); }, 9000), end = () => { clearTimeout(t); ok(); };
      this.asks.set(id, end);
      l?.on('data', (d) => {
        try { const r = JSON.parse(d); if (CODE.test(r.code) && ['quiz', 'bee', 'rap'].includes(r.game)) found.push({ code: r.code, game: r.game, host: String(r.host).slice(0, 18), n: +r.n || 1, max: +r.max || 1, playing: !!r.playing }); this.out({ t: 'rooms', v: found.filter((x) => x.n < x.max) }); } catch { /* skip */ }
        end(); setTimeout(() => l.close(), 200);
      });
    }))).then(() => { this.looking = false; this.asks = null; this.out({ t: 'rooms', v: found.filter((r) => r.n < r.max) }); });
  }
}
