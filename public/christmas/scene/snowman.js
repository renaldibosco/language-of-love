import * as THREE from 'three';
import { fbm, noise3 } from '../lib/noise.js';

// The snowman: three hand-packed snowballs, coal eyes and smile, a carrot nose, twig arms,
// a striped knitted scarf and a Santa hat. He builds himself in the first ten seconds:
// the balls roll in growing as they go, stack up, and everything else pops on in order.

const R = { bottom: 0.64, middle: 0.47, head: 0.34 };
const Y = { bottom: 0.56, middle: 1.37, head: 1.98 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeBack = (x) => { x = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const span = (t, a, b) => clamp01((t - a) / (b - a));

function snowball(seed) {
  const g = new THREE.SphereGeometry(1, 96, 64);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // packed-by-hand lumps, plus fine grain
    let d = 1 + fbm(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6, 3) * 0.045 + noise3(v.x * 9 + seed, v.y * 9, v.z * 9) * 0.008;
    v.multiplyScalar(d);
    if (v.y < -0.8) v.y = -0.8 - (v.y + 0.8) * 0.25; // flattened where it sits
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function coal(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + noise3(v.x * 2.2 + seed, v.y * 2.2, v.z * 2.2) * 0.22);
    p.setXYZ(i, v.x, v.y * 0.8, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A tube that tapers from r0 to r1 along a curve, with a closed tip. */
function taperedTube(points, r0, r1, radial = 8, seg = 24, bend = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = g.attributes.position;
  const frames = curve.computeFrenetFrames(seg, false);
  const c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = THREE.MathUtils.lerp(r0, r1, t) * (1 + Math.sin(t * 31) * bend);
    curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      const x = p.getX(k) - c.x, y = p.getY(k) - c.y, z = p.getZ(k) - c.z;
      p.setXYZ(k, c.x + x * r, c.y + y * r, c.z + z * r);
    }
  }
  g.computeVertexNormals();
  return g;
}

function knitTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  const stripes = ['#b3121c', '#b3121c', '#f2efe6', '#b3121c', '#1f5c3a', '#b3121c', '#f2efe6', '#b3121c'];
  stripes.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * 32, 0, 32, 64); });
  // knit stitches: little Vs
  x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 1.2;
  for (let i = 0; i < 256; i += 8) for (let j = 0; j < 64; j += 8) {
    x.beginPath(); x.moveTo(i, j); x.lineTo(i + 4, j + 6); x.lineTo(i + 8, j); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeSnowman() {
  const root = new THREE.Group();
  const snowMat = new THREE.MeshPhysicalMaterial({ color: '#f4f7ff', roughness: 0.9, sheen: 0.7, sheenColor: new THREE.Color('#c8dcff'), sheenRoughness: 0.75 });
  const coalMat = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.55, metalness: 0.15 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#4b3322', roughness: 0.95 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: '#ea7424', roughness: 0.55 });
  const knit = knitTexture();
  const scarfMat = new THREE.MeshStandardMaterial({ map: knit, roughness: 0.95, side: THREE.DoubleSide });
  const hatMat = new THREE.MeshPhysicalMaterial({ color: '#c3131d', roughness: 0.62, sheen: 1, sheenColor: new THREE.Color('#ff6464'), sheenRoughness: 0.5 });
  const furMat = new THREE.MeshStandardMaterial({ color: '#fbfbf8', roughness: 1 });

  const balls = {};
  for (const [name, seed] of [['bottom', 1.3], ['middle', 7.7], ['head', 4.1]]) {
    const m = new THREE.Mesh(snowball(seed), snowMat);
    m.castShadow = m.receiveShadow = true;
    const holder = new THREE.Group(); holder.add(m);
    root.add(holder);
    balls[name] = { holder, mesh: m };
  }

  // the face and buttons ride on the head and middle holders, so they move with them
  const face = new THREE.Group(); balls.head.holder.add(face);
  const front = new THREE.Group(); balls.middle.holder.add(front);
  const eyes = [], mouth = [], buttons = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(coal(sx * 3), coalMat);
    const a = sx * 0.34, el = 0.28; // radians across and up
    e.position.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(R.head * 0.98);
    e.scale.setScalar(0.042); face.add(e); eyes.push(e);
  }
  for (let i = 0; i < 5; i++) {
    const t = i / 4 - 0.5, a = t * 0.95, el = -0.2 - Math.cos(t * Math.PI) * 0.12;
    const m = new THREE.Mesh(coal(10 + i), coalMat);
    m.position.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(R.head * 0.985);
    m.scale.setScalar(0.024); face.add(m); mouth.push(m);
  }
  // carrot: a lathe with grooves, bent a little downwards
  const prof = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; prof.push(new THREE.Vector2(0.052 * Math.pow(1 - t, 0.9) * (1 + 0.06 * Math.sin(t * 40)), t * 0.36));
  }
  const carrotGeo = new THREE.LatheGeometry(prof, 14);
  carrotGeo.rotateX(Math.PI / 2);
  { const p = carrotGeo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) - z * z * 0.35); } carrotGeo.computeVertexNormals(); }
  const carrot = new THREE.Mesh(carrotGeo, carrotMat);
  carrot.position.set(0, 0.0, R.head * 0.9); carrot.castShadow = true;
  const nose = new THREE.Group(); nose.add(carrot); face.add(nose);

  for (let i = 0; i < 3; i++) {
    const el = 0.42 - i * 0.36;
    const b = new THREE.Mesh(coal(20 + i), coalMat);
    b.position.set(0, Math.sin(el), Math.cos(el)).multiplyScalar(R.middle * 0.985);
    b.scale.setScalar(0.045); front.add(b); buttons.push(b);
  }
  // bottom ball gets two buttons too
  const lowFront = new THREE.Group(); balls.bottom.holder.add(lowFront);
  for (let i = 0; i < 2; i++) {
    const el = 0.55 - i * 0.34;
    const b = new THREE.Mesh(coal(30 + i), coalMat);
    b.position.set(0, Math.sin(el), Math.cos(el)).multiplyScalar(R.bottom * 0.985);
    b.scale.setScalar(0.05); lowFront.add(b); buttons.push(b);
  }

  // twig arms, each with a fork and three little fingers
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group();
    const main = taperedTube([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.28 * sx, 0.1, 0.02), new THREE.Vector3(0.55 * sx, 0.24, -0.02), new THREE.Vector3(0.8 * sx, 0.42, 0.03),
    ], 0.032, 0.012, 7, 20, 0.12);
    const fork = taperedTube([new THREE.Vector3(0.36 * sx, 0.15, 0), new THREE.Vector3(0.5 * sx, 0.04, 0.05), new THREE.Vector3(0.6 * sx, -0.02, 0.06)], 0.016, 0.006, 6, 10);
    const f1 = taperedTube([new THREE.Vector3(0.8 * sx, 0.42, 0.03), new THREE.Vector3(0.9 * sx, 0.55, 0.04)], 0.011, 0.004, 5, 6);
    const f2 = taperedTube([new THREE.Vector3(0.8 * sx, 0.42, 0.03), new THREE.Vector3(0.93 * sx, 0.44, 0.06)], 0.011, 0.004, 5, 6);
    const f3 = taperedTube([new THREE.Vector3(0.8 * sx, 0.42, 0.03), new THREE.Vector3(0.88 * sx, 0.32, 0.0)], 0.01, 0.004, 5, 6);
    for (const g of [main, fork, f1, f2, f3]) { const m = new THREE.Mesh(g, barkMat); m.castShadow = true; arm.add(m); }
    arm.position.set(R.middle * 0.82 * sx, 0.12, 0.02);
    balls.middle.holder.add(arm);
    arms.push(arm);
  }

  // scarf: a knitted band round the neck and a tail that hangs and sways
  const scarf = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.075, 14, 64), scarfMat);
  band.rotation.x = Math.PI / 2; band.scale.set(1, 1, 1.45);
  { const p = band.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.012 * Math.sin(Math.atan2(y, x) * 9)); } band.geometry.computeVertexNormals(); }
  band.castShadow = true;
  scarf.add(band);
  const tailGeo = new THREE.BoxGeometry(0.17, 0.62, 0.035, 1, 16, 1);
  tailGeo.translate(0, -0.31, 0);
  const tail = new THREE.Mesh(tailGeo, scarfMat);
  tail.position.set(0.17, -0.02, 0.27); tail.rotation.set(0.18, 0.35, 0.12); tail.castShadow = true;
  const tailRest = Float32Array.from(tailGeo.attributes.position.array);
  // fringe
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.08, 5), scarfMat);
    f.position.set(-0.07 + i * 0.028, -0.66, 0); tail.add(f);
  }
  scarf.add(tail);
  scarf.position.y = (Y.middle + Y.head) / 2 + 0.07 - Y.middle;
  balls.middle.holder.add(scarf);

  // Santa hat: a bent cone of red velvet, a fur brim and a pom-pom at the tip
  const hat = new THREE.Group();
  const hatPath = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0.03, 0.42, -0.02), new THREE.Vector3(0.16, 0.55, -0.06), new THREE.Vector3(0.34, 0.5, -0.08), new THREE.Vector3(0.44, 0.36, -0.06)];
  const cone = new THREE.Mesh(taperedTube(hatPath, 0.29, 0.035, 22, 40), hatMat);
  cone.castShadow = true; hat.add(cone);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.29, 22), hatMat); cap.rotation.x = Math.PI / 2; hat.add(cap);
  const brimGeo = new THREE.TorusGeometry(0.29, 0.075, 16, 64);
  { const p = brimGeo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = noise3(v.x * 14, v.y * 14, v.z * 14) * 0.012 + noise3(v.x * 40, v.y * 40, v.z * 40) * 0.006; v.multiplyScalar(1 + n * 3); p.setXYZ(i, v.x, v.y, v.z); } brimGeo.computeVertexNormals(); }
  const brim = new THREE.Mesh(brimGeo, furMat); brim.rotation.x = Math.PI / 2; brim.castShadow = true; hat.add(brim);
  const pomGeo = new THREE.IcosahedronGeometry(0.085, 4);
  { const p = pomGeo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + noise3(v.x * 60, v.y * 60, v.z * 60) * 0.18); p.setXYZ(i, v.x, v.y, v.z); } pomGeo.computeVertexNormals(); }
  const pom = new THREE.Mesh(pomGeo, furMat); pom.position.copy(hatPath[hatPath.length - 1]); pom.castShadow = true; hat.add(pom);
  hat.position.set(0, R.head * 0.72, -0.02);
  hat.rotation.set(-0.12, 0, -0.1);
  const hatHolder = new THREE.Group(); hatHolder.add(hat); balls.head.holder.add(hatHolder);

  // soft contact shadow under him, for when the real shadow is faint
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(20,30,60,0.55)'); g.addColorStop(1, 'rgba(20,30,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; root.add(blob);

  // ---------------------------------------------------------------- animation
  const wave = { t0: -99 };
  const rollFrom = { bottom: new THREE.Vector3(5.5, 0, 1.2), middle: new THREE.Vector3(-5.2, 0, 2.2), head: new THREE.Vector3(1.5, 0, -5.5) };
  const timing = { bottom: [1.0, 3.3, null], middle: [2.3, 4.2, [4.2, 5.0]], head: [3.6, 5.2, [5.2, 6.0]] };
  const rollAxis = new THREE.Vector3(), tmp = new THREE.Vector3();

  function placeBall(name, t) {
    const { holder, mesh } = balls[name];
    const [r0, r1, lift] = timing[name];
    const u = ease(span(t, r0, r1));
    const r = THREE.MathUtils.lerp(0.18, R[name], easeOut(span(t, r0, r1)));
    const from = rollFrom[name];
    // rolling on the ground, growing as it picks up snow
    const ground = from.clone().lerp(new THREE.Vector3(0, 0, 0), u);
    let y = r * 0.88;
    if (lift) {
      const lu = ease(span(t, lift[0], lift[1]));
      y = THREE.MathUtils.lerp(r * 0.88, Y[name], lu) + Math.sin(lu * Math.PI) * 0.45;
      if (lu > 0) ground.lerp(new THREE.Vector3(0, 0, 0), lu);
    } else if (name === 'bottom') {
      y = THREE.MathUtils.lerp(r * 0.88, Y.bottom, u);
    }
    holder.visible = t > r0;
    holder.position.set(ground.x, y, ground.z);
    mesh.scale.setScalar(r);
    // spin about the axis perpendicular to the roll, by distance travelled / radius
    const dist = from.length() * u;
    rollAxis.set(-from.z, 0, from.x).normalize();
    const settle = lift ? ease(span(t, lift[0], lift[1])) : ease(span(t, r1 - 0.4, r1));
    mesh.quaternion.setFromAxisAngle(rollAxis, -(dist / Math.max(r, 0.2)) * (1 - settle));
    return r;
  }

  function pop(obj, t, t0, dur = 0.45, base = 1) {
    const u = span(t, t0, t0 + dur);
    obj.visible = u > 0;
    obj.scale.setScalar(Math.max(0.0001, easeBack(u)) * base);
  }

  function update(t, dt, time) {
    placeBall('bottom', t); placeBall('middle', t); placeBall('head', t);
    eyes.forEach((e, i) => pop(e, t, 6.0 + i * 0.12, 0.4, 0.042));
    pop(nose, t, 6.35, 0.5);
    mouth.forEach((m, i) => pop(m, t, 6.6 + i * 0.1, 0.35, 0.024));
    buttons.forEach((b, i) => pop(b, t, 6.8 + i * 0.13, 0.35, i < 3 ? 0.045 : 0.05));
    arms.forEach((a, i) => { const u = easeOut(span(t, 7.4 + i * 0.2, 8.3 + i * 0.2)); a.visible = u > 0; a.scale.setScalar(Math.max(0.0001, u)); });
    // scarf wraps: spins in and settles
    { const u = easeBack(span(t, 8.2, 9.1)); scarf.visible = t > 8.2; scarf.scale.setScalar(Math.max(0.0001, u)); scarf.rotation.y = (1 - ease(span(t, 8.2, 9.1))) * 3; }
    // hat drops from above with a bounce
    {
      const u = span(t, 9.0, 9.9);
      hatHolder.visible = t > 9.0;
      const fall = 1.6 * (1 - easeOut(u));
      const bounce = u > 0.7 ? Math.abs(Math.sin((u - 0.7) * 16)) * 0.06 * (1 - u) : 0;
      hatHolder.position.y = fall + bounce;
    }
    // alive: breathing, scarf in the wind, a tilt of the head
    const alive = ease(span(t, 9.5, 11));
    balls.head.holder.rotation.z = Math.sin(time * 0.7) * 0.035 * alive;
    balls.head.holder.rotation.y = Math.sin(time * 0.33) * 0.08 * alive;
    balls.middle.holder.scale.y = 1 + Math.sin(time * 1.4) * 0.006 * alive;
    { const p = tail.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y0 = tailRest[i * 3 + 1]; const k = -y0 / 0.62; p.setX(i, tailRest[i * 3] + Math.sin(time * 2.2 - k * 3) * 0.04 * k * alive); p.setZ(i, tailRest[i * 3 + 2] + Math.sin(time * 1.7 - k * 2.5) * 0.06 * k * k * alive); } p.needsUpdate = true; tail.geometry.computeVertexNormals(); }
    // the wave (on tap): right arm up and back and forth, hat tipped
    const w = time - wave.t0;
    const wu = w >= 0 && w < 2.2 ? Math.sin(Math.min(1, w / 2.2) * Math.PI) : 0;
    arms[1].rotation.z = wu * 0.9 + Math.sin(w * 11) * 0.22 * wu;
    arms[0].rotation.z = Math.sin(time * 0.9) * 0.03 * alive;
    hat.rotation.x = -0.12 - wu * 0.25;
    balls.head.holder.rotation.x = -wu * 0.08;
  }

  return {
    root, update,
    meshes: [balls.bottom.mesh, balls.middle.mesh, balls.head.mesh, cone, brim, band],
    wave: (time) => { wave.t0 = time; },
    landings: [3.3, 5.0, 6.0], // seconds when a ball comes to rest: for the soft thump sound
    puffs: [[0, 0.1, 0], [0, Y.bottom + R.bottom * 0.8, 0], [0, Y.middle + R.middle * 0.8, 0]],
    headTop: new THREE.Vector3(0, Y.head + R.head + 0.6, 0),
  };
}
