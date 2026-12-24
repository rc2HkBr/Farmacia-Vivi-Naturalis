/**
 * Vitrine 3D do Shake Morosil: pote preto com as medidas da foto do produto e o
 * rótulo real como textura (public/assets/3d/rotulo-shake-morosil.webp), sobre um
 * pedestal, com fatias de laranja moro (origem do Morosil) e folhas em volta.
 * Mesma interface de createShowcase (showcaseScene.js). Carregado sob demanda.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;

/** Aleatório com semente: a composição é a mesma em toda visita. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/* ───────────────────────── pote ───────────────────────── */

const R = 4; // raio do corpo (cm); 1 cm = 80,5 px na foto
const LABEL = { from: -1.077, to: 1.144, height: 3.62, y: 4.46 };
const JAR_HEIGHT = 9.72;

/** Contorno com cantos arredondados de verdade, sem as ondas de uma spline. */
function lathe(corners, segments = 192) {
  const path = new THREE.Path();
  const [first, ...rest] = corners;
  path.moveTo(first[0], first[1]);
  rest.forEach(([x, y, radius = 0], i) => {
    const next = rest[i + 1];
    if (!radius || !next) {
      path.lineTo(x, y);
      return;
    }
    const corner = new THREE.Vector2(x, y);
    const prev = path.currentPoint.clone();
    const a = corner.clone().add(prev.sub(corner).setLength(radius));
    const b = corner.clone().add(new THREE.Vector2(next[0], next[1]).sub(corner).setLength(radius));
    path.lineTo(a.x, a.y);
    path.quadraticCurveTo(x, y, b.x, b.y);
  });
  return new THREE.LatheGeometry(path.getPoints(14), segments);
}

/** Faixa serrilhada da tampa: relevo na própria malha, sem peças soltas. */
function ribbedBand(radius, y0, y1, ribs = 168) {
  const perRib = 8;
  const geo = new THREE.CylinderGeometry(radius, radius, y1 - y0, ribs * perRib, 6, true);
  const pos = geo.attributes.position;
  const cols = ribs * perRib + 1;
  for (let i = 0; i < pos.count; i++) {
    const phase = ((i % cols) % perRib) / perRib;
    const row = Math.floor(i / cols) / 6;
    const ends = Math.min(1, Math.min(row, 1 - row) * 6);
    const relief = Math.max(0, Math.sin(phase * Math.PI)) ** 0.7 * 0.052 * ends;
    const k = (radius + relief) / radius;
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  // a costura do cilindro precisa da mesma normal dos dois lados
  const n = geo.attributes.normal;
  for (let r = 0; r <= 6; r++) {
    const a = r * cols;
    const b = a + cols - 1;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

function buildJar(labelMap) {
  const jar = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#1a1c1e', roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.4, envMapIntensity: 1.05,
  });
  const capMat = new THREE.MeshPhysicalMaterial({
    color: '#1b1d1f', roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 1.1,
  });
  const add = (geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    jar.add(mesh);
    return mesh;
  };

  add(lathe([[0, 0.06], [3.3, 0.06], [3.42, 0, 0.05], [R, 0, 0.55], [R, 7.56, 0.3], [3.72, 7.62, 0.06], [3.72, 9.2]]), bodyMat);
  // lacre: anel liso separado da tampa por uma fresta
  add(lathe([[3.7, 7.7], [3.96, 7.7, 0.05], [3.97, 8.22, 0.05], [3.7, 8.22]]), capMat);
  // tampa: aba lisa, serrilhado e topo com borda arredondada
  add(lathe([[3.6, 8.28], [3.98, 8.28, 0.05], [3.98, 8.44, 0.04], [3.9, 8.46]]), capMat);
  add(ribbedBand(3.9, 8.45, 9.36), capMat);
  add(lathe([[3.9, 9.35], [3.94, 9.37, 0.02], [3.9, JAR_HEIGHT, 0.3], [3.35, JAR_HEIGHT, 0.08], [3.28, 9.66, 0.05], [0, 9.66]]), capMat);

  const label = add(
    new THREE.CylinderGeometry(R + 0.014, R + 0.014, LABEL.height, 160, 1, true, LABEL.from, LABEL.to - LABEL.from),
    new THREE.MeshPhysicalMaterial({
      map: labelMap, transparent: true, alphaTest: 0.4, roughness: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.5, envMapIntensity: 0.5,
    }),
  );
  label.position.y = LABEL.y;
  label.castShadow = false;
  return jar;
}

/* ───────────────────────── laranja moro e folhas ───────────────────────── */

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Corte da laranja moro: casca, parte branca e gomos vermelhos com as bolsas de suco. */
function moroFace(seed) {
  const rnd = seeded(seed);
  return canvasTexture(1024, (ctx, s) => {
    const c = s / 2;
    ctx.fillStyle = '#e2641c';
    ctx.fillRect(0, 0, s, s);
    ctx.beginPath();
    ctx.arc(c, c, c * 0.955, 0, TAU);
    ctx.fillStyle = '#f8dcb6';
    ctx.fill();
    const n = 10;
    const rMax = c * 0.86;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + 0.035;
      const a1 = ((i + 1) / n) * TAU - 0.035;
      const mid = (a0 + a1) / 2;
      const tip = c * 0.075;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(mid) * tip, c + Math.sin(mid) * tip);
      ctx.lineTo(c + Math.cos(a0) * rMax * 0.93, c + Math.sin(a0) * rMax * 0.93);
      ctx.quadraticCurveTo(c + Math.cos(a0) * rMax * 1.01, c + Math.sin(a0) * rMax * 1.01, c + Math.cos(a0 + 0.08) * rMax, c + Math.sin(a0 + 0.08) * rMax);
      ctx.arc(c, c, rMax, a0 + 0.08, a1 - 0.08);
      ctx.quadraticCurveTo(c + Math.cos(a1) * rMax * 1.01, c + Math.sin(a1) * rMax * 1.01, c + Math.cos(a1) * rMax * 0.93, c + Math.sin(a1) * rMax * 0.93);
      ctx.closePath();
      ctx.clip();
      const g = ctx.createRadialGradient(c, c, tip, c, c, rMax);
      g.addColorStop(0, '#f0752c');
      g.addColorStop(0.35 + rnd() * 0.15, '#d6301f');
      g.addColorStop(1, '#8d0f1d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // bolsas de suco: gotas alongadas que apontam para o centro
      for (let k = 0; k < 150; k++) {
        const a = a0 + rnd() * (a1 - a0);
        const r = tip + rnd() ** 0.7 * (rMax - tip);
        const len = 22 + rnd() * 46;
        ctx.save();
        ctx.translate(c + Math.cos(a) * r, c + Math.sin(a) * r);
        ctx.rotate(a + (rnd() - 0.5) * 0.3);
        ctx.beginPath();
        ctx.ellipse(0, 0, len, 5 + rnd() * 7, 0, 0, TAU);
        const tone = rnd();
        ctx.fillStyle = tone > 0.62 ? 'rgba(255,150,86,0.2)' : tone > 0.3 ? 'rgba(236,64,40,0.24)' : 'rgba(92,4,22,0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,196,150,0.13)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  });
}

function buildSlices() {
  const group = new THREE.Group();
  const radius = 1.75;
  const half = 0.17;
  const side = lathe([[radius - 0.1, -half], [radius, -half, 0.07], [radius, half, 0.07], [radius - 0.1, half]], 96);
  const rind = new THREE.MeshPhysicalMaterial({ color: '#e0601a', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const disc = new THREE.CircleGeometry(radius - 0.05, 96);
  // [x, y, z, escala, inclinação x, inclinação y, giro, semente]
  const spots = [
    [-5.1, 9.0, -1.6, 1.0, 0.12, 0.42, 0.3, 11],
    [5.55, 6.1, -2.2, 1.12, -0.16, -0.36, 1.4, 29],
    [-5.2, 2.0, 2.2, 0.66, 0.2, 0.5, 2.2, 47],
  ];
  spots.forEach(([x, y, z, scale, rx, ry, rz, seed], i) => {
    const face = moroFace(seed);
    const pulp = new THREE.MeshPhysicalMaterial({
      map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.16, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12,
    });
    const slice = new THREE.Group();
    const ring = new THREE.Mesh(side, rind);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = true;
    const front = new THREE.Mesh(disc, pulp);
    front.position.z = half - 0.005;
    const back = new THREE.Mesh(disc, pulp);
    back.position.z = -half + 0.005;
    back.rotation.y = Math.PI;
    slice.add(ring, front, back);
    slice.scale.setScalar(scale);
    slice.userData = { x, y, z, rx, ry, rz, phase: i * 2.1, delay: 0.25 + i * 0.12 };
    group.add(slice);
  });
  return group;
}

function leafGeometry() {
  const geo = new THREE.PlaneGeometry(1, 2.5, 14, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = pos.getY(i) / 2.5 + 0.5;
    const u = pos.getX(i) * 2;
    const width = Math.sin(Math.PI * v ** 0.82) ** 0.85 * 0.56;
    pos.setX(i, u * width);
    pos.setZ(i, Math.abs(u) * width * 0.34 + Math.sin(v * 2.6) * 0.3);
  }
  geo.computeVertexNormals();
  return geo;
}

function leafTexture() {
  return canvasTexture(512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, s, 0, 0);
    g.addColorStop(0, '#1d6a3c');
    g.addColorStop(1, '#3f9a52');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(206,238,186,0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s / 2, s);
    ctx.lineTo(s / 2, 0);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(206,238,186,0.3)';
    for (let y = s * 0.96; y > s * 0.08; y -= s * 0.085) {
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s / 2, y);
        ctx.quadraticCurveTo(s / 2 + dir * s * 0.28, y - s * 0.05, s / 2 + dir * s * 0.5, y - s * 0.17);
        ctx.stroke();
      }
    }
  });
}

function buildLeaves() {
  const group = new THREE.Group();
  const geo = leafGeometry();
  const mat = new THREE.MeshPhysicalMaterial({
    map: leafTexture(), side: THREE.DoubleSide, roughness: 0.44, clearcoat: 0.35, clearcoatRoughness: 0.35,
  });
  [
    [-3.2, 11.0, -2.6, 0.95, 0.5, 0.4, 0.9],
    [5.0, 9.4, -2.6, 0.8, -0.3, -0.5, -0.8],
    [5.3, 2.7, 1.2, 0.74, 0.4, -0.7, -1.9],
    [-6.1, 5.9, -3.4, 0.82, -0.2, 0.6, 1.9],
  ].forEach(([x, y, z, scale, rx, ry, rz], i) => {
    const leaf = new THREE.Mesh(geo, mat);
    leaf.scale.setScalar(scale);
    leaf.castShadow = true;
    leaf.userData = { x, y, z, rx, ry, rz, phase: 1 + i * 1.7, delay: 0.35 + i * 0.09 };
    group.add(leaf);
  });
  return group;
}

/* ───────────────────────── cenário ───────────────────────── */

function radial(inner, outer) {
  return canvasTexture(256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, inner.replace(/[\d.]+\)$/, (a) => `${parseFloat(a) * 0.42})`));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

function buildPedestal() {
  const group = new THREE.Group();
  const top = new THREE.Mesh(
    lathe([[5.2, -0.62], [5.5, -0.62, 0.14], [5.5, 0, 0.14], [0, 0]], 200),
    new THREE.MeshPhysicalMaterial({ color: '#0f6243', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.22 }),
  );
  const base = new THREE.Mesh(
    lathe([[0, -1.35], [6.35, -1.35, 0.14], [6.35, -0.62, 0.14], [5.2, -0.62]], 200),
    new THREE.MeshPhysicalMaterial({ color: '#f6faf5', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
  );
  for (const m of [top, base]) {
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  }
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(21, 21),
    new THREE.MeshBasicMaterial({ map: radial('rgba(8,41,29,0.5)', 'rgba(8,41,29,0)'), transparent: true, depthWrite: false }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.36;
  group.add(ground);
  return group;
}

/** Estúdio de foto: painéis de luz que desenham os reflexos verticais no pote preto. */
function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  const owned = [];
  const panel = (w, h, power, x, y, z, color = '#ffffff') => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    owned.push(geo, mat);
  };
  const shellGeo = new THREE.SphereGeometry(30, 32, 16);
  const shellMat = new THREE.MeshBasicMaterial({ color: '#3d4a43', side: THREE.BackSide });
  room.add(new THREE.Mesh(shellGeo, shellMat));
  owned.push(shellGeo, shellMat);
  panel(5, 20, 11, -14, 3, 5);
  panel(2.4, 20, 9, 15, 3, 3);
  panel(16, 9, 5, 0, 16, 3);
  panel(12, 5, 1.6, 2, 5, 18);
  panel(3, 16, 5, 9, 2, -14, '#dff5e2');
  panel(3, 16, 5, -9, 2, -14, '#dff5e2');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.012);
  pmrem.dispose();
  owned.forEach((o) => o.dispose());
  return target;
}

/* ───────────────────────── vitrine ───────────────────────── */

export async function createShakeShowcase(host, { item, reducedMotion = false, onInteract, frame = { top: 0.08, bottom: 0.2 } } = {}) {
  const labelMap = await new THREE.TextureLoader().loadAsync(item.labelTexture);
  labelMap.colorSpace = THREE.SRGBColorSpace;

  const canvas = document.createElement('canvas');
  canvas.className = 'vivi3d-canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // a checagem de erro dos shaders trava a página por mais de 1 s no celular
  renderer.debug.checkShaderErrors = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  labelMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const environment = studioEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;

  const key = new THREE.DirectionalLight('#fffdf8', 1.9);
  key.position.set(-7, 15, 12);
  key.castShadow = true;
  // celular: menos pixels e sombra menor para poupar bateria, sem diferença visível
  const small = window.matchMedia('(max-width: 768px)').matches;
  let maxRatio = small ? 1.5 : 2;
  // no quadro baixo do celular a tampa precisa de folga para o selo de cima
  const topRoom = small ? 0.17 : frame.top;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 15, bottom: -9, near: 1, far: 50 });
  key.shadow.radius = 7;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#e6ffe9', 1.6);
  rim.position.set(9, 8, -10);
  scene.add(rim);

  const jar = buildJar(labelMap);
  const turntable = new THREE.Group();
  turntable.add(jar);
  const pedestal = buildPedestal();
  const slices = buildSlices();
  const leaves = buildLeaves();
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(10.6, 10.6),
    new THREE.MeshBasicMaterial({ map: radial('rgba(0,20,12,0.85)', 'rgba(0,20,12,0)'), transparent: true, depthWrite: false }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.012;
  scene.add(turntable, pedestal, contact, slices, leaves);

  const camera = new THREE.PerspectiveCamera(22, 4 / 5, 1, 120);
  const target = new THREE.Vector3();
  let dist = 40;

  function resize() {
    const w = host.clientWidth || 400;
    const h = host.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    // a ficha do produto cobre a base do quadro: no celular ela ocupa uma parte maior
    const card = host.parentElement?.querySelector('.vivi3d__card');
    const bottom = card ? Math.min(0.36, (card.offsetHeight + 22) / h) : frame.bottom;
    const free = Math.max(0.4, 1 - topRoom - bottom);
    // cabe o conjunto pedestal + pote na altura livre e o pedestal na largura
    dist = Math.max(12.6 / free / 2 / tan, 14.2 / 2 / (tan * camera.aspect));
    const visible = 2 * dist * tan;
    target.set(0, 4.75 - ((bottom - topRoom) / 2) * visible, 0);
    if (!running) render(0);
  }

  let t = 0;
  let rotation = 0; // giro dado pela pessoa, somado ao balanço automático
  let velocity = 0;
  let dragging = false;
  let idle = 0;
  let lastX = 0;
  let interacted = false;
  let look = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  let visible = true;
  let running = !reducedMotion;
  let raf = 0;
  let last = 0;

  function place(object, enter) {
    const u = object.userData;
    const k = easeOutCubic(clamp01((enter - u.delay) / 1.1));
    const drift = Math.sin(t * 0.7 + u.phase);
    object.position.set(u.x * (0.35 + 0.65 * k), u.y + drift * 0.22, u.z);
    object.rotation.set(u.rx + drift * 0.12, u.ry + Math.cos(t * 0.5 + u.phase) * 0.2, u.rz + t * 0.06);
    object.visible = k > 0.001;
  }

  function render(dt) {
    t += dt;
    const enter = reducedMotion ? 9 : t;
    if (!dragging) {
      rotation += velocity * dt;
      velocity *= 0.05 ** dt;
      idle += dt;
      // parado por um tempo, o rótulo volta para a frente
      if (idle > 1.6) {
        const home = Math.round(rotation / TAU) * TAU;
        rotation += (home - rotation) * (1 - 0.22 ** dt);
      }
    }
    const intro = clamp01(enter / 1.25);
    const sway = reducedMotion ? -0.2 : Math.sin(t * 0.55) * 0.42;
    turntable.rotation.y = rotation + sway + (1 - easeOutCubic(intro)) * -2.6;
    const lift = reducedMotion ? 0.3 : 0.42 + Math.sin(t * 1.15) * 0.16;
    turntable.position.y = lift + (1 - easeOutBack(intro)) * 7;
    turntable.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.8) * 0.012;
    contact.material.opacity = clamp01(1.05 - turntable.position.y * 0.42);
    slices.children.forEach((o) => place(o, enter));
    leaves.children.forEach((o) => place(o, enter));

    const follow = dt ? 1 - 0.04 ** dt : 1;
    lookNow.x += (look.x - lookNow.x) * follow;
    lookNow.y += (look.y - lookNow.y) * follow;
    const yaw = lookNow.x * 0.13;
    const pitch = 0.15 - lookNow.y * 0.05;
    camera.position.set(Math.sin(yaw) * dist * Math.cos(pitch), target.y + Math.sin(pitch) * dist, Math.cos(yaw) * dist * Math.cos(pitch));
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  function loop(now) {
    raf = 0;
    if (!running || !visible || document.hidden) return;
    const gap = last ? now - last : 0;
    render(Math.min(gap / 1000, 0.1));
    last = now;
    if (gap) watchSpeed(gap);
    if (running) raf = requestAnimationFrame(loop);
  }

  // aparelho sem força para o 3D: primeiro baixa a qualidade; se ainda assim
  // travar, para na pose de frente e só redesenha quando a pessoa girar o pote
  let frames = 0;
  let spent = 0;
  let lowered = false;
  function watchSpeed(gap) {
    frames += 1;
    if (frames <= 3) return;
    spent += gap;
    const average = spent / (frames - 3);
    const hopeless = frames >= 7 && average > 150;
    if (frames < 11 && !hopeless) return;
    frames = 0;
    spent = 0;
    if (average <= 60) return;
    if (!lowered && !hopeless) {
      lowered = true;
      maxRatio = 1;
      resize();
      return;
    }
    running = false;
    t = (2 * Math.PI) / 0.55; // fim do balanço: rótulo de frente
    rotation = 0;
    velocity = 0;
    render(0);
  }
  const start = () => {
    if (!running || raf) return;
    last = 0;
    raf = requestAnimationFrame(loop);
  };

  const onDown = (e) => {
    dragging = true;
    velocity = 0;
    lastX = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
    if (!interacted) {
      interacted = true;
      onInteract?.();
    }
  };
  const onMove = (e) => {
    const box = canvas.getBoundingClientRect();
    look = { x: ((e.clientX - box.left) / box.width - 0.5) * 2, y: ((e.clientY - box.top) / box.height - 0.5) * 2 };
    if (!dragging) return;
    const dx = (e.clientX - lastX) * 0.011;
    lastX = e.clientX;
    rotation += dx;
    velocity = Math.max(-7, Math.min(7, dx * 60));
    idle = 0;
    if (!running) render(0);
  };
  const onUp = () => {
    dragging = false;
    idle = 0;
  };
  const onLeave = () => {
    look = { x: 0, y: 0 };
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  io.observe(host);
  document.addEventListener('visibilitychange', start);

  resize();
  // prepara os materiais sem travar o toque; até lá fica a foto
  await renderer.compileAsync(scene, camera).catch(() => {});
  render(0);
  start();

  return {
    canvas,
    show() {},
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', start);
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (!o.material) return;
        o.material.map?.dispose();
        o.material.dispose();
      });
      key.shadow.map?.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
