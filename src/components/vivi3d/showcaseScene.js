/**
 * Mostruário 3D da Vivi Naturalis: a embalagem do produto flutua girando
 * devagar, com sombra suave e luz de estúdio. Troca entre os produtos de
 * brand.copy.showcase3d. Carregado sob demanda (import()).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCapsules, buildContactShadow, buildPackage } from './packaging.js';
export { packagingForProduct } from './catalogPackaging.js';

const easeOutBack = (t) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
const easeInCubic = (t) => t * t * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load("400 64px 'Parisienne'"),
      document.fonts.load("700 64px 'Inter'"),
      document.fonts.load("500 64px 'Inter'"),
    ]);
    await document.fonts.ready;
  } catch {
    /* segue com a fonte de fallback */
  }
}

function makeRenderer(canvas, { alpha = true, preserve = false } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: preserve,
  });
  renderer.debug.checkShaderErrors = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral preserva a cor real das embalagens e dos rótulos (o ACES desbota).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

/** Luz de estúdio com contraste: key forte, fill fraco, recorte colorido. */
function studio(scene, renderer, { rimColor = '#ffd8c8' } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.42;

  const key = new THREE.DirectionalLight('#fff8ef', 3.4);
  key.position.set(-7, 12, 11);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -14;
  key.shadow.camera.right = 14;
  key.shadow.camera.top = 16;
  key.shadow.camera.bottom = -10;
  key.shadow.camera.far = 60;
  key.shadow.radius = 10;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  // recorte nas bordas (desenha o contorno da embalagem contra o fundo)
  const rim = new THREE.DirectionalLight(rimColor, 3.0);
  rim.position.set(10, 7, -8);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#ffffff', 1.4);
  rim2.position.set(-10, 4, -6);
  scene.add(rim2);

  const fill = new THREE.HemisphereLight('#ffffff', '#3b3026', 0.35);
  scene.add(fill);
  return { key, rim, rim2, fill };
}

function packHeight(pack) {
  return pack.userData.height * pack.scale.y;
}

/**
 * @param {HTMLElement} host  elemento que recebe o <canvas>
 * @param {object} opts
 *   items: configs das embalagens
 *   reducedMotion: sem giro/troca automáticos
 *   interval: ms entre produtos
 *   onChange(index): produto atual mudou
 *   onInteract(): primeira vez que a pessoa arrasta
 *   frame: { top, bottom } fração do quadro coberta por botões/card (0–1)
 */
export async function createShowcase(host, opts = {}) {
  const {
    items = [],
    reducedMotion = false,
    interval = 6500,
    onChange,
    onInteract,
    accent = '#E87363',
    frame = { top: 0.12, bottom: 0.24 },
  } = opts;
  await fontsReady();

  const canvas = document.createElement('canvas');
  canvas.className = 'vivi3d-canvas';
  host.appendChild(canvas);
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const lights = studio(scene, renderer);

  const camera = new THREE.PerspectiveCamera(24, 4 / 5, 0.1, 200);
  const target = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  let dist = 40;
  let desiredDist = 40;

  // chão invisível: só recebe a sombra
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ color: '#2b1d12', opacity: 0.18 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const turntable = new THREE.Group();
  scene.add(turntable);
  const contact = buildContactShadow(4.2, 0.55);
  scene.add(contact);
  const capsules = buildCapsules(6, [accent, '#fbf7f0']);
  capsules.scale.setScalar(0.9);
  scene.add(capsules);

  const cache = new Map();
  const getPack = (i) => {
    if (!cache.has(i)) {
      const pack = buildPackage(items[i]);
      pack.visible = false;
      turntable.add(pack);
      cache.set(i, pack);
    }
    return cache.get(i);
  };

  // estado
  let index = 0;
  let current = getPack(0);
  current.visible = true;
  let outgoing = null;
  let swapT = 1;
  let lastSwitch = performance.now();
  let rotY = -0.45;
  let velocity = 0;
  let dragging = false;
  let lastX = 0;
  let interacted = false;
  let tiltX = 0;
  let tiltY = 0;
  let visible = true;
  let running = true;
  let raf = 0;
  const clock = new THREE.Clock();

  /** Enquadra o produto atual na área livre (entre botões e card). */
  function frameFor(pack) {
    const h = packHeight(pack);
    const r = pack.userData.radius * pack.scale.x;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const free = Math.max(0.4, 1 - frame.top - frame.bottom);
    // altura visível necessária para o produto ocupar ~78% da área livre
    const needH = (h + 1.6) / (free * 0.78);
    const needW = (r * 2 + 2.4) / 0.82;
    const dH = needH / 2 / Math.tan(vFov / 2);
    const dW = needW / 2 / (Math.tan(vFov / 2) * camera.aspect);
    desiredDist = Math.max(dH, dW);
    // desloca o alvo para o produto ficar centrado na área livre
    const visibleH = 2 * desiredDist * Math.tan(vFov / 2);
    const offset = (frame.bottom - frame.top) / 2 * visibleH;
    desiredTarget.set(0, h * 0.5 + 0.4 - offset, 0);
  }

  function resize() {
    const w = host.clientWidth || 400;
    const h = host.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameFor(current);
  }
  resize();
  dist = desiredDist;
  target.copy(desiredTarget);
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  function show(next, direction = 1) {
    if (next === index || !items.length) return;
    next = (next + items.length) % items.length;
    if (outgoing) outgoing.visible = false;
    outgoing = current;
    current = getPack(next);
    current.visible = true;
    index = next;
    swapT = reducedMotion ? 1 : 0;
    if (reducedMotion && outgoing) {
      outgoing.visible = false;
      outgoing = null;
    }
    const rc = items[next].rim || items[next].label?.accent;
    if (rc) lights.rim.color.set(rc).lerp(new THREE.Color('#ffffff'), 0.35);
    frameFor(current);
    lastSwitch = performance.now();
    onChange?.(index);
    if (!running) renderOnce();
  }

  // arrastar para girar
  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
    if (!interacted) {
      interacted = true;
      onInteract?.();
    }
  };
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    tiltX = ((e.clientX - r.left) / r.width - 0.5) * 2;
    tiltY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    rotY += dx * 0.012;
    velocity = dx * 0.012 * 60;
    lastSwitch = performance.now();
    if (!running) renderOnce();
  };
  const onUp = () => {
    dragging = false;
  };
  const onLeave = () => {
    tiltX = 0;
    tiltY = 0;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && running && !raf) loop();
  }, { threshold: 0.05 });
  io.observe(host);
  const onVis = () => {
    if (!document.hidden && visible && running && !raf) {
      clock.getDelta();
      loop();
    }
  };
  document.addEventListener('visibilitychange', onVis);

  const baseScale = (pack) => pack.userData.cfg.scale || (pack.userData.cfg.kind === 'dropper' ? 1.05 : 1);

  function update(dt, t) {
    if (!dragging) {
      velocity *= Math.pow(0.04, dt);
      rotY += (reducedMotion ? 0 : 0.38) * dt + velocity * dt;
    }
    turntable.rotation.y = rotY;

    // flutuação
    const lift = reducedMotion ? 0.5 : 0.55 + Math.sin(t * 1.25) * 0.22;

    if (swapT < 1) {
      swapT = clamp01(swapT + dt / 0.95);
      const tOut = clamp01(swapT / 0.42);
      if (outgoing) {
        const e = easeInCubic(tOut);
        outgoing.position.y = lift + e * 10;
        outgoing.rotation.y = e * 2.6;
        outgoing.scale.setScalar(baseScale(outgoing) * (1 - e * 0.6));
        if (tOut >= 1) {
          outgoing.visible = false;
          outgoing.position.y = 0;
          outgoing.rotation.y = 0;
          outgoing.scale.setScalar(baseScale(outgoing));
          outgoing = null;
        }
      }
      const tIn = clamp01((swapT - 0.28) / 0.72);
      const e = easeOutBack(tIn);
      current.position.y = lift + (1 - e) * 11;
      current.rotation.y = (1 - tIn) * -1.8;
      current.scale.setScalar(baseScale(current) * (0.6 + 0.4 * e));
    } else {
      current.position.y = lift;
      current.rotation.x = reducedMotion ? 0 : Math.sin(t * 0.8) * 0.035;
    }

    // sombra de contato acompanha a altura (mais longe = mais suave)
    const k = 1 - clamp01((current.position.y - 0.3) / 6);
    contact.material.opacity = 0.25 + 0.75 * k;
    contact.scale.setScalar((current.userData.radius * current.scale.x) / 4.2 * (1.2 - 0.3 * k));

    capsules.userData.tick(reducedMotion ? 0 : t, reducedMotion ? 0 : dt);
    // líquido dos frascos balança conforme o giro
    current.userData.tick?.(t, reducedMotion ? 0 : 0.38 + velocity);
    outgoing?.userData.tick?.(t, 2);

    // câmera: aproxima suave quando o produto muda, leve paralaxe do mouse
    const ease = reducedMotion ? 1 : 1 - Math.pow(0.015, dt);
    dist += (desiredDist - dist) * ease;
    target.lerp(desiredTarget, ease);
    const yaw = tiltX * 0.14;
    const pitch = 0.1 - tiltY * 0.05;
    const desired = new THREE.Vector3(
      Math.sin(yaw) * dist * Math.cos(pitch),
      target.y + Math.sin(pitch) * dist,
      Math.cos(yaw) * dist * Math.cos(pitch),
    );
    camera.position.lerp(desired, reducedMotion ? 1 : 1 - Math.pow(0.02, dt));
    camera.lookAt(target);

    if (!reducedMotion && !dragging && items.length > 1 && performance.now() - lastSwitch > interval) {
      show(index + 1, 1);
    }
  }

  function renderOnce() {
    update(0, clock.elapsedTime);
    renderer.render(scene, camera);
  }

  function loop() {
    raf = 0;
    if (!running || !visible || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    update(dt, clock.elapsedTime);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  camera.position.set(0, target.y + 2, dist);
  camera.lookAt(target);
  if (reducedMotion) {
    running = false;
    renderOnce();
  } else {
    loop();
  }

  return {
    canvas,
    show,
    get index() {
      return index;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((mt) => {
          mt.map?.dispose?.();
          mt.dispose?.();
        });
      });
      scene.environment?.dispose?.();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/**
 * Foto de estúdio de uma embalagem (para o card/página do produto).
 * Devolve um Blob PNG; usado para gerar os arquivos de
 * clients/<slug>/public/assets/products/ e media/renders-3d/.
 */
export async function renderStill(cfg, { width = 1200, height = 1600, background = ['#f7f2ea', '#e6d9c6'], angle = -0.32, transparent = false } = {}) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  const renderer = makeRenderer(canvas, { alpha: transparent, preserve: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = 16;
  bg.height = 512;
  const bctx = bg.getContext('2d');
  const grd = bctx.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, background[0]);
  grd.addColorStop(1, background[1]);
  bctx.fillStyle = grd;
  bctx.fillRect(0, 0, 16, 512);
  const bgTex = new THREE.CanvasTexture(bg);
  bgTex.colorSpace = THREE.SRGBColorSpace;
  if (!transparent) scene.background = bgTex;
  const lights = studio(scene, renderer);
  // recorte colorido, exceto no creme (o creme branco não pode ficar rosado)
  if (cfg.label?.accent && cfg.kind !== 'cream') lights.rim.color.set(cfg.label.accent).lerp(new THREE.Color('#ffffff'), 0.35);
  else lights.rim.color.set('#ffffff');
  lights.key.shadow.normalBias = 0.05;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ color: '#3a2a18', opacity: 0.2 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const pack = buildPackage(cfg);
  pack.rotation.y = angle;
  scene.add(pack);
  // centraliza pela caixa real do objeto (o pote de creme tem a tampa ao lado)
  const box = new THREE.Box3().setFromObject(pack);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  pack.position.x -= c.x;
  pack.position.z -= c.z;
  const footprint = Math.max(size.x, size.z) / 2;
  scene.add(buildContactShadow(Math.min(footprint, pack.userData.radius * pack.scale.x), cfg.kind === 'dropper' ? 0.5 : 0.6));

  // cápsulas soltas na frente do pote de cápsulas
  if (cfg.kind === 'capsules') {
    const caps = buildCapsules(3, [cfg.scatter || '#E87363', '#fbf7f0']);
    caps.children.forEach((cap, i) => {
      cap.position.set(-2.2 + i * 1.6, 0.32, 3.6 + (i % 2) * 0.7);
      cap.rotation.set(Math.PI / 2, 0, 0.5 + i * 1.1);
    });
    scene.add(caps);
  }

  const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 200);
  const objH = size.y;
  const target = new THREE.Vector3(0, objH * 0.45, cfg.kind === 'capsules' ? 0.6 : 0);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const wide = Math.max(size.x, size.z, cfg.kind === 'capsules' ? 7 : 0);
  // creme: câmera mais alta para mostrar o produto dentro do pote
  const pitch = cfg.kind === 'cream' ? 0.62 : cfg.kind === 'box' ? 0.12 : 0.16;
  const fill = cfg.kind === 'cream' ? 1.85 : 1.42;
  const dist = Math.max((objH * fill) / 2 / Math.tan(vFov / 2), (wide + 2.2) / 2 / (Math.tan(vFov / 2) * camera.aspect));
  camera.position.set(0, target.y + dist * Math.sin(pitch), dist * Math.cos(pitch));
  camera.lookAt(target);
  renderer.render(scene, camera);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  renderer.dispose();
  return blob;
}

/**
 * Visualizador de UMA embalagem (ex.: card da Fórmula personalizada):
 * gira devagar sozinho, dá para arrastar com inércia e um toque dá uma volta.
 * Fundo transparente; enquadra o produto inteiro em qualquer proporção.
 */
export async function createViewer(host, cfg, { reducedMotion = false, pitch, rimColor } = {}) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  canvas.className = 'vivi3d-viewer';
  host.appendChild(canvas);
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  // mesma luz do mostruário do hero: key forte, recorte colorido, contraste
  const lights = studio(scene, renderer);
  const setRim = (c) => lights.rim.color.set(c || '#ffffff').lerp(new THREE.Color('#ffffff'), 0.35);
  setRim(rimColor || cfg.rim || cfg.label?.accent);
  lights.key.shadow.normalBias = 0.05;
  // card pequeno e claro: luz mais suave para o branco não ofuscar
  lights.key.intensity = 2.4;
  lights.rim.intensity = 2.2;
  lights.rim2.intensity = 0.8;
  scene.environmentIntensity = 0.32;
  renderer.toneMappingExposure = 0.92;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#2b1d12', opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const spinner = new THREE.Group();
  scene.add(spinner);
  let pack = null;
  let contact = null;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  const target = new THREE.Vector3();
  let fit = { dist: 30, y: 2 };
  const camPitch = pitch ?? (cfg.kind === 'cream' ? 0.5 : 0.16);

  function setConfig(next) {
    if (pack) {
      spinner.remove(pack);
      pack.traverse((o) => {
        o.geometry?.dispose?.();
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
          m.map?.dispose?.();
          m.dispose?.();
        });
      });
    }
    if (contact) scene.remove(contact);
    pack = buildPackage(next);
    pack.userData.setOpen?.(1);
    // centraliza no eixo de giro pela caixa real (tampa ao lado no pote de creme)
    const box = new THREE.Box3().setFromObject(pack);
    const c = box.getCenter(new THREE.Vector3());
    pack.position.x -= c.x;
    pack.position.z -= c.z;
    spinner.add(pack);
    const size = box.getSize(new THREE.Vector3());
    // raio horizontal máximo durante o giro
    const rH = Math.hypot(size.x, size.z) / 2;
    contact = buildContactShadow(Math.min(rH, pack.userData.radius), 0.5);
    scene.add(contact);
    pack.userData.fitInfo = { rH, h: size.y };
    pack.userData.setOpen?.(0);
    frame();
  }

  function frame() {
    if (!pack) return;
    const { rH, h } = pack.userData.fitInfo;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tanV = Math.tan(vFov / 2);
    // altura aparente (inclinação da câmera mostra o topo) e largura do giro
    const apparentH = h * Math.cos(camPitch) + 2 * rH * Math.sin(camPitch);
    // potes baixos (creme) ficam bem com o alvo mais baixo; frascos altos, centralizados
    const low = h < 2.4 * rH;
    const dH = (apparentH * (low ? 0.98 : 1.1)) / 2 / tanV;
    const dW = (2 * rH * 0.94) / 2 / (tanV * camera.aspect);
    // a borda mais próxima da câmera fica rH à frente do centro: pequena folga
    fit = { dist: Math.max(dH, dW) + rH * 0.2, y: h * (low ? 0.38 : 0.5) };
    target.set(0, fit.y, 0);
  }

  function resize() {
    const w = host.clientWidth || 300;
    const h = host.clientHeight || 150;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frame();
  }

  setConfig(cfg);
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let rotY = -0.5;
  let vel = 0;
  let spin = 0; // volta extra ao tocar
  let openT = 0;
  let openTarget = 0;
  let dragging = false;
  let moved = 0;
  let lastX = 0;
  let visible = true;
  let raf = 0;
  const clock = new THREE.Clock();

  const onDown = (e) => {
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved += Math.abs(dx);
    rotY += dx * 0.014;
    vel = dx * 0.014 * 60;
    if (!raf) render();
  };
  const onUp = () => {
    if (dragging && moved < 4) spin += Math.PI * 2; // toque: uma volta completa
    dragging = false;
    if (!raf) loop();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) loop();
  });
  io.observe(host);

  function render() {
    spinner.rotation.y = rotY;
    camera.position.set(0, target.y + Math.sin(camPitch) * fit.dist, Math.cos(camPitch) * fit.dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  function loop() {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!dragging) {
      vel *= Math.pow(0.05, dt);
      const step = Math.min(spin, dt * 7);
      spin -= step;
      rotY += (reducedMotion ? 0 : 0.45) * dt + vel * dt + step;
    }
    pack?.userData.tick?.(clock.elapsedTime, reducedMotion ? 0 : 0.45 + vel + (spin > 0 ? 6 : 0));
    if (pack?.userData.setOpen && Math.abs(openTarget - openT) > 0.001) {
      openT += (openTarget - openT) * (reducedMotion ? 1 : Math.min(1, dt * 7));
      pack.userData.setOpen(openT);
    }
    render();
    const idle = reducedMotion && !dragging && Math.abs(vel) < 0.001 && spin <= 0 && Math.abs(openTarget - openT) <= 0.001;
    if (!idle) raf = requestAnimationFrame(loop);
  }
  loop();

  return {
    setConfig(next) {
      setRim(next.rim || next.label?.accent);
      setConfig(next);
      openT = 0;
      if (!raf) loop();
    },
    setOpen(open) {
      openTarget = open ? 1 : 0;
      if (!raf) loop();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
          m.map?.dispose?.();
          m.dispose?.();
        });
      });
      scene.environment?.dispose?.();
      renderer.dispose();
      canvas.remove();
    },
  };
}
