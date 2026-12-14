// Live 3D scissors for the night close. Source file: bundle with
//   npx esbuild tools/scissors3d.src.js --bundle --minify --format=esm --target=es2020 --outfile=scissors3d.js
// The model (assets/scissors.glb) is built by Sculta from tools/scissors.sculta: millimetres, pivot screw at the
// origin, the two halves grouped as "half_a" / "half_b", the lock of hair as "strands" and the five cut-off pieces
// as "bit_0" ... "bit_4". This module only stages, lights and moves it.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  DirectionalLight, PointLight, HemisphereLight, Box3, Vector3, Group, MathUtils,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const smooth = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export async function mountScissors(container, { url = 'assets/scissors.glb', reduce = false, phone = false } = {}) {
  const canvas = container.querySelector('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;   // real reflections on steel and gold
  scene.add(new HemisphereLight(0x8e96f0, 0x2a1e14, 0.35));
  const key = new DirectionalLight(0xffe2b0, 2.1); key.position.set(3, 4, 5); scene.add(key);    // warm, like the mirror bulbs
  const rim = new DirectionalLight(0x8e96f0, 1.5); rim.position.set(-4, -1.5, -4); scene.add(rim); // Salon Desk blue rim
  const glow = new PointLight(0xffc874, 1.4, 30); glow.position.set(1.5, -1.2, 3.5); scene.add(glow);

  const camera = new PerspectiveCamera(30, 1, 0.01, 100);
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;

  // Stand the model up so its flat side faces the camera: its thinnest axis is the blade thickness (the hinge axis).
  const size = new Box3().setFromObject(model).getSize(new Vector3());
  const thin = ['x', 'y', 'z'].reduce((a, k) => (size[k] < size[a] ? k : a), 'x');
  if (thin === 'y') model.rotation.x = Math.PI / 2;
  if (thin === 'x') model.rotation.y = Math.PI / 2;
  const longest = Math.max(size.x, size.y, size.z);
  model.scale.setScalar(3.2 / longest);                       // about 3.2 units long, whatever the export units

  const holder = new Group();                                 // turns and floats; the pivot screw stays at its centre
  holder.add(model);
  scene.add(holder);
  model.updateMatrixWorld(true);
  const centre = new Box3().setFromObject(model).getCenter(new Vector3());
  model.position.sub(centre);                                 // frame the whole scissors, not just the pivot

  const node = (n) => model.getObjectByName(n);
  const halfA = node('half_a'), halfB = node('half_b');
  const bits = [0, 1, 2, 3, 4].map((i) => node('bit_' + i)).filter(Boolean);
  const hinge = thin;                                         // rotate the halves about the blade-thickness axis
  const home = bits.map((b) => ({ parent: b.parent, pos: b.position.clone(), quat: b.quaternion.clone() }));

  let progress = 0, shown = 0, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0, snippedAt = 0, running = false, raf = 0;
  const fall = bits.map((_, i) => ({ vx: (i - 2) * 0.12 + (Math.random() - 0.5) * 0.1, spin: (Math.random() - 0.5) * 6 }));

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit a 3.4-unit-wide model with margin, in whichever direction is tighter
    const fit = 3.6 / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(0, 0, Math.max(fit, fit / camera.aspect) * 1.05);
    camera.updateProjectionMatrix();
  }

  function pose(p, now) {
    const e = smooth(0, 1, p);
    const open = 0.66 * (1 - smooth(0.58, 0.9, p));          // wide open while arriving, snips shut near the end
    if (halfA) halfA.rotation[hinge] = open / 2;
    if (halfB) halfB.rotation[hinge] = -open / 2;
    // ends at a three-quarter turn (not flat-on) so the depth reads; a slow sway keeps it alive
    const sway = reduce ? 0 : Math.sin(now / 2400) * 0.07;
    holder.rotation.set(0.32 + tiltX, -1.2 + 0.78 * e + tiltY + sway, 0.5 - 0.66 * e);
    holder.scale.setScalar(0.72 + 0.28 * e);
    holder.position.y = reduce ? 0 : Math.sin(now / 1700) * 0.05;

    // the snip: the cut pieces drop away under gravity; scrolling back up puts them back
    if (open < 0.05 && !snippedAt) {
      snippedAt = now;
      bits.forEach((b) => scene.attach(b));
    } else if (open > 0.12 && snippedAt) {
      snippedAt = 0;
      bits.forEach((b, i) => { home[i].parent.add(b); b.position.copy(home[i].pos); b.quaternion.copy(home[i].quat); b.visible = true; });
    }
    if (snippedAt) {
      const t = (now - snippedAt) / 1000;
      bits.forEach((b, i) => {
        if (!b.userData.start) b.userData.start = b.position.clone();
        b.position.set(b.userData.start.x + fall[i].vx * t, b.userData.start.y - 2.4 * t * t, b.userData.start.z);
        b.rotation.z += 0.01 * fall[i].spin;
        b.visible = t < 1.6;
      });
    } else bits.forEach((b) => { delete b.userData.start; });
  }

  function frame(now) {
    shown += (progress - shown) * 0.14;                       // ease toward the scroll position
    tiltX += (aimX - tiltX) * 0.08; tiltY += (aimY - tiltY) * 0.08;
    pose(shown, now);
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  function start() { if (!running && !reduce && !document.hidden) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  resize();
  new ResizeObserver(() => { resize(); if (!running) renderer.render(scene, camera); }).observe(container);
  if (reduce) { shown = progress = 0.5; pose(0.5, 0); renderer.render(scene, camera); }   // one still frame
  else {
    new IntersectionObserver((es) => { es[0].isIntersecting ? start() : stop(); }).observe(container);
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  }
  container.classList.add('is-live');

  return {
    setProgress(p) { progress = MathUtils.clamp(p, 0, 1); if (!running && !reduce) { shown = progress; pose(shown, performance.now()); renderer.render(scene, camera); } },
    pointer(x, y) { aimY = x * 0.45; aimX = y * 0.25; },       // x, y in -0.5..0.5
    get frames() { return renderer.info.render.frame; },
    get running() { return running; },
  };
}
