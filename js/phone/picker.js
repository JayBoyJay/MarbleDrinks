// Choosing a design and a topper. There are hundreds, so they come a shelf at a time, and
// pictures are drawn a few at a time so the page never stalls. Toppers are shown on your own marble.
import { SKINS, UNLOCKS, CATS, SKIN_BY_ID, skinPreview, isCustomSkin, customSkinId } from '../skins.js';
import { HATS, HAT_CATS, hatStyle } from '../hats.js';
import { soon } from './soon.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// a marble with its topper on, in one square
export function wear(box, src, hat) {
  if (!box.firstChild) box.append(document.createElement('img'), document.createElement('i')); box.classList.add('wear'); box.firstChild.alt = '';
  if (box.firstChild.getAttribute('src') !== src) box.firstChild.src = src; const st = hatStyle(hat); if (box.lastChild.dataset.h !== hat) { box.lastChild.dataset.h = hat; box.lastChild.style.cssText = st; } box.classList.toggle('bare', !st);
}

export function createPicker({ send, buzz, pic, openPhoto }) {
  let v = null, pid = null, shelf = null, rack = null, shown = '', shownRack = '';
  const paint = (img, id) => soon(() => { if (img.isConnected) img.src = skinPreview(id, 128); });

  function chips(box, list, cur, go) {
    if (!box.children.length) for (const [id, name, icon] of list) { const b = el('button', '', ''); b.dataset.c = id; b.append(el('span', '', icon), name); b.onclick = () => go(id); box.append(b); }
    for (const b of box.children) { const on = b.dataset.c === cur; if (on && !b.classList.contains('on')) box.scrollTo({ left: b.offsetLeft - box.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); b.classList.toggle('on', on); }
  }
  const catOf = (id) => (isCustomSkin(id) ? null : SKIN_BY_ID[id]?.cat) || 'faces';
  const pickSkin = (id) => { send({ t: 'skin', skin: id }); buzz(15); };
  const pickHat = (id) => { send({ t: 'hat', hat: id }); buzz(15); };

  function skins() {
    if (!shelf) shelf = catOf(v.you.skin);
    chips($('skinCats'), CATS, shelf, (id) => { shelf = id; skins(); });
    const g = $('skins'), all = shelf === 'won' ? UNLOCKS : SKINS.filter((s) => s.cat === shelf);
    if (shown !== shelf) {
      shown = shelf; g.textContent = '';
      const t = el('div', 'skin photo'); t.dataset.id = 'photo'; t.append(el('div', 'cam', '📷'), el('div', '', 'Your photo')); t.onclick = openPhoto; g.append(t);
      for (const s of all) { const d = el('div', 'skin'), im = document.createElement('img'); d.dataset.id = s.id; im.alt = ''; d.append(im, el('div', '', s.name)); d.onclick = () => { if (!d.classList.contains('taken')) pickSkin(s.id); }; g.append(d); paint(im, s.id); }
    }
    const taken = new Set(v.taken);
    for (const d of g.children) {
      const id = d.dataset.id, s = SKIN_BY_ID[id];
      d.classList.toggle('sel', id === v.you.skin || (id === 'photo' && isCustomSkin(v.you.skin))); d.classList.toggle('taken', taken.has(id));
      if (s?.need) { const shut = (v.you.crowns || 0) < s.need, t = shut ? `🔒 ${s.need} win${s.need > 1 ? 's' : ''}` : s.name; d.classList.toggle('locked', shut); if (d.lastChild.textContent !== t) d.lastChild.textContent = t; }
    }
    const cam = g.querySelector('.cam'), mine = v.you.hasPhoto ? pic(customSkinId(pid), 128) : ''; if (cam.dataset.src !== mine) { cam.dataset.src = mine; cam.textContent = mine ? '' : '📷'; if (mine) { const im = document.createElement('img'); im.src = mine; im.alt = ''; cam.append(im); } }
  }
  function toppers() {
    const cur = v.you.hat || 'none'; if (!rack) rack = HATS.find((h) => h.id === cur)?.cat || 'hats';
    chips($('hatCats'), HAT_CATS, rack, (id) => { rack = id; toppers(); });
    const g = $('hats'), src = pic(v.you.skin, 96);
    if (shownRack !== rack) {
      shownRack = rack; g.textContent = '';
      for (const h of HATS) if (h.id === 'none' || h.cat === rack) { const b = el('div', 'hat'); b.dataset.id = h.id; b.append(el('span'), el('small', '', h.name)); b.onclick = () => pickHat(h.id); g.append(b); }
    }
    for (const b of g.children) { b.classList.toggle('sel', b.dataset.id === cur); wear(b.firstChild, src, b.dataset.id); }
  }
  $('skinDice').onclick = () => { const taken = new Set(v.taken), l = SKINS.filter((s) => !taken.has(s.id) && s.id !== v.you.skin), s = l[Math.floor(Math.random() * l.length)]; shelf = s.cat; pickSkin(s.id); skins(); };
  $('hatDice').onclick = () => { const l = HATS.filter((h) => h.id !== 'none' && h.id !== v.you.hat), h = l[Math.floor(Math.random() * l.length)]; rack = h.cat; pickHat(h.id); toppers(); };

  return { render(view, id) { v = view; pid = id; skins(); toppers(); wear($('meWear'), pic(v.you.skin, 168), v.you.hat || 'none'); } };
}
