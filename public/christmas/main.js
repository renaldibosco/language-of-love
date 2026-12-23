import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { makeSky, makeStars, makeMoon, makeAurora, makeGround, makeSparkle, makeForest, makeCabin, makeSmoke, makeSnowfall, groundHeight, glowTexture, MOON_DIR } from './scene/world.js';
import { makeSnowman } from './scene/snowman.js';
import { makeTree } from './scene/tree.js';
import { makeSanta } from './scene/santa.js';
import { makeFlakes } from './scene/flakes.js';
import { NOTES } from './scene/greetings.js';
import { Music } from './audio.js';

// ---------------------------------------------------------------- setup
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
const PR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(PR);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#0e1a3a', 0.021);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900);

// light: cold moonlight from the moon's side, a blue sky fill, and the warm lamps in the scene
const moonLight = new THREE.DirectionalLight('#c3d2ff', 1.55);
// it shines from the moon's side, but from higher up than the moon we see, so shadows stay short
moonLight.position.set(-0.55, 0.78, -0.42).normalize().multiplyScalar(30);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
Object.assign(moonLight.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 70 });
moonLight.shadow.bias = -0.0004; moonLight.shadow.normalBias = 0.03; moonLight.shadow.radius = 4;
scene.add(moonLight, moonLight.target);
const hemi = new THREE.HemisphereLight('#4a68b0', '#dfe8ff', 0.85);
scene.add(hemi);
const fill = new THREE.DirectionalLight('#7f9be0', 0.35); fill.position.set(6, 4, 9); scene.add(fill);

const sky = makeSky(), stars = makeStars(), moon = makeMoon(), aurora = makeAurora();
scene.add(sky, stars, moon, aurora);
const ground = makeGround(); scene.add(ground);
const sparkle = makeSparkle(); scene.add(sparkle);
const cabin = makeCabin(); cabin.position.set(8.5, groundHeight(8.5, -15), -15); cabin.rotation.y = -0.45; scene.add(cabin);
const smoke = makeSmoke(cabin.localToWorld(cabin.userData.chimneyTop.clone())); scene.add(smoke);
scene.add(makeForest([[8.5, -15, 6], [-2.5, -1, 5]]));
const snowman = makeSnowman(); scene.add(snowman.root);
const tree = makeTree(); scene.add(tree.group);
const santa = makeSanta(); scene.add(santa.group, santa.trail);
const flakes = makeFlakes(12); scene.add(flakes.group);
const snow = makeSnowfall(9000); scene.add(snow);

// puffs of snow when a ball lands
const puffTex = glowTexture('rgba(235,242,255,0.9)', 'rgba(235,242,255,0)', 128);
const puffs = [];
function puff(at, n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
    const a = Math.random() * Math.PI * 2, sp = (0.6 + Math.random() * 1.4) * power;
    s.position.copy(at);
    s.userData = { v: new THREE.Vector3(Math.cos(a) * sp, 0.6 + Math.random() * 1.4 * power, Math.sin(a) * sp), age: 0, life: 0.7 + Math.random() * 0.6, size: 0.08 + Math.random() * 0.14 };
    scene.add(s); puffs.push(s);
  }
}

// a reflection environment for the glass baubles: just the night sky with the moon and some warm points
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(makeSky());
  const m = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), new THREE.MeshBasicMaterial({ color: '#dfe7ff' }));
  m.position.copy(MOON_DIR).multiplyScalar(120); env.add(m);
  for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb35c' })); w.position.set(Math.cos(i) * 60, 5 + (i % 3) * 8, Math.sin(i) * 60); env.add(w); }
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ color: '#9fb2d9' })); g.rotation.x = -Math.PI / 2; g.position.y = -2; env.add(g);
  scene.environment = pmrem.fromScene(env, 0.03).texture;
  scene.environmentIntensity = 0.55;
}

// ---------------------------------------------------------------- camera: a short film, then yours
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.minDistance = 3.2; controls.maxDistance = 16;
controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.52;
controls.enablePan = false;
controls.target.set(-0.4, 1.35, -0.2);
controls.autoRotateSpeed = 0.35;
let userTookOver = false, lastTouch = -99;
controls.addEventListener('start', () => { userTookOver = true; lastTouch = clock.time; controls.autoRotate = false; });

const shots = [
  // time, position, target
  [0, [0.5, 6.4, 12.5], [0, 1.0, 0]],
  [3.0, [3.4, 2.9, 8.2], [0, 0.9, 0]],
  [6.2, [1.6, 2.3, 5.2], [0, 1.55, 0]],
  [9.8, [-0.6, 2.2, 4.8], [0, 1.75, 0]],
  [12.5, [2.4, 2.5, 8.6], [-0.8, 1.7, -0.5]],
  [16.0, [1.3, 2.2, 9.6], [-1.0, 2.35, -1.2]],
];
const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const smooth = (u) => u * u * (3 - 2 * u);
function filmCamera(t) {
  let i = 0; while (i < shots.length - 2 && t > shots[i + 1][0]) i++;
  const [t0, p0, q0] = shots[i], [t1, p1, q1] = shots[i + 1];
  const u = smooth(THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1));
  camera.position.set(...lerp3(p0, p1, u));
  controls.target.set(...lerp3(q0, q1, u));
  // on a wide screen, look a little higher so the moon sits below the title, not behind it
  if (camera.aspect > 1) controls.target.y += 0.85 * smooth(THREE.MathUtils.clamp((t - 11) / 4, 0, 1));
  camera.lookAt(controls.target);
}

// ---------------------------------------------------------------- the clock
// t = seconds since the story started. ?t=12 starts at second 12, &pause=1 freezes it there.
const clock = { time: 0, started: false, paused: params.has('pause'), speed: 1 };
const startAt = parseFloat(params.get('t') || '0');

const music = new Music();
const ui = {
  start: document.getElementById('start'), go: document.getElementById('go'),
  greeting: document.getElementById('greeting'), to: document.getElementById('toName'), from: document.getElementById('fromLine'),
  card: document.getElementById('card'), hint: document.getElementById('hint'),
  sound: document.getElementById('sound'), replay: document.getElementById('replay'), more: document.getElementById('more'), lights: document.getElementById('lights'),
};
const clean = (s) => (s || '').replace(/[<>]/g, '').trim().slice(0, 28);
const toName = clean(params.get('to')), fromName = clean(params.get('from'));
if (toName) ui.to.textContent = `, ${toName}`;
if (fromName) ui.from.textContent = `with love, ${fromName}`;
document.title = toName ? `Merry Christmas, ${toName}` : 'Merry Christmas';

let soundOn = true;
try { soundOn = localStorage.getItem('xmas-sound') !== 'off'; } catch (e) { /* storage blocked: sound stays on */ }
function setSound(on) {
  soundOn = on; music.setOn(on);
  ui.sound.textContent = on ? '🔊' : '🔇';
  ui.sound.setAttribute('aria-label', on ? 'Sound on. Tap to mute' : 'Sound off. Tap to turn on');
  try { localStorage.setItem('xmas-sound', on ? 'on' : 'off'); } catch (e) { /* private mode */ }
}

function begin() {
  if (clock.started) return;
  clock.started = true; clock.time = startAt;
  ui.start.classList.add('gone');
  music.setOn(soundOn);
  music.start();
  setSound(soundOn);
}
ui.go.addEventListener('click', begin);
ui.sound.addEventListener('click', () => { music.resume(); setSound(!soundOn); if (soundOn && !music.playing) music.start(); });
ui.replay.addEventListener('click', () => { clock.time = 0; userTookOver = false; landed.clear(); puffs.forEach((p) => scene.remove(p)); puffs.length = 0; ui.greeting.classList.remove('show'); nextSanta = 14; });
let snowBoost = 0;
ui.more.addEventListener('click', () => { snowBoost = snowBoost ? 0 : 1; ui.more.classList.toggle('on', !!snowBoost); if (music.ctx) music.sparkle(); });
let lightMode = 0;
ui.lights.addEventListener('click', () => { lightMode = (lightMode + 1) % 3; if (music.ctx) music.chime(); });
if (params.has('autostart') || params.has('t')) begin();

// ---------------------------------------------------------------- taps
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]), quick = performance.now() - down[2] < 450;
  down = null;
  if (moved > 8 || !quick || !clock.started) return;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const word = flakes.pick(ray);
  if (word) { showCard(word); return; }
  if (ray.intersectObjects(snowman.meshes, false).length) {
    snowman.wave(clock.time);
    if (music.ctx) { music.chime(); music.jingle(music.ctx.currentTime + 0.1, 0.06); }
    puff(snowman.headTop.clone(), 16, 0.6);
    return;
  }
  if (ray.intersectObjects(tree.hitMeshes, false).length) {
    lightMode = (lightMode + 1) % 3; if (music.ctx) music.sparkle();
  }
});

let cardTimer = 0;
function showCard(it) {
  const g = it.g;
  it.pulse = clock.time;
  ui.card.querySelector('.lang').textContent = g.lang;
  const ph = ui.card.querySelector('.phrase');
  ph.textContent = g.text; ph.style.fontFamily = `'${g.font}', 'Noto Sans', sans-serif`; ph.dir = g.rtl ? 'rtl' : 'ltr';
  ui.card.querySelector('.say').textContent = g.say;
  const note = ui.card.querySelector('.note');
  note.textContent = NOTES[g.lang] || ''; note.hidden = !NOTES[g.lang];
  ui.card.hidden = false; ui.card.classList.remove('pop'); void ui.card.offsetWidth; ui.card.classList.add('pop');
  if (music.ctx) music.chime();
  clearTimeout(cardTimer); cardTimer = setTimeout(() => { ui.card.hidden = true; }, 6500);
}
ui.card.addEventListener('click', () => { ui.card.hidden = true; });

// ---------------------------------------------------------------- loop
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // portrait phones: widen the view so the snowman and the tree both fit
  camera.fov = w < h ? 58 : 46;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

const landed = new Set();
let nextSanta = 14, last = performance.now();
const uniformsPR = [stars, sparkle, snow].map((o) => o.material.uniforms.pr);
uniformsPR.forEach((u) => { u.value = PR; });
tree.group.children.forEach((c) => { if (c.material && c.material.uniforms && c.material.uniforms.pr) c.material.uniforms.pr.value = PR; });
santa.trail.material.uniforms.pr.value = PR;
// draw the 46 greetings only once their fonts have arrived, or they come out as empty boxes
flakes.prewarm().then(() => { flakes.ready = true; });

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (clock.started && !clock.paused) clock.time += dt * clock.speed;
  render(dt);
  requestAnimationFrame(frame);
}

function render(dt) {
  const t = clock.time;
  const time = t; // one clock drives everything, so ?t= shows exactly that moment
  // the film camera, until the person drags
  if (!userTookOver) {
    filmCamera(t);
    if (t > 16) { controls.autoRotate = true; }
  } else if (clock.time - lastTouch > 10) {
    controls.autoRotate = true;
  }
  controls.update(dt);

  const fadeIn = THREE.MathUtils.clamp(t / 2.2, 0, 1);
  renderer.toneMappingExposure = 0.25 + 0.8 * fadeIn;
  stars.material.uniforms.time.value = time; stars.material.uniforms.fade.value = 0.4 + 0.6 * fadeIn;
  aurora.userData.mat.uniforms.time.value = time; aurora.userData.mat.uniforms.fade.value = THREE.MathUtils.clamp((t - 11) / 4, 0, 1) * 0.9;
  sparkle.material.uniforms.time.value = time; sparkle.material.uniforms.camPos.value.copy(camera.position);
  snow.material.uniforms.time.value = time; snow.material.uniforms.centre.value.copy(controls.target);
  snow.material.uniforms.fade.value = 0.75 + snowBoost * 0.25;
  snow.geometry.setDrawRange(0, snowBoost ? 9000 : 5200);
  snow.material.uniforms.wind.value = 0.25 + snowBoost * 0.35;
  smoke.userData.update(time);

  snowman.update(t, dt, time);
  tree.update(t, time, lightMode);
  flakes.update(time, flakes.ready ? THREE.MathUtils.clamp((t - 12) / 2, 0, 1) : 0);
  snowman.landings.forEach((lt, i) => {
    if (t >= lt && t < lt + 0.5 && !landed.has(i)) {
      landed.add(i);
      puff(new THREE.Vector3(...snowman.puffs[i]), i === 0 ? 30 : 20, i === 0 ? 1 : 0.6);
      if (music.ctx) music.thump(i === 0 ? 0.7 : 0.5);
    }
  });
  for (let i = puffs.length - 1; i >= 0; i--) {
    const s = puffs[i], d = s.userData; d.age += dt;
    d.v.y -= 3.2 * dt; d.v.multiplyScalar(1 - dt * 1.8);
    s.position.addScaledVector(d.v, dt);
    if (s.position.y < 0.05) s.position.y = 0.05;
    const u = d.age / d.life;
    s.scale.setScalar(d.size * (1 + u * 2.5)); s.material.opacity = Math.max(0, 1 - u) * 0.8;
    if (u >= 1) { scene.remove(s); puffs.splice(i, 1); }
  }
  // the greeting, once the star is lit
  ui.greeting.classList.toggle('show', t > 12.3);
  ui.hint.classList.toggle('show', t > 15 && t < 34);
  // Santa crosses the moon at 14 s and then every 30 s
  if (t >= nextSanta) {
    santa.fly(time); nextSanta += 30;
    if (music.ctx) music.sleighBells(santa.duration);
  }
  santa.update(time, dt, camera);
  renderer.render(scene, camera);
}

// for testing and for filming: jump to any moment and draw just that frame
window.__xmas = {
  fontsReady: () => !!flakes.ready,
  seek(t) { clock.time = t; clock.started = true; },
  pause() { clock.paused = true; }, play() { clock.paused = false; },
  render(dt = 1 / 30) { render(dt); },
  step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) { clock.time += dt; render(dt); } },
  fly() { santa.fly(clock.time); },
  tap(name) { if (name === 'snowman') snowman.wave(clock.time); },
  card(i = 0) { showCard(flakes.items[i]); },
  info: () => ({ time: clock.time, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
};
if (params.has('noloop')) { render(0); } else { requestAnimationFrame(frame); }
