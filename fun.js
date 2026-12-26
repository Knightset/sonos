// Emoji reactions next to player names, and the GIF menu in the chat.
import { EMOJI } from './shared/emoji.js';

const OURS = ['cat-lol', 'crab-rave', 'axolotl-hi', 'cat-nope', 'crab-gg', 'axolotl-wow', 'cat-party', 'crab-mad', 'axolotl-sad', 'cat-sleepy', 'crab-ez', 'axolotl-love', 'cat-bruh', 'crab-letsgo', 'axolotl-oof', 'cat-sus', 'crab-run', 'axolotl-yay'];
export function funStuff({ h, $, send, toast, state, store }) {
  // ---------- Reactions ----------
  const shown = new Map(); // the last reaction of each player, for a few seconds
  const tray = h('div', { class: 'tray', role: 'menu', 'aria-label': 'React', hidden: true }, ...EMOJI.map((v) => h('button', { type: 'button', role: 'menuitem', 'aria-label': `React with ${v}`, onclick: () => send({ t: 'react', v }) }, v)));
  document.body.append(tray);
  const place = (b, box, up) => { const r = b.getBoundingClientRect(), w = box.offsetWidth, q = box.offsetHeight; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 20)) + 'px'; box.style.top = (up || r.bottom + q + 8 > innerHeight ? Math.max(8, r.top - q - 8) : r.bottom + 8) + 'px'; };
  const reactButton = () => {
    const b = h('button', { type: 'button', class: 'reactbtn', title: 'React', 'aria-label': 'React with an emoji', 'aria-haspopup': 'true', onclick: (e) => { e.stopPropagation(); tray.hidden = !tray.hidden; if (!tray.hidden) place(b, tray); } });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="13" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.2" cy="11.5" r="1.3" fill="currentColor"/><circle cx="13.8" cy="11.5" r="1.3" fill="currentColor"/><path d="M7.5 15.5q3.5 3.6 7 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 1v7M16.5 4.5h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    return b;
  };
  const button = reactButton();
  addEventListener('pointerdown', (e) => { if (!tray.hidden && !e.target.closest('.tray,.reactbtn')) tray.hidden = true; if (!menu.hidden && !e.target.closest('.gifmenu,#gifbtn')) open(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { tray.hidden = true; open(false); } });
  addEventListener('scroll', () => { tray.hidden = true; }, { passive: true });
  const badge = (id) => { const r = shown.get(id); return r ? h('span', { class: 'react', 'aria-hidden': 'true' }, r.v) : null; };
  function react({ id, v }) {
    clearTimeout(shown.get(id)?.off);
    shown.set(id, { v, off: setTimeout(() => { shown.delete(id); document.querySelector(`.pl[data-id="${CSS.escape(id)}"] .react`)?.remove(); }, 3500) });
    const li = document.querySelector(`.pl[data-id="${CSS.escape(id)}"]`);
    if (li) { li.querySelector('.react')?.remove(); li.querySelector('.nm')?.append(badge(id)); }
    // It also floats up from that player's picture, wherever it is on the screen.
    for (const dot of document.querySelectorAll(`.dot[data-who="${CSS.escape(id)}"]`)) {
      const r = dot.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
      const e = h('span', { class: 'float', 'aria-hidden': 'true', style: `left:${r.left + r.width * (0.3 + Math.random() * 0.4)}px;top:${r.top + r.height * 0.3}px;--lean:${Math.round(Math.random() * 40 - 20)}px` }, v);
      document.body.append(e); setTimeout(() => e.remove(), 1700);
    }
  }

  // ---------- GIFs ----------
  // Search works like the GIF tab in Discord: topics and favorites first, then results that keep loading as you scroll.
  // With a GIPHY key in config.js they come from GIPHY, kept to its G rating. A free GIPHY key allows 100 searches an hour for
  // everyone together, so when those run out gifs.so, which needs no key, takes over until the hour is up. KLIPY works too.
  const GIPHY = (window.SONOS_GIPHY || '').trim(); let rest = 0;
  const from = () => GIPHY && Date.now() > rest ? 'giphy' : KEY ? 'klipy' : 'gifs.so', credit = () => ({ giphy: 'Powered By GIPHY', klipy: 'Powered by KLIPY', 'gifs.so': 'GIFs from gifs.so' })[from()];
  const KEY = window.SONOS_KLIPY || '', grid = h('div', { class: 'gifs' }), note = h('p', { class: 'gifnote' }), title = h('b'), ad = h('a', { class: 'gifad', target: '_blank', rel: 'noopener sponsored', hidden: true });
  const back = h('button', { type: 'button', class: 'x', 'aria-label': 'Back to topics', onclick: () => { find.value = ''; home(); } }, '‹');
  const find = h('input', { type: 'search', placeholder: GIPHY ? 'Search GIPHY' : 'Search GIFs', 'aria-label': 'Search GIFs', autocomplete: 'off', oninput: () => { clearTimeout(wait); wait = setTimeout(() => find.value.trim() ? search(find.value.trim()) : home(), 450); } });
  let wait, asked = 0, more = null;
  const favs = () => store.get('gifs', []), isFav = (v) => favs().some((x) => x.v === v);
  const file = h('input', { type: 'file', accept: 'image/gif,image/webp,image/png,image/jpeg', onchange: (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 2000000) return toast('That file is too big. The limit is 2 MB.');
    const r = new FileReader(); r.onload = () => post(r.result); r.onerror = () => toast('That file could not be read.'); r.readAsDataURL(f);
  } });
  const menu = h('div', { class: 'gifmenu', role: 'dialog', 'aria-label': 'GIFs', hidden: true }, h('div', { class: 'giftop' }, find, h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => open(false) }, '×')),
    h('div', { class: 'gifhead' }, back, title), grid, ad, h('div', { class: 'giffoot' }, h('label', { class: 'btn quiet filebtn' }, 'Upload a GIF', file), note));
  let last = 0;
  function post(v) {
    if (Date.now() - last < 1300) return toast('One moment before the next GIF.');
    last = Date.now(); send({ t: 'gif', v }); open(false); $('chatin').focus();
  }
  // Short looping videos look the same as GIFs and load many times faster.
  const moving = (src, still, alt) => /\.mp4(\?|$)/.test(src) ? h('video', { src, poster: still ?? '', loop: true, muted: true, autoplay: true, playsInline: true, preload: 'auto', 'aria-label': alt }) : h('img', { src, alt: '', loading: 'lazy' });
  function cell(g) {
    const e = moving(g.small ?? g.v, g.still, g.alt); if (g.w && g.h) e.style.aspectRatio = g.w / g.h;
    if (e.tagName === 'VIDEO') { e.muted = true; seenBy.observe(e); }
    const star = h('button', { type: 'button', class: 'star', 'aria-pressed': String(isFav(g.v)), title: 'Favorite', 'aria-label': `Favorite: ${g.alt}`, onclick: (x) => {
      x.stopPropagation(); store.set('gifs', isFav(g.v) ? favs().filter((y) => y.v !== g.v) : [g, ...favs()].slice(0, 60)); star.setAttribute('aria-pressed', String(isFav(g.v))); star.textContent = isFav(g.v) ? '★' : '☆';
    } }, isFav(g.v) ? '★' : '☆');
    return h('div', { class: 'gif' }, h('button', { type: 'button', title: g.alt, 'aria-label': `Send: ${g.alt || 'GIF'}`, onclick: () => post(g.v) }, e), star);
  }
  // Only the ones in view play.
  const seenBy = new IntersectionObserver((l) => l.forEach((x) => x.isIntersecting ? x.target.play().catch(() => {}) : x.target.pause()), { root: grid, rootMargin: '80px' });
  // Two columns, each GIF in its own shape, always filling the shorter one.
  let cols = [], tall = [0, 0];
  const clear = () => { seenBy.disconnect(); cols = [h('div'), h('div')]; tall = [0, 0]; grid.replaceChildren(...cols); grid.scrollTop = 0; more = null; };
  const add = (list) => list.forEach((g) => { const k = tall[0] <= tall[1] ? 0 : 1; cols[k].append(g instanceof Node ? g : cell(g)); tall[k] += g instanceof Node ? 0.6 : (g.h ?? 5) / (g.w ?? 6); });
  const ours = () => OURS.map((n) => ({ v: `assets/gifs/${n}.gif`, alt: n.replace('-', ' '), w: 6, h: 5 }));
  const kept = new Map();
  async function ask(url) {
    if (kept.has(url)) return kept.get(url);
    const r = await fetch(url); if (!r.ok) throw Error(r.status);
    const d = await r.json(); kept.set(url, d); return d;
  }
  async function giphy(q, at) {
    const d = await ask(`https://api.giphy.com/v1/gifs/${q ? 'search' : 'trending'}?${new URLSearchParams({ api_key: GIPHY, ...(q && { q: q.slice(0, 50) }), limit: 30, offset: at ?? 0, rating: 'g', bundle: 'messaging_non_clips' })}`);
    const list = (d.data ?? []).map((g) => { const m = g.images ?? {}, small = m.fixed_width ?? {}, big = m.downsized_small?.mp4 ? m.downsized_small : m.original_mp4 ?? small; return { v: big.mp4 ?? small.mp4 ?? small.url, small: small.mp4 ?? small.url, still: m.fixed_width_still?.url, alt: (g.alt_text || g.title || 'GIF').slice(0, 120), w: +small.width || undefined, h: +small.height || undefined }; }).filter((g) => g.v);
    const p = d.pagination ?? {}, next = (p.offset ?? 0) + (p.count ?? list.length);
    return { list, next: next < Math.min(p.total_count ?? 0, 4999) ? next : null };
  }
  async function page(q, at) {
    if (from() === 'giphy') {
      try { return await giphy(q, at); } catch (e) {
        // Out of searches, or the key is wrong: use the other source for a while.
        rest = Date.now() + (e.message === '429' ? 15 : 60) * 60000; if (e.message !== '429') console.warn('GIPHY did not accept the search:', e.message);
        if (at) return { list: [], next: null };
      }
    }
    if (KEY) {
      const d = await ask(`https://api.klipy.com/v2/${q ? 'search' : 'featured'}?${new URLSearchParams({ key: KEY, ...(q && { q }), limit: 30, contentfilter: 'medium', media_filter: 'gif,mediumgif,tinygif,tinymp4,mp4', ...(at && { pos: at }) })}`);
      return { list: (d.results ?? []).map((g) => { const m = g.media_formats ?? {}, big = m.mp4 ?? m.mediumgif ?? m.gif ?? m.tinygif, small = m.tinymp4 ?? m.tinygif ?? big; return big && { v: big.url, small: small.url, alt: g.content_description || g.title || 'GIF', w: big.dims?.[0], h: big.dims?.[1] }; }).filter(Boolean), next: d.next || null };
    }
    const d = await ask(`https://gifs.so/api/rest/gifs?${new URLSearchParams({ ...(q && { q }), limit: 30, ...(at && { offset: at }) })}`);
    const s = d.sponsors?.[0]; if (s?.url?.startsWith('https://')) { ad.hidden = false; ad.href = s.url; ad.textContent = `Ad: ${s.name}. ${s.description ?? ''}`; }
    return { list: (d.items ?? []).map((g) => ({ v: g.mp4Url ?? g.gifUrl, still: g.thumbnailUrl, alt: (g.description || g.title || 'GIF').slice(0, 120), w: g.width, h: g.height })).filter((g) => g.v), next: d.nextOffset ?? null };
  }
  async function search(q, name = q ? `“${q}”` : 'Trending') {
    const no = ++asked; clear(); back.hidden = false; title.textContent = name; note.textContent = 'Looking…';
    const load = async (start) => {
      more = null;
      try {
        const { list, next } = await page(q, start); if (no !== asked) return;
        note.textContent = credit(); note.classList.toggle('giphy', from() === 'giphy'); if (from() !== 'gifs.so') ad.hidden = true; add(list);
        if (!list.length && !start) note.textContent = 'Nothing found. Try another word.';
        if (next && list.length) { more = () => load(next); if (grid.scrollHeight <= grid.clientHeight + 40) more(); }
      } catch (e) { if (no !== asked) return; if (!start) add(ours()); note.textContent = String(e.message) === '429' ? 'That’s a lot of searches. Try again in a minute.' : 'GIF search is not answering. Here are ours.'; }
    };
    await load();
  }
  grid.addEventListener('scroll', () => { if (more && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 300) more(); }, { passive: true });
  const TOPICS = ['laughing', 'crying', 'dancing', 'clapping', 'angry', 'shocked', 'thumbs up', 'facepalm', 'celebrate', 'bruh', 'good job', 'no', 'yes', 'cat', 'dog', 'love', 'bye', 'sleepy', 'awkward', 'you lose'];
  const tile = (label, go, art) => { const b = h('button', { type: 'button', class: 'topic', onclick: go }, art && h('img', { src: art, alt: '' }), h('span', {}, label)); return b; };
  function home() {
    asked++; clear(); back.hidden = true; title.textContent = 'Pick a topic or search'; note.textContent = credit(); note.classList.toggle('giphy', from() === 'giphy');
    add([tile('★ Favorites', () => { asked++; clear(); back.hidden = false; title.textContent = 'Favorites'; add(favs()); note.textContent = favs().length ? '' : 'Press the star on a GIF to keep it here.'; }, 'assets/gifs/axolotl-love.gif'), tile('Trending', () => search(''), 'assets/gifs/crab-rave.gif'),
      tile('sonos pets', () => { asked++; clear(); back.hidden = false; title.textContent = 'sonos pets'; add(ours()); note.textContent = ''; }, 'assets/gifs/cat-party.gif'),
      ...TOPICS.map((t, i) => tile(t, () => { find.value = t; search(t); }, `assets/gifs/${OURS[(i * 5 + 3) % OURS.length]}.gif`))]);
  }
  function open(on) { menu.hidden = !on; $('gifbtn').setAttribute('aria-expanded', String(on)); if (on) { find.value = ''; home(); find.focus({ preventScroll: true }); } }
  $('chatform').after(menu); // outside the form, so Enter still sends the message
  $('gifbtn').onclick = () => open(menu.hidden);
  menu.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === find && find.value.trim()) { e.preventDefault(); clearTimeout(wait); search(find.value.trim()); } });
  // The same reactions as a bar under the game, in every game.
  const bar = () => h('div', { class: 'reactbar', role: 'group', 'aria-label': 'Reactions' }, ...EMOJI.map((v) => h('button', { type: 'button', 'aria-label': `React with ${v}`, onclick: (e) => { send({ t: 'react', v }); $('answer')?.focus({ preventScroll: true }); } }, v)));
  const show = (v) => moving(v, null, 'GIF');
  return { react, badge, button, bar, show, close() { tray.hidden = true; open(false); shown.clear(); } };
}
