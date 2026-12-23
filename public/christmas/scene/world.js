import * as THREE from 'three';
import { fbm, noise3 } from '../lib/noise.js';

// Everything that is not the snowman, the tree or Santa: sky, moon, stars, northern lights,
// snowy ground with sparkle, a pine forest, a cabin with its lamps lit, and the falling snow.

export const MOON_DIR = new THREE.Vector3(-0.22, 0.26, -1).normalize();
export const MOON_DIST = 150;

const rand = mulberry32(20261225);
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rnd = (a = 0, b = 1) => a + (b - a) * rand();

/** Ground height at (x, z): flat where the snowman and tree stand, soft dunes further out. */
export function groundHeight(x, z) {
  const d = Math.hypot(x + 0.8, z + 0.3);
  const flat = THREE.MathUtils.smoothstep(d, 4.5, 12);
  const dunes = fbm(x * 0.045, 0.3, z * 0.045, 4) * 1.6 + fbm(x * 0.16, 2.1, z * 0.16, 3) * 0.25;
  const rise = Math.max(0, (Math.hypot(x, z) - 30) * 0.06); // the land climbs gently to the horizon
  return (dunes * flat) + rise * flat - 0.02;
}

/* ------------------------------------------------------------------ sky */
export function makeSky() {
  const g = new THREE.SphereGeometry(400, 48, 24);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      moonDir: { value: MOON_DIR },
      top: { value: new THREE.Color('#02050f') },
      mid: { value: new THREE.Color('#0a1634') },
      horizon: { value: new THREE.Color('#1f3566') },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 moonDir, top, mid, horizon; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.22, 0.85, h));
        float m = max(dot(normalize(vDir), moonDir), 0.0);
        c += vec3(0.30,0.36,0.52) * pow(m, 18.0) * 0.55 + vec3(0.18,0.22,0.36) * pow(m, 4.0) * 0.18;
        c += vec3(0.05,0.07,0.12) * (1.0 - smoothstep(0.0, 0.12, abs(h))); // glow at the horizon
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(g, m);
  sky.renderOrder = -10;
  return sky;
}

export function makeStars() {
  const n = 2200;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = rnd(0.06, 1), th = rnd(0, Math.PI * 2);
    const y = Math.pow(u, 0.8), r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 380, y * 380, Math.sin(th) * r * 380], i * 3);
    seed[i] = rnd(0, 100);
    size[i] = Math.pow(rnd(), 6) * 3.2 + 0.9;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, pr: { value: 1 }, fade: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float seed; attribute float size; uniform float time, pr, fade; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * 0.9999;
        float tw = 0.65 + 0.35 * sin(time * (1.2 + fract(seed) * 2.5) + seed * 7.0);
        vA = tw * fade * smoothstep(0.0, 60.0, position.y);
        gl_PointSize = size * pr;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(0.85,0.9,1.0), a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

function moonTexture() {
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
  const x = c.getContext('2d');
  const img = x.createImageData(s, s);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = i / s - 0.5, v = j / s - 0.5; const r = Math.hypot(u, v) * 2;
    const k = (j * s + i) * 4;
    if (r > 1) { img.data[k + 3] = 0; continue; }
    const z = Math.sqrt(1 - r * r);
    let n = fbm(u * 5, v * 5, z * 5, 5) * 0.5 + 0.5;
    const maria = THREE.MathUtils.smoothstep(fbm(u * 2.2 + 3, v * 2.2, 1.3, 3), 0.05, 0.35);
    let b = 0.86 - maria * 0.22 + (n - 0.5) * 0.18;
    // a few craters
    for (const [cx, cy, cr] of [[0.16, -0.12, 0.08], [-0.21, 0.2, 0.06], [0.05, 0.26, 0.045], [-0.08, -0.25, 0.05], [0.28, 0.12, 0.035]]) {
      const dd = Math.hypot(u - cx, v - cy) / cr;
      if (dd < 1.25) b += (dd < 1 ? -0.07 * (1 - dd) : 0.05 * (1.25 - dd) * 4);
    }
    b *= 0.82 + 0.18 * z; // a little limb darkening
    img.data[k] = 232 * b; img.data[k + 1] = 236 * b; img.data[k + 2] = 245 * b; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.35)')); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeMoon() {
  const group = new THREE.Group();
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(), fog: false, depthWrite: false }));
  disc.scale.setScalar(17);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(190,210,255,0.55)', 'rgba(190,210,255,0)'), fog: false, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(70);
  group.add(halo, disc);
  group.position.copy(MOON_DIR).multiplyScalar(MOON_DIST);
  disc.renderOrder = -5; halo.renderOrder = -6;
  return group;
}

/* ------------------------------------------------------------------ northern lights */
export function makeAurora() {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, fade: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float time, fade; varying vec2 vUv;
      float h(float n){ return fract(sin(n)*43758.5453); }
      float n1(float x){ float i=floor(x), f=fract(x); return mix(h(i), h(i+1.0), f*f*(3.0-2.0*f)); }
      void main(){
        float x = vUv.x * 9.0;
        float rays = 0.55 + 0.45 * n1(x * 6.0 + time * 0.25) * n1(x * 2.3 - time * 0.12);
        float band = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        float edge = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        vec3 green = vec3(0.15, 0.95, 0.55), violet = vec3(0.55, 0.25, 0.9);
        vec3 c = mix(green, violet, smoothstep(0.35, 0.95, vUv.y));
        float a = band * rays * edge * fade * (0.55 + 0.45 * sin(time * 0.3 + vUv.x * 4.0));
        gl_FragColor = vec4(c * a * 0.45, a * 0.45);
      }`,
  });
  // two curtains far behind the cabin, gently curved
  for (const [r, a0, a1, y, h] of [[230, -1.95, -0.85, 34, 70], [260, -1.2, -0.25, 40, 80]]) {
    const segs = 80, pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, a = a0 + (a1 - a0) * t, wob = Math.sin(t * 9) * 6;
      for (let j = 0; j <= 1; j++) {
        pos.push(Math.cos(a) * (r + wob), y + j * h + Math.sin(t * 5 + j) * 5, Math.sin(a) * (r + wob));
        uv.push(t, j);
      }
      if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.renderOrder = -4;
    group.add(m);
  }
  group.userData.mat = mat;
  return group;
}

/* ------------------------------------------------------------------ ground */
export function makeGround() {
  const size = 220, seg = 220;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    // finer vertices near the middle: squeeze the grid towards the centre
    const k = 1 + 2.2 * Math.exp(-(x * x + z * z) / 900);
    const sx = x / k, sz = z / k;
    p.setXYZ(i, sx, groundHeight(sx, sz), sz);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: '#eef3ff', roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    // tiny grain in the snow, so it is not plastic-smooth when the camera is close
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wp = vViewPosition; float gr = fract(sin(dot(floor(gl_FragCoord.xy*0.7), vec2(12.9898,78.233)))*43758.5453);
        normal = normalize(normal + (gr - 0.5) * 0.06); }`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** Glints in the snow that catch the light as you move, like real snow crystals. */
export function makeSparkle() {
  const n = 9000;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(rnd()) * 26, a = rnd(0, Math.PI * 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.set([x, groundHeight(x, z) + 0.015, z], i * 3);
    seed[i] = rnd(0, 1000);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, pr: { value: 1 }, camPos: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
      attribute float seed; uniform float time, pr; uniform vec3 camPos; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        // each crystal flashes only when the eye is at the right angle to it
        vec3 v = normalize(camPos - position);
        float face = fract(seed * 0.618) * 6.283;
        float glint = pow(max(0.0, sin(face + v.x * 9.0 + v.z * 7.0 + time * 0.15)), 40.0);
        vA = glint * smoothstep(26.0, 6.0, length(mv.xyz));
        gl_PointSize = (1.6 + 2.4 * glint) * pr * clamp(9.0 / -mv.z, 0.4, 2.2);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5,0.0,d); float cross = max(smoothstep(0.08,0.0,abs(p.x)), smoothstep(0.08,0.0,abs(p.y))) * smoothstep(0.5,0.1,d);
        gl_FragColor = vec4(vec3(0.85,0.92,1.0), (a + cross) * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

/* ------------------------------------------------------------------ forest */
function pineGeometry(snow) {
  // a fir: stacked drooping cones, merged into one geometry; `snow` builds just the white caps
  const geos = [];
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const r = THREE.MathUtils.lerp(1.0, 0.32, t), h = THREE.MathUtils.lerp(0.9, 0.55, t), y = 0.35 + t * 1.55;
    const c = new THREE.ConeGeometry(snow ? r * 0.82 : r, snow ? h * 0.5 : h, 9, 1, false);
    const p = c.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const yy = p.getY(k);
      if (yy < 0) { const a = Math.atan2(p.getZ(k), p.getX(k)); p.setY(k, yy - 0.06 * Math.abs(Math.sin(a * 4.5))); }
    }
    c.translate(0, y + (snow ? h * 0.3 : 0), 0);
    geos.push(c);
  }
  if (!snow) { const trunk = new THREE.CylinderGeometry(0.08, 0.11, 0.5, 6); trunk.translate(0, 0.2, 0); geos.push(trunk); }
  const merged = mergeGeometries(geos);
  merged.computeVertexNormals();
  return merged;
}

export function mergeGeometries(geos) {
  // small, dependency-free merge for non-indexed + indexed BufferGeometries with position/normal/uv
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return m;
}

export function makeForest(avoid = []) {
  const green = new THREE.MeshStandardMaterial({ color: '#1f4a3d', roughness: 0.9, flatShading: true });
  const white = new THREE.MeshStandardMaterial({ color: '#dbe6ff', roughness: 0.85, flatShading: true });
  const spots = [];
  let tries = 0;
  while (spots.length < 230 && tries++ < 6000) {
    const r = 14 + Math.pow(rnd(), 0.75) * 70, a = rnd(0, Math.PI * 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 8 && Math.abs(x) < 22) continue; // keep the view behind the camera open
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    // the moon must stay visible: no tall trees on its line of sight
    const ang = Math.atan2(z, x), moonAng = Math.atan2(MOON_DIR.z, MOON_DIR.x);
    if (Math.abs(ang - moonAng) < 0.16) continue;
    spots.push([x, z, (0.9 + rnd() * 1.5) * (1 + r / 60), rnd(0, 6.28)]);
  }
  const gGeo = pineGeometry(false), sGeo = pineGeometry(true);
  const trees = new THREE.InstancedMesh(gGeo, green, spots.length);
  const caps = new THREE.InstancedMesh(sGeo, white, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  spots.forEach(([x, z, sc, rot], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    s.set(sc, sc * (0.9 + rnd() * 0.35), sc);
    p.set(x, groundHeight(x, z) - 0.1, z);
    m.compose(p, q, s);
    trees.setMatrixAt(i, m); caps.setMatrixAt(i, m);
  });
  trees.castShadow = false; trees.receiveShadow = true;
  const group = new THREE.Group(); group.add(trees, caps);
  return group;
}

/* ------------------------------------------------------------------ cabin */
function logTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const g = x.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, '#3b2416'); g.addColorStop(0.5, '#6b4329'); g.addColorStop(1, '#2a180e');
    x.fillStyle = g; x.fillRect(0, y, 256, 32);
    x.strokeStyle = 'rgba(0,0,0,0.25)';
    for (let k = 0; k < 6; k++) { x.beginPath(); const yy = y + 6 + rnd() * 20; x.moveTo(0, yy); x.bezierCurveTo(80, yy + rnd() * 4 - 2, 170, yy + rnd() * 4 - 2, 256, yy); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeCabin() {
  const g = new THREE.Group();
  const W = 4.2, H = 2.5, D = 3.4;
  const logs = logTexture(); logs.repeat.set(2, 1);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({ map: logs, roughness: 0.9 }));
  wall.position.y = H / 2; g.add(wall);
  // roof: a prism, with a thick snow blanket on top
  const roofShape = new THREE.Shape(); roofShape.moveTo(-W / 2 - 0.45, 0); roofShape.lineTo(0, 1.75); roofShape.lineTo(W / 2 + 0.45, 0); roofShape.lineTo(-W / 2 - 0.45, 0);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: D + 0.8, bevelEnabled: false }); roofGeo.translate(0, 0, -(D + 0.8) / 2);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: '#2a1b14', roughness: 0.9 }));
  roof.position.y = H; g.add(roof);
  const snowShape = new THREE.Shape(); snowShape.moveTo(-W / 2 - 0.55, -0.02); snowShape.lineTo(0, 1.95); snowShape.lineTo(W / 2 + 0.55, -0.02); snowShape.lineTo(W / 2 + 0.3, -0.02); snowShape.lineTo(0, 1.62); snowShape.lineTo(-W / 2 - 0.3, -0.02);
  const snowGeo = new THREE.ExtrudeGeometry(snowShape, { depth: D + 1.0, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }); snowGeo.translate(0, 0, -(D + 1.0) / 2);
  const snowRoof = new THREE.Mesh(snowGeo, new THREE.MeshStandardMaterial({ color: '#eef3ff', roughness: 0.8 }));
  snowRoof.position.y = H + 0.06; g.add(snowRoof);
  // chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), new THREE.MeshStandardMaterial({ color: '#4a3a33', roughness: 1 }));
  chim.position.set(1.0, H + 1.4, -0.4); g.add(chim);
  const chimSnow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.6), snowRoof.material); chimSnow.position.set(1.0, H + 2.12, -0.4); g.add(chimSnow);
  // windows and door: warm light from inside
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc977').multiplyScalar(1.6), fog: false });
  const frame = new THREE.MeshStandardMaterial({ color: '#1c120c', roughness: 0.9 });
  for (const x of [-1.15, 1.15]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), warm); w.position.set(x, 1.35, D / 2 + 0.01); g.add(w);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.86, 0.05), frame); v.position.set(x, 1.35, D / 2 + 0.03); g.add(v);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.05), frame); h.position.set(x, 1.35, D / 2 + 0.03); g.add(h);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.22), snowRoof.material); sill.position.set(x, 0.92, D / 2 + 0.1); g.add(sill);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.6), new THREE.MeshStandardMaterial({ color: '#3a2216', roughness: 0.8 }));
  door.position.set(0, 0.8, D / 2 + 0.01); g.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 8, 20), new THREE.MeshStandardMaterial({ color: '#1f5a33', roughness: 0.8 }));
  wreath.position.set(0, 1.25, D / 2 + 0.05); g.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: '#c8102e' })); bow.position.set(0, 1.07, D / 2 + 0.08); g.add(bow);
  // the window light spills onto the snow
  const lamp = new THREE.PointLight('#ffb763', 30, 14, 2); lamp.position.set(0, 1.4, D / 2 + 1.2); g.add(lamp);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), new THREE.MeshBasicMaterial({ map: glowTexture('rgba(255,190,110,0.45)', 'rgba(255,190,110,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.05, D / 2 + 1.6); g.add(spill);
  wall.castShadow = true;
  g.userData.chimneyTop = new THREE.Vector3(1.0, H + 2.2, -0.4);
  return g;
}

/** Wood smoke from the chimney: soft puffs that rise, widen and fade. */
export function makeSmoke(origin) {
  const n = 26, puffs = [];
  const tex = glowTexture('rgba(200,210,230,0.55)', 'rgba(200,210,230,0)', 128);
  const group = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    group.add(s); puffs.push({ s, off: i / n });
  }
  group.position.copy(origin);
  group.userData.update = (t) => {
    for (const p of puffs) {
      const u = (t * 0.09 + p.off) % 1;
      p.s.position.set(u * 2.6 + Math.sin(u * 7 + p.off * 30) * 0.3, u * 6.5, Math.sin(u * 5 + p.off * 13) * 0.25);
      p.s.scale.setScalar(0.5 + u * 2.8);
      p.s.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.32;
    }
  };
  return group;
}

/* ------------------------------------------------------------------ falling snow */
export function makeSnowfall(count = 9000) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    pos.set([rnd(-22, 22), rnd(0, 22), rnd(-22, 22)], i * 3);
    seed.set([rnd(0, 1), rnd(0, 1)], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, pr: { value: 1 }, wind: { value: 0.35 }, centre: { value: new THREE.Vector3() }, fade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 seed; uniform float time, pr, wind, fade; uniform vec3 centre; varying float vA;
      void main(){
        float speed = 0.55 + seed.x * 0.9;
        vec3 p = position;
        p.y = mod(p.y - time * speed, 22.0);
        p.x += sin(time * (0.6 + seed.y) + seed.x * 40.0) * 0.35 + time * wind;
        p.z += cos(time * (0.5 + seed.x) + seed.y * 40.0) * 0.3;
        // keep the box of snow around where we are looking
        p.xz = mod(p.xz - centre.xz + 22.0, 44.0) - 22.0 + centre.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float near = smoothstep(0.3, 1.6, -mv.z);
        vA = near * fade * (0.55 + 0.45 * seed.y);
        gl_PointSize = (1.2 + seed.y * 3.2) * pr * clamp(6.0 / -mv.z, 0.25, 3.5);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, d); gl_FragColor = vec4(vec3(0.94,0.96,1.0), a * vA); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

export { noise3 };
