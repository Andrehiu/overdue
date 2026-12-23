// Puts the title's quiet touches (src/title-touches.js) on the screen: a small canvas between the dark veil and the text, half size, so it is as soft as the room behind it.
// It exists only while a touch is showing.
import { $ } from './state.js';
import { touchNow } from './title-touches.js';
let layer = null, place = null, bang = null;
/** Boxes of the title's text and buttons, in the title's own px (offsets, so the turned portrait screen needs nothing special). */
const boxes = (title) => [...title.children].filter((e) => e !== layer && e.offsetWidth && e.offsetHeight).map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]);
function clear() { layer?.remove(); layer = null; place = null; if (bang) { bang.style.opacity = ''; bang = null; } }
/** Every frame of the title; f = the lamp's state, or null when nothing may move. room = { W, H, lamps, rects } in world px. */
export function titleTouches(f, now, room) {
  const on = f && touchNow(f, now); if (!on) { if (layer) clear(); return; }
  const title = $('#title'), { touch, t } = on;
  if (on.fresh || !layer) {
    clear(); const w = title.clientWidth, h = title.clientHeight, k = w / room.W; layer = document.createElement('canvas'); layer.className = 'title-touch'; layer.setAttribute('aria-hidden', 'true'); layer.width = Math.ceil(w / 2); layer.height = Math.ceil(h / 2);
    place = { u: w / 844, at: null }; place.at = touch.at({ w, h, u: place.u, keep: boxes(title), lamps: room.lamps.map(([x, y]) => [x * k, y * k]), shelves: room.rects.map((r) => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k })) });
    title.firstElementChild.after(layer);   // not first or last: .screen centres itself on those
    if (touch.dim) bang = title.querySelector('.logo span');
  }
  if (!place.at) return;   // no room for it on this screen: this wait stays still
  const g = layer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, layer.width, layer.height); g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  touch.draw(g, place.at, t / touch.s, t, place.u); if (bang) bang.style.opacity = 1 - touch.dim(t / touch.s);
}
