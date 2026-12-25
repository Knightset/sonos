// Emoji reactions next to player names, and the GIF menu in the chat.
import { EMOJI } from './shared/emoji.js';

const OURS = ['cat-lol', 'crab-rave', 'axolotl-hi', 'cat-nope', 'crab-gg', 'axolotl-wow', 'cat-party', 'crab-mad', 'axolotl-sad', 'cat-sleepy', 'crab-ez', 'axolotl-love', 'cat-bruh', 'crab-letsgo', 'axolotl-oof', 'cat-sus', 'crab-run', 'axolotl-yay'];
export function funStuff({ h, $, send, toast, state }) {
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
  const KEY = window.SONOS_KLIPY || '', grid = h('div', { class: 'gifs' }), note = h('p', { class: 'gifnote' });
  const find = h('input', { type: 'search', placeholder: KEY ? 'Search KLIPY' : 'Search GIFs', 'aria-label': 'Search GIFs', autocomplete: 'off', oninput: () => { clearTimeout(wait); wait = setTimeout(look, KEY ? 400 : 0); } });
  let wait, asked = 0;
  const file = h('input', { type: 'file', accept: 'image/gif,image/webp,image/png,image/jpeg', onchange: (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 2000000) return toast('That file is too big. The limit is 2 MB.');
    const r = new FileReader(); r.onload = () => post(r.result); r.onerror = () => toast('That file could not be read.'); r.readAsDataURL(f);
  } });
  const menu = h('div', { class: 'gifmenu', role: 'dialog', 'aria-label': 'GIFs', hidden: true }, h('div', { class: 'giftop' }, find, h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => open(false) }, '×')), grid,
    h('div', { class: 'giffoot' }, h('label', { class: 'btn quiet filebtn' }, 'Upload a GIF', file), note));
  let last = 0;
  function post(v) {
    if (Date.now() - last < 1300) return toast('One moment before the next GIF.');
    last = Date.now(); send({ t: 'gif', v }); open(false); $('chatin').focus();
  }
  const cell = (src, v, alt) => h('button', { type: 'button', title: alt, 'aria-label': alt || 'GIF', onclick: () => post(v) }, h('img', { src, alt: '', loading: 'lazy' }));
  const mine = (q) => { const t = q.toLowerCase().replace(/[^a-z]/g, ''); return OURS.filter((n) => n.replace(/[^a-z]/g, '').includes(t)).map((n) => cell(`assets/gifs/${n}.gif`, `assets/gifs/${n}.gif`, n.replace('-', ' '))); };
  async function look() {
    const q = find.value.trim(), no = ++asked;
    if (!KEY) { const l = mine(q); grid.replaceChildren(...l); note.textContent = l.length ? '' : 'Nothing found.'; return; }
    note.textContent = 'Powered by KLIPY';
    try {
      const r = await fetch(`https://api.klipy.com/v2/${q ? 'search' : 'featured'}?${new URLSearchParams({ key: KEY, ...(q && { q }), limit: 30, contentfilter: 'medium', media_filter: 'gif,mediumgif,tinygif' })}`);
      if (!r.ok) throw Error(r.status);
      const list = (await r.json()).results ?? []; if (no !== asked) return;
      const cells = list.map((g) => { const m = g.media_formats ?? {}, small = m.tinygif?.url ?? m.mediumgif?.url ?? m.gif?.url, big = m.mediumgif?.url ?? m.gif?.url ?? small; return small && cell(small, big, g.content_description || g.title || 'GIF'); }).filter(Boolean);
      grid.replaceChildren(...cells); if (!cells.length) note.textContent = 'Nothing found.';
    } catch { if (no === asked) { grid.replaceChildren(...mine('')); note.textContent = 'GIF search is not answering. Here are ours.'; } }
  }
  function open(on) { menu.hidden = !on; $('gifbtn').setAttribute('aria-expanded', String(on)); if (on) { find.value = ''; look(); find.focus({ preventScroll: true }); } }
  $('chatform').after(menu); // outside the form, so Enter still sends the message
  $('gifbtn').onclick = () => open(menu.hidden);
  menu.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === find) e.preventDefault(); });
  return { react, badge, button, close() { tray.hidden = true; open(false); shown.clear(); } };
}
