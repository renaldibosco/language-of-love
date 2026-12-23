import * as THREE from 'three';
import { glowTexture, MOON_DIR, MOON_DIST } from './world.js';

// Santa's sleigh and nine reindeer, as silhouettes, flying across the face of the moon,
// Rudolph's nose glowing at the front and a trail of gold sparkle behind.

const INK = new THREE.MeshBasicMaterial({ color: '#070a16', fog: false, side: THREE.DoubleSide });

function flat(shape, depth = 0.08) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, INK);
}

function ellipse(cx, cy, rx, ry, rot = 0) {
  const s = new THREE.Shape();
  s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, rot);
  return s;
}

function strokeShape(points, width) {
  // a polyline turned into a thin filled ribbon (for antlers, reins and runners)
  const left = [], right = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * width / 2, ny = dx / l * width / 2;
    left.push([points[i][0] + nx, points[i][1] + ny]); right.push([points[i][0] - nx, points[i][1] - ny]);
  }
  const s = new THREE.Shape();
  s.moveTo(...left[0]); left.slice(1).forEach((p) => s.lineTo(...p));
  right.reverse().forEach((p) => s.lineTo(...p));
  return s;
}

function reindeer(withNose) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  body.add(flat(ellipse(0, 0, 0.55, 0.2, 0.08)));
  body.add(flat(strokeShape([[0.4, 0.05], [0.55, 0.28], [0.62, 0.42]], 0.16)));          // neck
  body.add(flat(ellipse(0.72, 0.46, 0.17, 0.08, -0.4)));                                     // head
  body.add(flat(strokeShape([[0.6, 0.52], [0.55, 0.72], [0.45, 0.86]], 0.035)));            // antler
  body.add(flat(strokeShape([[0.56, 0.68], [0.68, 0.8]], 0.03)));
  body.add(flat(strokeShape([[0.66, 0.52], [0.66, 0.74], [0.6, 0.88]], 0.035)));
  body.add(flat(strokeShape([[0.66, 0.7], [0.78, 0.82]], 0.03)));
  body.add(flat(strokeShape([[-0.52, 0.06], [-0.66, 0.16]], 0.06)));                        // tail
  const legs = [];
  for (const [x, ph] of [[0.35, 0], [0.22, Math.PI], [-0.32, Math.PI * 0.5], [-0.44, Math.PI * 1.5]]) {
    const leg = new THREE.Group();
    leg.add(flat(strokeShape([[0, 0], [0.02, -0.22], [-0.03, -0.42]], 0.06)));
    leg.position.set(x, -0.12, 0); leg.userData.ph = ph;
    body.add(leg); legs.push(leg);
  }
  let nose = null;
  if (withNose) {
    nose = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,60,50,1)', 'rgba(255,60,50,0)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    nose.position.set(0.9, 0.43, 0.1); nose.scale.setScalar(0.5); body.add(nose);
  }
  g.userData.legs = legs; g.userData.nose = nose;
  return g;
}

function sleigh() {
  const g = new THREE.Group();
  // runner with a curl at the front
  g.add(flat(strokeShape([[-1.0, -0.35], [0.7, -0.35], [0.95, -0.3], [1.08, -0.14], [1.02, 0.02], [0.9, 0.02]], 0.06)));
  g.add(flat(strokeShape([[-0.6, -0.35], [-0.55, -0.15]], 0.05)));
  g.add(flat(strokeShape([[0.45, -0.35], [0.4, -0.15]], 0.05)));
  // the sleigh body: a swan-backed shape
  const b = new THREE.Shape();
  b.moveTo(-0.95, -0.15); b.lineTo(0.55, -0.15);
  b.quadraticCurveTo(0.85, -0.12, 0.8, 0.18); b.quadraticCurveTo(0.6, 0.12, 0.35, 0.15);
  b.lineTo(-0.55, 0.15); b.quadraticCurveTo(-0.75, 0.6, -1.0, 0.55); b.quadraticCurveTo(-1.1, 0.2, -0.95, -0.15);
  g.add(flat(b, 0.12));
  // Santa: body, head, hat with its tip, arm holding the reins
  g.add(flat(ellipse(-0.25, 0.4, 0.26, 0.3)));
  g.add(flat(ellipse(-0.18, 0.8, 0.13, 0.14)));
  const hat = new THREE.Shape(); hat.moveTo(-0.32, 0.86); hat.quadraticCurveTo(-0.2, 1.12, -0.48, 1.08); hat.lineTo(-0.04, 0.88); hat.lineTo(-0.32, 0.86);
  g.add(flat(hat));
  g.add(flat(ellipse(-0.5, 1.07, 0.05, 0.05)));
  g.add(flat(strokeShape([[-0.1, 0.5], [0.2, 0.45], [0.42, 0.42]], 0.08)));
  // the sack of presents
  g.add(flat(ellipse(-0.72, 0.45, 0.24, 0.3, 0.3)));
  return g;
}

export function makeSanta() {
  const group = new THREE.Group();
  const team = [];
  const slg = sleigh(); group.add(slg);
  // nine reindeer in pairs, Rudolph out in front
  const spacing = 1.3;
  for (let i = 0; i < 9; i++) {
    const r = reindeer(i === 8);
    const row = Math.floor(i / 2);
    r.position.set(1.7 + row * spacing + (i === 8 ? 0.4 : 0), 0.15 + (i % 2) * 0.12 - row * 0.02, (i % 2) * -0.25);
    r.scale.setScalar(0.85);
    r.userData.baseY = r.position.y;
    group.add(r); team.push(r);
  }
  // reins
  const reins = flat(strokeShape([[0.4, 0.42], [1.5, 0.35], [3.0, 0.3], [4.6, 0.26], [6.3, 0.22], [7.2, 0.4]], 0.02));
  group.add(reins);

  // sparkle trail: points that are left behind in world space and fade
  const N = 260;
  const pos = new Float32Array(N * 3), age = new Float32Array(N).fill(99);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const trail = new THREE.Points(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { pr: { value: 1 } },
    vertexShader: /* glsl */`attribute float age; uniform float pr; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; vA = clamp(1.0 - age/2.2, 0.0, 1.0); gl_PointSize = (2.0 + 5.0*vA) * pr; }`,
    fragmentShader: /* glsl */`varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA; gl_FragColor = vec4(vec3(1.0,0.85,0.5)*a, a); }`,
  }));
  trail.frustumCulled = false;
  let head = 0, emitAcc = 0;

  // the flight path: in from the left of the moon, across its face, away to the right and up
  const centre = MOON_DIR.clone().multiplyScalar(MOON_DIST * 0.9);
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), MOON_DIR).normalize().negate();
  const up = new THREE.Vector3().crossVectors(MOON_DIR, right).normalize().negate();
  const DUR = 11;
  const scale = 2.5;
  group.scale.setScalar(scale);
  group.visible = false;
  const tmp = new THREE.Vector3(), prev = new THREE.Vector3();

  function pathAt(u) {
    // a gentle arc, crossing slightly above the moon's centre
    const x = THREE.MathUtils.lerp(52, -60, u);
    const y = -9 + Math.sin(u * Math.PI) * 8.5 + u * 9;
    return tmp.copy(centre).addScaledVector(right, -x).addScaledVector(up, y);
  }

  let flightStart = -99;
  function update(time, dt, camera) {
    const u = (time - flightStart) / DUR;
    const flying = u >= 0 && u <= 1;
    group.visible = flying;
    // age the trail
    for (let i = 0; i < N; i++) age[i] += dt;
    if (flying) {
      prev.copy(pathAt(Math.max(0, u - 0.002)));
      const p = pathAt(u);
      group.position.copy(p);
      // face along the path, but keep the silhouette side-on to the camera
      group.quaternion.copy(camera.quaternion);
      const dir = p.clone().sub(prev);
      const sx = dir.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion));
      const sy = dir.dot(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion));
      group.rotateZ(Math.atan2(sy, sx)); // the team faces +x, so this points them along the flight
      // gallop
      team.forEach((r, i) => {
        r.position.y = r.userData.baseY + Math.sin(time * 9 + i) * 0.05;
        for (const leg of r.userData.legs) leg.rotation.z = Math.sin(time * 9 + i * 0.7 + leg.userData.ph) * 0.55;
        if (r.userData.nose) r.userData.nose.scale.setScalar(0.45 + Math.sin(time * 6) * 0.08);
      });
      emitAcc += dt * 90;
      while (emitAcc > 1) {
        emitAcc -= 1;
        const back = new THREE.Vector3(-1.1 + Math.random() * 0.4, -0.2 + Math.random() * 0.5, 0).applyQuaternion(group.quaternion).multiplyScalar(scale);
        pos.set([p.x + back.x + (Math.random() - 0.5) * 0.6, p.y + back.y + (Math.random() - 0.5) * 0.6, p.z + back.z], head * 3);
        age[head] = 0; head = (head + 1) % N;
      }
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.age.needsUpdate = true;
    return flying ? u : -1;
  }

  return {
    group, trail, update,
    fly: (time) => { flightStart = time; },
    duration: DUR,
    flying: (time) => time - flightStart >= 0 && time - flightStart <= DUR,
  };
}
