import * as THREE from 'three';
import { GREETINGS } from './greetings.js';
import { rnd } from './world.js';

// "Merry Christmas" drifting down among the snow, in a different language each time,
// glowing softly. Tap one to see what language it is and how to say it.

const textures = new Map();
function wordTexture(g) {
  if (textures.has(g.text)) return textures.get(g.text);
  const px = 64, pad = 28;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  const font = `600 ${px}px '${g.font}', 'Noto Sans', sans-serif`;
  x.font = font;
  const w = Math.ceil(x.measureText(g.text).width) + pad * 2, h = Math.round(px * 1.55);
  c.width = w; c.height = h;
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (g.rtl) x.direction = 'rtl';
  x.shadowColor = 'rgba(255, 214, 150, 0.95)'; x.shadowBlur = 22;
  x.fillStyle = 'rgba(255, 246, 228, 1)';
  x.fillText(g.text, w / 2, h / 2);
  x.shadowBlur = 0; x.fillText(g.text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const out = { tex: t, aspect: w / h };
  textures.set(g.text, out);
  return out;
}

export function makeFlakes(count = 14) {
  const group = new THREE.Group();
  const items = [];
  let next = Math.floor(rnd(0, GREETINGS.length));
  function assign(it, time, first = false) {
    const g = GREETINGS[next % GREETINGS.length]; next++;
    const { tex, aspect } = wordTexture(g);
    it.g = g;
    it.sprite.material.map = tex; it.sprite.material.needsUpdate = true;
    it.h = 0.42 + rnd() * 0.14;
    it.sprite.scale.set(it.h * aspect, it.h, 1);
    const a = rnd(-Math.PI * 0.95, Math.PI * 0.1), r = rnd(2.0, 5.5);
    it.x = Math.cos(a) * r - 0.6; it.z = Math.sin(a) * r - 0.5;
    it.y0 = rnd(5.5, 7.5);
    it.dur = rnd(16, 24);
    it.t0 = first ? time - rnd(0, it.dur) : time;
    it.ph = rnd(0, 6.28);
    it.pulse = -99;
  }
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false }));
    sprite.renderOrder = 5;
    const it = { sprite }; items.push(it); group.add(sprite);
    sprite.userData.item = it;
  }
  let started = false;
  function update(time, show) {
    if (!started && show > 0) { items.forEach((it) => assign(it, time, true)); started = true; }
    if (!started) return;
    for (const it of items) {
      let u = (time - it.t0) / it.dur;
      if (u >= 1) { assign(it, time); u = 0; }
      const y = THREE.MathUtils.lerp(it.y0, 0.15, u);
      it.sprite.position.set(it.x + Math.sin(time * 0.5 + it.ph) * 0.35, y, it.z + Math.cos(time * 0.4 + it.ph) * 0.25);
      const fade = Math.min(1, u * 6, (1 - u) * 4);
      const p = time - it.pulse, pulse = p >= 0 && p < 1.2 ? Math.sin((p / 1.2) * Math.PI) : 0;
      it.sprite.material.opacity = fade * show * (0.82 + pulse * 0.18);
      const s = 1 + pulse * 0.35;
      it.sprite.scale.set(it.h * (it.sprite.material.map.image.width / it.sprite.material.map.image.height) * s, it.h * s, 1);
    }
  }
  function pick(raycaster) {
    const hits = raycaster.intersectObjects(items.map((i) => i.sprite), false).filter((h) => h.object.material.opacity > 0.25);
    return hits.length ? hits[0].object.userData.item : null;
  }
  async function prewarm() {
    // canvas text does not wait for web fonts by itself: ask for each one first
    if (document.fonts && document.fonts.load) {
      await Promise.all(GREETINGS.map((g) => document.fonts.load(`600 64px '${g.font}'`, g.text).catch(() => null)));
    }
    textures.clear();
    GREETINGS.forEach(wordTexture);
  }
  return { group, update, pick, items, prewarm, ready: false };
}
