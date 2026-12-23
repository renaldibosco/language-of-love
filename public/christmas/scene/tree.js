import * as THREE from 'three';
import { noise3 } from '../lib/noise.js';
import { glowTexture, rnd } from './world.js';

// A decorated Christmas tree: snow-dusted fir layers, glass baubles, a string of lights
// that switch on bottom-to-top, a gold star, and presents underneath.

const LAYERS = 6, HEIGHT = 3.3;
const layerAt = (i) => {
  const t = i / (LAYERS - 1);
  return { r: THREE.MathUtils.lerp(1.25, 0.34, t), h: THREE.MathUtils.lerp(1.05, 0.62, t), y: 0.42 + t * 2.05 };
};
/** radius of the tree's outline at height y */
function radiusAt(y) {
  let best = 0;
  for (let i = 0; i < LAYERS; i++) {
    const { r, h, y: y0 } = layerAt(i);
    const top = y0 + h * 0.5, bot = y0 - h * 0.5;
    if (y >= bot && y <= top) best = Math.max(best, r * (top - y) / h);
  }
  return best;
}

function layerGeometry(r, h, seed) {
  const g = new THREE.ConeGeometry(r, h, 40, 6, true);
  const p = g.attributes.position, v = new THREE.Vector3();
  const col = new Float32Array(p.count * 3);
  const green = new THREE.Color('#103f27'), dark = new THREE.Color('#0a2a1a'), snow = new THREE.Color('#e8f0ff');
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const down = (0.5 - v.y / h) ; // 0 at tip, 1 at rim
    // branch tips droop and fan out in points around the rim
    const tips = Math.pow(Math.abs(Math.sin(a * 7 + seed)), 3);
    v.y -= down * down * (0.1 + tips * 0.16);
    const n = noise3(v.x * 3 + seed, v.y * 3, v.z * 3);
    v.x *= 1 + n * 0.08 + tips * 0.06 * down; v.z *= 1 + n * 0.08 + tips * 0.06 * down;
    p.setXYZ(i, v.x, v.y, v.z);
    // snow settles on the upper side of each layer, thicker at the tips
    const s = THREE.MathUtils.smoothstep(n + tips * 0.6 - down * 0.2, 0.25, 0.75);
    const c = dark.clone().lerp(green, 0.4 + down * 0.6).lerp(snow, s * 0.85);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.09 : 0.22, a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
  g.center();
  return g;
}

function present(w, h, d, box, ribbon) {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: box, roughness: 0.55 });
  const ribMat = new THREE.MeshStandardMaterial({ color: ribbon, roughness: 0.35, metalness: 0.3 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, h * 1.01, d * 0.16), ribMat); r1.position.y = h / 2; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 1.01, d * 1.01), ribMat); r2.position.y = h / 2; g.add(r2);
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * 0.13, Math.min(w, d) * 0.035, 8, 18), ribMat);
    loop.position.set(s * Math.min(w, d) * 0.11, h + Math.min(w, d) * 0.08, 0); loop.rotation.set(0, Math.PI / 2, s * 0.6); g.add(loop);
  }
  return g;
}

export function makeTree() {
  const group = new THREE.Group();
  const needles = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < LAYERS; i++) {
    const { r, h, y } = layerAt(i);
    const m = new THREE.Mesh(layerGeometry(r, h, i * 1.7), needles);
    m.position.y = y; m.rotation.y = i * 0.7; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.6, 10), new THREE.MeshStandardMaterial({ color: '#3b2717', roughness: 1 }));
  trunk.position.y = 0.2; group.add(trunk);

  // baubles: glass and metal, spread around the cone where the outline allows
  const palette = ['#c8102e', '#d9a520', '#1f4fd1', '#d8dde6', '#8a1fb0', '#c8102e', '#d9a520'];
  const baubles = [];
  for (let i = 0; i < 34; i++) {
    const y = 0.45 + Math.pow(rnd(), 0.85) * 2.3;
    const a = rnd(0, Math.PI * 2), r = radiusAt(y) * 0.86;
    if (r < 0.12) continue;
    const col = palette[i % palette.length];
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.065 + rnd() * 0.035, 20, 14),
      new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.55, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
    m.position.set(Math.cos(a) * r, y - 0.05, Math.sin(a) * r);
    m.castShadow = true;
    group.add(m); baubles.push(m);
  }

  // the string of lights: a spiral from the bottom to the top
  const N = 96;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  const glowPos = new Float32Array(N * 3), glowCol = new Float32Array(N * 3);
  const lights = [];
  const dummy = new THREE.Object3D();
  const bulbColours = ['#ffcf73', '#ff3b3b', '#3bd16f', '#4aa8ff', '#ffcf73', '#ff8ad8'].map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = 0.3 + t * 2.65, a = t * Math.PI * 2 * 6.5;
    const r = radiusAt(y) * 0.98 + 0.03;
    dummy.position.set(Math.cos(a) * r, y - 0.04, Math.sin(a) * r);
    dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix);
    glowPos.set([dummy.position.x, dummy.position.y, dummy.position.z], i * 3);
    lights.push({ t, base: bulbColours[i % bulbColours.length], phase: rnd(0, 6.28) });
    bulbs.setColorAt(i, new THREE.Color(0, 0, 0));
  }
  group.add(bulbs);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
  const glow = new THREE.Points(glowGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { pr: { value: 1 } },
    vertexShader: /* glsl */`uniform float pr; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = 30.0 * pr / -mv.z * 3.0; }`,
    fragmentShader: /* glsl */`varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); float a = pow(smoothstep(0.5,0.0,d), 2.2); gl_FragColor = vec4(vC * a, a); }`,
  }));
  group.add(glow);

  // the star on top
  const star = new THREE.Mesh(starGeometry(), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb627', emissiveIntensity: 0, metalness: 0.6, roughness: 0.3 }));
  star.position.y = HEIGHT - 0.05; group.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,210,120,0.9)', 'rgba(255,210,120,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  starGlow.scale.setScalar(1.6); starGlow.position.copy(star.position); group.add(starGlow);

  // warm light thrown on the snow and the snowman by the tree
  const warm = new THREE.PointLight('#ffb070', 0, 9, 2); warm.position.set(0.4, 1.4, 0.9); group.add(warm);

  // presents
  const gifts = [
    present(0.5, 0.36, 0.5, '#b0141e', '#f1d27a'), present(0.38, 0.5, 0.38, '#1f5c3a', '#e8e3d6'),
    present(0.6, 0.26, 0.42, '#eae6dc', '#c8102e'), present(0.32, 0.3, 0.32, '#1d3f8f', '#e0b84a'),
    present(0.44, 0.22, 0.32, '#d9a520', '#8a1220'),
  ];
  [[0.75, 0.55, 0.3], [-0.6, 0.75, -0.4], [0.2, 1.05, 0.1], [1.15, 0.05, 0.8], [-0.95, 0.25, 0.6]].forEach(([x, z, r], i) => {
    gifts[i].position.set(x, 0, z); gifts[i].rotation.y = r; group.add(gifts[i]);
  });

  const col = new THREE.Color();
  function update(t, time, mode = 0) {
    // lights come on one by one, bottom to top, from t = 10
    const on = THREE.MathUtils.clamp((t - 10) / 1.6, 0, 1);
    let sum = 0;
    lights.forEach((L, i) => {
      const lit = L.t <= on ? 1 : 0;
      let k;
      if (mode === 0) k = 0.72 + 0.28 * Math.sin(time * 2.1 + L.phase);                 // gentle twinkle
      else if (mode === 1) k = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 6 - L.t * 40), 3); // chase
      else k = 0.85;
      col.copy(mode === 2 ? new THREE.Color().setHSL((L.t * 2 + time * 0.15) % 1, 0.9, 0.6) : L.base).multiplyScalar(lit * k * 2.2);
      bulbs.setColorAt(i, col);
      glowCol.set([col.r * 0.45, col.g * 0.45, col.b * 0.45], i * 3);
      sum += lit * k;
    });
    bulbs.instanceColor.needsUpdate = true;
    glowGeo.attributes.color.needsUpdate = true;
    const s = THREE.MathUtils.clamp((t - 11.6) / 0.6, 0, 1);
    star.material.emissiveIntensity = s * (2.2 + Math.sin(time * 2) * 0.3);
    starGlow.material.opacity = s * (0.85 + Math.sin(time * 2) * 0.1);
    star.rotation.y = time * 0.6;
    warm.intensity = (sum / N) * 9 + s * 2;
  }

  group.position.set(-2.55, 0, -0.95);
  return { group, update, star, hitMeshes: group.children.filter((c) => c.isMesh && c.geometry.type === 'ConeGeometry') };
}
