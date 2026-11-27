import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

export const CHARACTERS = [
  { id: "grok", name: "Grok Bot", sign: "團隊目標" },
  { id: "tingyu", name: "聽語秘書", sign: "語音協助" },
  { id: "fabao", name: "法寶", sign: "法律整理" },
  { id: "douhua", name: "豆花", sign: "甜點支援" },
  { id: "tiesuan", name: "鐵算盤", sign: "金流紀錄" },
];

const LAYOUT = {
  grok: { x: -5.45, z: -0.5, rot: 0.1 },
  tingyu: { x: -2.8, z: -1.15, rot: 0.04 },
  fabao: { x: 0.08, z: -1.42, rot: 0 },
  douhua: { x: 3.05, z: -1.12, rot: -0.05 },
  tiesuan: { x: 5.55, z: -0.42, rot: -0.1 },
  president: { x: 1.35, z: -3.05, rot: 0.15 },
};

const VISIT = new THREE.Vector3(1.15, 0, -2.05);

export function createTown(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd5eefb);
  scene.fog = new THREE.Fog(0xd5eefb, 22, 46);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const labelLayer = new CSS2DRenderer();
  labelLayer.domElement.className = "labels";
  labelLayer.sortObjects = true;
  canvas.parentElement.appendChild(labelLayer.domElement);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 8.5;
  controls.maxDistance = 18;
  controls.minPolarAngle = 0.62;
  controls.maxPolarAngle = 1.18;
  controls.minAzimuthAngle = -0.7;
  controls.maxAzimuthAngle = 0.7;
  controls.target.set(0, 0.85, -0.35);
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x8fbf93, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff8ef, 1.25);
  sun.position.set(-7.5, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 32;
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -12;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd5ecff, 0.38);
  fill.position.set(8, 6, -6);
  scene.add(fill);

  const mats = new Map();
  function mat(color, extra) {
    const key = color + JSON.stringify(extra || {});
    if (!mats.has(key)) {
      mats.set(
        key,
        new THREE.MeshLambertMaterial({ color, ...(extra || {}) })
      );
    }
    return mats.get(key);
  }
  function rbox(w, h, d, r = 0.08, seg = 2) {
    const rad = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
    return new RoundedBoxGeometry(w, h, d, seg, rad);
  }
  function mesh(geo, material, cast = true) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }
  function paint(group, cast = true) {
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = cast;
        o.receiveShadow = true;
      }
    });
    return group;
  }

  function ribbon(points, width, y, material) {
    const half = width / 2;
    const positions = [];
    const indices = [];
    for (let i = 0; i < points.length; i++) {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      let tx = next[0] - prev[0];
      let tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const nx = -tz;
      const nz = tx;
      const p = points[i];
      positions.push(p[0] + nx * half, y, p[1] + nz * half);
      positions.push(p[0] - nx * half, y, p[1] - nz * half);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return mesh(geo, material, false);
  }

  function label(text, className) {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    return new CSS2DObject(el);
  }

  // Island: cream crust with a grass top, floating over pale water.
  const islandShape = new THREE.Shape();
  islandShape.absellipse(0, 0, 8.55, 5.65, 0, Math.PI * 2, false, 0);
  const islandGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: 0.9,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.2,
    bevelSegments: 2,
    curveSegments: 56,
  });
  islandGeo.rotateX(Math.PI / 2);
  islandGeo.computeBoundingBox();
  const island = mesh(islandGeo, mat(0xf6e2cb), false);
  island.position.y = -islandGeo.boundingBox.max.y;
  island.receiveShadow = true;
  scene.add(island);

  const grassShape = new THREE.Shape();
  grassShape.absellipse(0, 0, 7.85, 4.95, 0, Math.PI * 2, false, 0);
  const grassGeo = new THREE.ShapeGeometry(grassShape, 48);
  grassGeo.rotateX(-Math.PI / 2);
  const grass = mesh(grassGeo, mat(0x9dce8c), false);
  grass.position.y = 0.025;
  grass.receiveShadow = true;
  scene.add(grass);

  const water = mesh(
    new THREE.CircleGeometry(26, 48),
    mat(0xc5e7f6),
    false
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.15;
  water.receiveShadow = true;
  scene.add(water);

  const pathMat = mat(0xf6e6c8, {
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const streamMat = mat(0x4aa8dc, {
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const streamLite = mat(0xb7e7fb, {
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const streamPts = [
    [-0.7, -4.7],
    [-1.7, -3.35],
    [-2.15, -1.9],
    [-1.45, -0.55],
    [-0.45, 0.55],
    [0.4, 1.4],
    [-0.2, 2.7],
    [0.75, 4.7],
  ];
  scene.add(ribbon(streamPts, 0.92, 0.04, streamMat));
  scene.add(ribbon(streamPts, 0.46, 0.055, streamLite));

  const frontPath = [
    [-6.5, 1.15],
    [-3.2, 1.26],
    [-0.7, 1.34],
  ];
  const frontPathRight = [
    [1.15, 1.34],
    [3.2, 1.22],
    [6.5, 1.08],
  ];
  const upPath = [
    [1.35, 1.22],
    [1.28, 0.1],
    [1.22, -0.9],
    [1.15, -2.05],
  ];
  scene.add(ribbon(frontPath, 0.62, 0.035, pathMat));
  scene.add(ribbon(frontPathRight, 0.62, 0.035, pathMat));
  scene.add(ribbon(upPath, 0.58, 0.035, pathMat));

  function bridge(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const wood = mat(0xe0bb8e);
    const wood2 = mat(0xcfa56e);
    for (let i = 0; i < 7; i++) {
      const plank = mesh(rbox(0.22, 0.055, 0.78, 0.02), i % 2 ? wood : wood2);
      plank.position.set(-0.66 + i * 0.22, 0.16, 0);
      g.add(plank);
    }
    for (const side of [-0.36, 0.36]) {
      const rail = mesh(rbox(1.55, 0.045, 0.045, 0.02), wood);
      rail.position.set(0, 0.38, side);
      g.add(rail);
      for (const px of [-0.55, 0, 0.55]) {
        const post = mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 7), wood2);
        post.position.set(px, 0.26, side);
        g.add(post);
      }
    }
    return paint(g);
  }
  scene.add(bridge(0.25, 1.36));

  function macaronHill(radius, shell, cream) {
    const g = new THREE.Group();
    const bottom = mesh(new THREE.SphereGeometry(radius, 26, 16), mat(shell));
    bottom.scale.y = 0.52;
    bottom.position.y = radius * 0.02;
    const filling = mesh(new THREE.SphereGeometry(radius * 0.94, 20, 12), mat(cream));
    filling.scale.y = 0.16;
    filling.position.y = radius * 0.28;
    const top = mesh(new THREE.SphereGeometry(radius * 0.96, 26, 16), mat(shell));
    top.scale.y = 0.48;
    top.position.y = radius * 0.5;
    g.add(bottom, filling, top);
    return paint(g);
  }
  const hillL = macaronHill(1.22, 0xf3b7c8, 0xfff0e4);
  hillL.position.set(-4.7, 0, -4.85);
  const hillC = macaronHill(1.42, 0xd2c0ee, 0xfff6ee);
  hillC.position.set(0.15, 0, -5.15);
  const hillR = macaronHill(1.16, 0xb7e3d4, 0xfff3e6);
  hillR.position.set(4.85, 0, -4.8);
  scene.add(hillL, hillC, hillR);

  function macaron(r, shell, cream) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(r, 16, 12);
    const top = mesh(geo, mat(shell), false);
    top.scale.y = 0.42;
    top.position.y = r * 0.22;
    const bot = mesh(geo, mat(shell), false);
    bot.scale.y = 0.42;
    bot.position.y = -r * 0.02;
    const fill = mesh(new THREE.TorusGeometry(r * 0.72, r * 0.16, 8, 14), mat(cream), false);
    fill.rotation.x = Math.PI / 2;
    fill.position.y = r * 0.1;
    g.add(bot, fill, top);
    return g;
  }
  const sweets = [
    [-8.7, 1.15, -2.4, 1.15, 0xf6b4c6, 0xfff4ea, 0.25],
    [-7.5, 2.35, -4.6, 0.85, 0xd4c2f0, 0xfff7ef, -0.2],
    [8.6, 1.25, -1.8, 1.05, 0xb9e4d6, 0xfff6ee, -0.18],
    [7.4, 2.5, -4.3, 0.78, 0xf6c3d2, 0xfff4ea, 0.3],
    [8.9, 0.55, 1.6, 0.7, 0xe6d4f6, 0xfff7f1, 0.4],
    [-6.6, 0.15, 2.4, 0.28, 0xf7c6d4, 0xfff6ee, 0.2],
    [6.4, 0.12, 2.15, 0.24, 0xc9e6da, 0xfff4ea, -0.3],
  ];
  for (const s of sweets) {
    const m = macaron(s[3], s[4], s[5]);
    m.position.set(s[0], s[1], s[2]);
    m.rotation.z = s[6];
    scene.add(m);
  }

  function tree(x, z, scale, blossom) {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    g.scale.setScalar(scale);
    const trunk = mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.42, 7), mat(0xc48b58));
    trunk.position.y = 0.2;
    const a = mesh(new THREE.SphereGeometry(0.36, 12, 10), mat(0x8dce8c));
    a.position.y = 0.62;
    const b = mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(0xb4e2a6));
    b.position.set(0.16, 0.78, 0.06);
    const c = mesh(new THREE.SphereGeometry(0.22, 10, 8), mat(0x79c486));
    c.position.set(-0.14, 0.72, -0.04);
    g.add(trunk, a, b, c);
    if (blossom) {
      const pink = mat(0xf7b7c9);
      for (const p of [
        [0.18, 0.86, 0.18],
        [-0.12, 0.9, 0.08],
        [0.02, 0.7, 0.24],
      ]) {
        const f = mesh(new THREE.SphereGeometry(0.055, 7, 6), pink);
        f.position.set(p[0], p[1], p[2]);
        g.add(f);
      }
    }
    return paint(g);
  }
  const treeSpots = [
    [-6.7, -2.3, 1.15, true],
    [-6.3, 0.2, 0.9, false],
    [-4.3, -2.5, 0.85, true],
    [-1.3, -2.7, 0.8, false],
    [2.0, -2.65, 0.85, true],
    [4.15, -2.45, 0.95, false],
    [6.8, -2.1, 1.1, true],
    [6.9, 0.35, 0.8, false],
    [-7.2, 1.7, 0.75, true],
    [7.15, 1.85, 0.7, false],
  ];
  for (const t of treeSpots) scene.add(tree(t[0], t[1], t[2], t[3]));

  function lampPost(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.62, 7), mat(0xaeb8c2));
    pole.position.y = 0.32;
    const glow = mat(0xfff1c2, { emissive: 0xffc56a, emissiveIntensity: 0.9 });
    const lantern = mesh(rbox(0.16, 0.18, 0.16, 0.05), glow);
    lantern.position.y = 0.58;
    const cap = mesh(new THREE.ConeGeometry(0.12, 0.1, 8), mat(0xd5dee6));
    cap.position.y = 0.74;
    g.add(pole, lantern, cap);
    return paint(g);
  }
  for (const p of [
    [-4.6, 1.55],
    [-1.5, 1.7],
    [2.3, 1.6],
    [4.8, 1.4],
    [1.55, -0.7],
    [-5.9, -1.4],
  ]) {
    scene.add(lampPost(p[0], p[1]));
  }

  // Flowers along the grass, stable positions.
  const flowerColors = [0xf7b4c6, 0xffe08a, 0xd7c4f4, 0xffffff, 0xf6a0b4];
  const flowerCount = 72;
  const flowerGeo = new THREE.SphereGeometry(0.055, 7, 6);
  const flowers = new THREE.InstancedMesh(
    flowerGeo,
    mat(0xffffff),
    flowerCount
  );
  flowers.castShadow = false;
  flowers.receiveShadow = false;
  flowers.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let rng = 7;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng & 2147483647) / 2147483647;
  };
  for (let i = 0; i < flowerCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rx = 3.2 + rand() * 4.6;
    const rz = 1.6 + rand() * 3.2;
    let x = Math.cos(ang) * rx;
    let z = Math.sin(ang) * rz * 0.72;
    if (Math.hypot(x / 8, z / 5) > 0.92) {
      x *= 0.75;
      z *= 0.75;
    }
    dummy.position.set(x, 0.08, z);
    dummy.scale.setScalar(0.7 + rand() * 0.8);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    color.setHex(flowerColors[i % flowerColors.length]);
    flowers.setColorAt(i, color);
  }
  flowers.instanceColor.needsUpdate = true;
  scene.add(flowers);

  function cloud(x, y, z, s) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = mat(0xfffefe);
    const parts = [
      [0, 0, 0, 0.55],
      [0.5, 0.08, 0, 0.4],
      [-0.48, 0.05, 0.05, 0.38],
      [0.15, 0.18, -0.05, 0.32],
    ];
    for (const p of parts) {
      const sMesh = mesh(new THREE.SphereGeometry(p[3] * s, 10, 8), m, false);
      sMesh.position.set(p[0] * s, p[1] * s, p[2] * s);
      g.add(sMesh);
    }
    g.userData.baseX = x;
    return g;
  }
  const clouds = [
    cloud(-6.2, 4.4, -2.5, 1),
    cloud(5.8, 4.7, -1.2, 0.85),
    cloud(-2.2, 5.1, 2.4, 0.7),
    cloud(3.4, 4.2, 3.2, 0.65),
  ];
  clouds.forEach((c) => scene.add(c));

  function heart(scale, color) {
    const g = new THREE.Group();
    const m = mat(color);
    const a = mesh(new THREE.SphereGeometry(0.08, 8, 6), m);
    const b = mesh(new THREE.SphereGeometry(0.08, 8, 6), m);
    a.position.set(-0.045, 0.03, 0);
    b.position.set(0.045, 0.03, 0);
    const tip = mesh(new THREE.ConeGeometry(0.1, 0.16, 8), m);
    tip.rotation.x = Math.PI;
    tip.position.y = -0.05;
    g.add(a, b, tip);
    g.scale.setScalar(scale);
    return g;
  }

  function windowPane(w = 0.28) {
    const g = new THREE.Group();
    const frame = mesh(rbox(w, w, 0.04, 0.06), mat(0xfff7ee));
    const glow = mesh(
      rbox(w * 0.72, w * 0.72, 0.03, 0.04),
      mat(0xfff3c9, { emissive: 0xffd48a, emissiveIntensity: 0.65 })
    );
    glow.position.z = 0.02;
    g.add(frame, glow);
    return g;
  }

  function door(color, w = 0.38, h = 0.62) {
    const g = new THREE.Group();
    const slab = mesh(rbox(w, h, 0.06, 0.1), mat(color));
    const knob = mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xf0d48a));
    knob.position.set(w * 0.22, -0.02, 0.04);
    g.add(slab, knob);
    return g;
  }

  function flowerBox(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const box = mesh(rbox(0.46, 0.12, 0.16, 0.04), mat(0xe7b48a));
    g.add(box);
    const colors = [0xf6b4c8, 0xffe08a, 0xffffff];
    for (let i = 0; i < 3; i++) {
      const bloom = mesh(new THREE.SphereGeometry(0.06, 7, 6), mat(colors[i]));
      bloom.position.set(-0.12 + i * 0.12, 0.1, 0.02);
      g.add(bloom);
    }
    return g;
  }

  function roleSign(text, accent) {
    const obj = label(text, "role-sign");
    obj.element.style.setProperty("--accent", accent);
    return obj;
  }
  function namePlate(text) {
    return label(text, "name-plate");
  }
  function taskbar() {
    const el = document.createElement("div");
    el.className = "taskbar";
    el.innerHTML =
      '<span class="lamp"></span><div class="taskbar-body"><div class="taskbar-text">讀取任務中</div><div class="taskbar-track"><div class="taskbar-fill"></div></div></div>';
    const obj = new CSS2DObject(el);
    return { el, obj };
  }

  function baseCottage(wall, roofColor, opts = {}) {
    const g = new THREE.Group();
    const w = opts.w || 1.48;
    const d = opts.d || 1.28;
    const h = opts.h || 1.08;
    const body = mesh(rbox(w, h, d, 0.12, 3), mat(wall));
    body.position.y = h / 2;
    g.add(body);
    const roof = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, opts.roofH || 0.72, 4), mat(roofColor));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + (opts.roofH || 0.72) * 0.36;
    g.add(roof);
    const eave = mat(opts.eave || 0xfff6ee);
    for (let i = 0; i < 5; i++) {
      const ball = mesh(new THREE.SphereGeometry(0.07, 8, 6), eave);
      ball.position.set(-0.42 + i * 0.21, h - 0.02, d / 2 + 0.02);
      g.add(ball);
    }
    const dr = door(opts.door || 0xf7c3d4);
    dr.position.set(0, 0.36, d / 2 + 0.02);
    g.add(dr);
    const win = windowPane();
    win.position.set(-0.38, 0.72, d / 2 + 0.02);
    const win2 = windowPane(0.24);
    win2.position.set(0.4, 0.74, d / 2 + 0.02);
    g.add(win, win2);
    g.add(flowerBox(-0.15, 0.08, d / 2 + 0.12));
    g.userData.roofY = h + (opts.roofH || 0.72) * 0.72;
    return g;
  }

  const houses = {};
  const pickables = [];

  function placeHouse(id, group) {
    const spot = LAYOUT[id];
    group.position.set(spot.x, 0.02, spot.z);
    group.rotation.y = spot.rot;
    group.userData.pick = id;
    scene.add(group);
    houses[id] = group;
    pickables.push(group);
    return group;
  }

  // Grok Bot — pink cottage
  {
    const g = baseCottage(0xf8c9d6, 0xf199b4, { door: 0xef7fa3, eave: 0xffe3ee });
    const heartDeco = heart(0.85, 0xf2789f);
    heartDeco.position.set(0.42, 1.15, 0.62);
    g.add(heartDeco);
    const sign = roleSign("團隊目標", "#f7b7cb");
    sign.position.set(0, 2.15, 0);
    g.add(sign);
    const bar = taskbar();
    bar.obj.position.set(-0.12, 3.1, 0);
    g.add(bar.obj);
    g.userData.taskbar = bar.el;
    placeHouse("grok", paint(g));
  }

  // 聽語秘書 — blue roof, satellite dish
  {
    const g = baseCottage(0xf6ead8, 0x8eb7e6, {
      door: 0x7eaddf,
      eave: 0xd7ebfa,
      roofH: 0.78,
    });
    const dish = new THREE.Group();
    const pole = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6), mat(0xe7eef5));
    pole.position.y = 0.16;
    const bowl = mesh(new THREE.ConeGeometry(0.16, 0.08, 12), mat(0xf7fbfe));
    bowl.rotation.z = Math.PI / 2 + 0.5;
    bowl.position.set(0.12, 0.34, 0);
    const knob = mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xd5e2ef));
    knob.position.set(0.22, 0.38, 0);
    dish.add(pole, bowl, knob);
    dish.position.set(0.42, 1.35, -0.15);
    g.add(dish);
    g.userData.dish = dish;
    const round = windowPane(0.22);
    round.position.set(0, 1.42, 0.15);
    g.add(round);
    const sign = roleSign("語音協助", "#b9d7f5");
    sign.position.set(0, 2.25, 0);
    g.add(sign);
    const bar = taskbar();
    bar.obj.position.set(0, 3.18, 0);
    g.add(bar.obj);
    g.userData.taskbar = bar.el;
    placeHouse("tingyu", paint(g));
  }

  // 法寶 — lavender temple
  {
    const g = new THREE.Group();
    const step = mesh(rbox(1.7, 0.16, 1.35, 0.06), mat(0xe6dcf6));
    step.position.y = 0.08;
    const step2 = mesh(rbox(1.45, 0.12, 1.15, 0.05), mat(0xf4eefe));
    step2.position.y = 0.2;
    g.add(step, step2);
    const cols = [
      [-0.5, 0.42],
      [0.5, 0.42],
      [-0.5, -0.28],
      [0.5, -0.28],
    ];
    for (const c of cols) {
      const col = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.85, 8), mat(0xf7f2fc));
      col.position.set(c[0], 0.68, c[1]);
      g.add(col);
    }
    const dome = mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xcbb6e8));
    dome.position.y = 1.15;
    g.add(dome);
    const beam = new THREE.Group();
    const post = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 6), mat(0xe6c56e));
    post.position.y = 0.16;
    const bar = mesh(rbox(0.36, 0.035, 0.035, 0.01), mat(0xe6c56e));
    bar.position.y = 0.3;
    beam.add(post, bar);
    for (const x of [-0.13, 0.13]) {
      const pan = mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.025, 8), mat(0xf0d78a));
      pan.position.set(x, 0.2, 0);
      beam.add(pan);
    }
    beam.position.set(0, 1.55, 0);
    g.add(beam);
    g.userData.scales = beam;
    const frontScales = beam.clone();
    frontScales.position.set(0, 0.45, 0.78);
    frontScales.scale.setScalar(0.85);
    g.add(frontScales);
    const sign = roleSign("法律整理", "#d5c6f2");
    sign.position.set(0, 2.35, 0.2);
    g.add(sign);
    const tb = taskbar();
    tb.obj.position.set(0, 3.16, 0);
    g.add(tb.obj);
    g.userData.taskbar = tb.el;
    g.userData.roofY = 1.8;
    placeHouse("fabao", paint(g));
  }

  // 豆花 — yellow bakery
  {
    const g = baseCottage(0xf8e2a8, 0xf0c36e, { door: 0xe7a15a, eave: 0xfff1c9, h: 1.02 });
    const awning = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const stripe = mesh(rbox(0.16, 0.08, 0.42, 0.02), mat(i % 2 ? 0xf7b7c8 : 0xfff7ee));
      stripe.position.set(-0.4 + i * 0.16, 0, 0);
      awning.add(stripe);
    }
    awning.position.set(0, 0.78, 0.82);
    awning.rotation.x = 0.35;
    g.add(awning);
    const cake = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), mat(0xf7c1d4));
    cake.position.set(0.42, 0.55, 0.7);
    g.add(cake);
    const sign = roleSign("甜點支援", "#f6d98a");
    sign.position.set(0, 2.12, 0);
    g.add(sign);
    const tb = taskbar();
    tb.obj.position.set(0, 3.04, 0);
    g.add(tb.obj);
    g.userData.taskbar = tb.el;
    placeHouse("douhua", paint(g));
  }

  // 鐵算盤 — mint house, bead roof
  {
    const g = new THREE.Group();
    const body = mesh(rbox(1.55, 1.05, 1.3, 0.12, 3), mat(0xd7efe4));
    body.position.y = 0.62;
    g.add(body);
    const trim = mesh(rbox(1.7, 0.12, 1.46, 0.05), mat(0xf7d5e2));
    trim.position.y = 1.16;
    g.add(trim);
    const bead = mat(0xf7c9d8);
    const bead2 = mat(0xffe3a3);
    const bead3 = mat(0xb7e0d4);
    const beadColors = [bead, bead2, bead3, bead, bead2];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const b = mesh(new THREE.SphereGeometry(0.07, 7, 6), beadColors[(row + col) % beadColors.length]);
        b.position.set(-0.48 + col * 0.16, 1.32 + row * 0.11, 0.15 - row * 0.12);
        g.add(b);
      }
    }
    const dr = door(0x8eb7e0);
    dr.position.set(0, 0.4, 0.68);
    g.add(dr);
    const w1 = windowPane(0.26);
    w1.position.set(-0.42, 0.72, 0.68);
    const w2 = windowPane(0.26);
    w2.position.set(0.42, 0.72, 0.68);
    g.add(w1, w2, flowerBox(0, 0.08, 0.82));
    const sign = roleSign("金流紀錄", "#b7e3d4");
    sign.position.set(0, 2.15, 0);
    g.add(sign);
    const tb = taskbar();
    tb.obj.position.set(0.12, 3.1, 0);
    g.add(tb.obj);
    g.userData.taskbar = tb.el;
    g.userData.roofY = 1.7;
    placeHouse("tiesuan", paint(g));
  }

  // 總裁的山上小屋
  {
    const g = new THREE.Group();
    const mound = mesh(new THREE.SphereGeometry(1.15, 16, 12), mat(0xc6e2ae), false);
    mound.scale.y = 0.28;
    mound.position.y = 0.02;
    g.add(mound);
    const body = mesh(rbox(1.25, 0.85, 1.05, 0.1, 3), mat(0xf6d7b8));
    body.position.y = 0.58;
    g.add(body);
    const roof = mesh(new THREE.ConeGeometry(0.95, 0.62, 4), mat(0xe7a08a));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.2;
    g.add(roof);
    const chimney = mesh(rbox(0.16, 0.32, 0.16, 0.03), mat(0xd9c2be));
    chimney.position.set(0.32, 1.25, -0.15);
    g.add(chimney);
    const dr = door(0xc98a6a, 0.32, 0.5);
    dr.position.set(0, 0.4, 0.54);
    g.add(dr);
    const win = windowPane(0.22);
    win.position.set(-0.32, 0.62, 0.54);
    g.add(win);
    const sign = label("總裁的山上小屋", "role-sign cabin-sign");
    sign.position.set(0.15, 1.62, 0.2);
    g.add(sign);
    g.position.y = 0.12;
    placeHouse("president", paint(g));
  }

  function bow(color) {
    const g = new THREE.Group();
    const m = mat(color);
    const lobeGeo = new THREE.SphereGeometry(0.12, 12, 10);
    const left = mesh(lobeGeo, m);
    left.scale.set(1.35, 0.82, 0.58);
    left.position.x = -0.1;
    const right = mesh(lobeGeo, m);
    right.scale.set(1.35, 0.82, 0.58);
    right.position.x = 0.1;
    const knot = mesh(new THREE.SphereGeometry(0.055, 10, 8), m);
    const t1 = mesh(new THREE.ConeGeometry(0.048, 0.14, 7), m);
    t1.position.set(-0.055, -0.12, 0);
    t1.rotation.z = 0.42;
    const t2 = mesh(new THREE.ConeGeometry(0.048, 0.14, 7), m);
    t2.position.set(0.055, -0.12, 0);
    t2.rotation.z = -0.42;
    g.add(left, right, knot, t1, t2);
    return g;
  }

  function flowerClip(petalColor, centerColor = 0xfff6ea) {
    const g = new THREE.Group();
    const petal = mat(petalColor);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = mesh(new THREE.SphereGeometry(0.028, 8, 6), petal, false);
      p.scale.set(1, 0.7, 0.7);
      p.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0);
      g.add(p);
    }
    const mid = mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(centerColor), false);
    mid.position.z = 0.01;
    g.add(mid);
    return g;
  }

  function scallopBangs(head, color, opts = {}) {
    const m = mat(color);
    const n = opts.count || 5;
    const spread = opts.spread || 0.22;
    const y = opts.y ?? 0.16;
    const z = opts.z ?? 0.2;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const bang = mesh(new THREE.SphereGeometry(opts.r || 0.075, 10, 8), m);
      bang.scale.set(opts.sx || 0.95, opts.sy || 0.72, opts.sz || 0.62);
      bang.position.set(-spread + t * spread * 2, y - Math.abs(t - 0.5) * 0.04, z);
      head.add(bang);
    }
  }

  function makeEyes(head) {
    const groups = [];
    for (const x of [-0.1, 0.1]) {
      const eg = new THREE.Group();
      eg.position.set(x, 0.02, 0.275);
      const white = mesh(new THREE.SphereGeometry(0.072, 12, 10), mat(0xfffdfb), false);
      white.scale.set(1.02, 1.22, 0.62);
      const iris = mesh(new THREE.SphereGeometry(0.048, 10, 8), mat(0x4a342e), false);
      iris.scale.set(1, 1.05, 0.7);
      iris.position.set(0, -0.006, 0.028);
      const pupil = mesh(new THREE.SphereGeometry(0.028, 8, 7), mat(0x241816), false);
      pupil.position.set(0, -0.008, 0.046);
      const shine = mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(0xffffff), false);
      shine.position.set(0.016, 0.018, 0.058);
      const shine2 = mesh(new THREE.SphereGeometry(0.009, 6, 5), mat(0xffffff), false);
      shine2.position.set(-0.014, -0.01, 0.056);
      eg.add(white, iris, pupil, shine, shine2);
      head.add(eg);
      groups.push(eg);
    }
    const browM = mat(0x3a322e);
    for (const x of [-0.1, 0.1]) {
      const brow = mesh(new THREE.SphereGeometry(0.04, 8, 6), browM, false);
      brow.scale.set(1.15, 0.22, 0.35);
      brow.position.set(x, 0.1, 0.26);
      brow.rotation.z = x > 0 ? -0.12 : 0.12;
      head.add(brow);
    }
    const smile = mesh(
      new THREE.TorusGeometry(0.048, 0.011, 6, 10, Math.PI),
      mat(0xc06a62),
      false
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.07, 0.29);
    head.add(smile);
    for (const x of [-0.155, 0.155]) {
      const blush = mesh(new THREE.SphereGeometry(0.048, 8, 6), mat(0xf3a8aa), false);
      blush.scale.set(1.25, 0.7, 0.4);
      blush.position.set(x, -0.035, 0.255);
      head.add(blush);
    }
    return groups;
  }

  function chibi(opts) {
    const root = new THREE.Group();
    const skin = mat(opts.skin || 0xf8cbb8);
    const head = new THREE.Group();
    head.position.y = 1.0;
    const skull = mesh(new THREE.SphereGeometry(0.33, 22, 18), skin);
    skull.scale.set(1.02, 1.0, 0.96);
    head.add(skull);
    for (const x of [-0.2, 0.2]) {
      const cheek = mesh(new THREE.SphereGeometry(0.12, 12, 10), skin, false);
      cheek.scale.set(0.85, 0.75, 0.7);
      cheek.position.set(x, -0.08, 0.14);
      head.add(cheek);
    }
    const eyes = makeEyes(head);
    if (opts.hair) opts.hair(head);
    if (opts.extraHead) opts.extraHead(head);
    root.add(head);

    const shirtColor = opts.shirt || opts.dress;
    const torso = mesh(new THREE.CapsuleGeometry(0.16, 0.16, 6, 10), mat(shirtColor));
    torso.position.y = 0.58;
    root.add(torso);
    if (opts.skirt) {
      const skirt = mesh(new THREE.ConeGeometry(0.28, 0.3, 16), mat(opts.dress));
      skirt.position.y = 0.44;
      root.add(skirt);
    }
    if (opts.jumper) {
      const bib = mesh(rbox(0.24, 0.18, 0.1, 0.05), mat(opts.jumper));
      bib.position.set(0, 0.62, 0.09);
      const jumpSkirt = mesh(new THREE.ConeGeometry(0.27, 0.26, 16), mat(opts.jumper));
      jumpSkirt.position.y = 0.44;
      root.add(bib, jumpSkirt);
    }
    if (opts.collar) {
      const col = mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 12), mat(opts.collar), false);
      col.rotation.x = Math.PI / 2;
      col.position.set(0, 0.72, 0.02);
      root.add(col);
    }
    if (opts.vest) {
      const vest = mesh(rbox(0.28, 0.3, 0.18, 0.07), mat(opts.vest));
      vest.position.y = 0.6;
      root.add(vest);
    }
    if (opts.bowTie) {
      const bt = bow(opts.tie || 0x6eaaa0);
      bt.scale.setScalar(0.32);
      bt.position.set(0, 0.7, 0.12);
      root.add(bt);
    } else if (opts.tie) {
      const tie = mesh(rbox(0.05, 0.16, 0.03, 0.015), mat(opts.tie));
      tie.position.set(0, 0.58, 0.12);
      root.add(tie);
    }

    const legGeo = new THREE.CapsuleGeometry(0.055, 0.12, 4, 8);
    const legMat = mat(opts.legs || opts.skin || 0xf8cbb8);
    const hipL = new THREE.Group();
    hipL.position.set(-0.075, 0.36, 0);
    const legL = mesh(legGeo, legMat);
    legL.position.y = -0.11;
    const hipR = new THREE.Group();
    hipR.position.set(0.075, 0.36, 0);
    const legR = mesh(legGeo, legMat);
    legR.position.y = -0.11;
    const shoe = mat(opts.shoes || 0x6e5348);
    const sL = mesh(rbox(0.11, 0.055, 0.16, 0.025), shoe);
    sL.position.set(0, -0.23, 0.025);
    const sR = mesh(rbox(0.11, 0.055, 0.16, 0.025), shoe);
    sR.position.set(0, -0.23, 0.025);
    hipL.add(legL, sL);
    hipR.add(legR, sR);
    root.add(hipL, hipR);

    const armGeo = new THREE.CapsuleGeometry(0.045, 0.13, 4, 8);
    const armL = new THREE.Group();
    armL.position.set(-0.22, 0.7, 0);
    const armMeshL = mesh(armGeo, skin);
    armMeshL.position.y = -0.11;
    const handL = mesh(new THREE.SphereGeometry(0.05, 8, 6), skin);
    handL.position.y = -0.2;
    armL.add(armMeshL, handL);
    const armR = new THREE.Group();
    armR.position.set(0.22, 0.7, 0);
    const armMeshR = mesh(armGeo, skin);
    armMeshR.position.y = -0.11;
    const handR = mesh(new THREE.SphereGeometry(0.05, 8, 6), skin);
    handR.position.y = -0.2;
    armR.add(armMeshR, handR);
    if (opts.puffSleeves) {
      const puff = mat(opts.puffSleeves);
      const pL = mesh(new THREE.SphereGeometry(0.07, 10, 8), puff);
      pL.position.set(0, -0.02, 0);
      const pR = mesh(new THREE.SphereGeometry(0.07, 10, 8), puff);
      pR.position.set(0, -0.02, 0);
      armL.add(pL);
      armR.add(pR);
    }
    if (opts.hold) {
      armL.rotation.z = 0.42;
      armR.rotation.z = -0.42;
      armL.rotation.y = 0.15;
      armR.rotation.y = -0.15;
    }
    root.add(armL, armR);

    if (opts.prop) {
      const prop = opts.prop();
      prop.position.set(opts.propPos[0], opts.propPos[1], opts.propPos[2]);
      if (opts.propRot) prop.rotation.set(opts.propRot[0], opts.propRot[1], opts.propRot[2]);
      root.add(prop);
    }

    const bubbleEl = document.createElement("div");
    bubbleEl.className = "bubble";
    const bubble = new CSS2DObject(bubbleEl);
    bubble.position.set(0, 1.95, 0);
    bubble.visible = false;
    root.add(bubble);

    return {
      group: root,
      parts: { head, leftLeg: hipL, rightLeg: hipR, leftArm: armL, rightArm: armR, eyes },
      bubble,
      bubbleEl,
    };
  }

  function hairVolume(head, color, opts = {}) {
    const m = mat(color);
    const cap = mesh(new THREE.SphereGeometry(opts.r || 0.36, 18, 14), m);
    cap.scale.set(opts.sx || 1.08, opts.sy || 1.08, opts.sz || 0.88);
    cap.position.set(0, opts.cy ?? 0.08, opts.cz ?? -0.06);
    head.add(cap);
    for (const x of [-0.24, 0.24]) {
      const side = mesh(new THREE.SphereGeometry(opts.sideR || 0.14, 12, 10), m);
      side.scale.set(0.85, 1.15, 0.8);
      side.position.set(x, opts.sideY ?? 0.0, -0.02);
      head.add(side);
    }
  }

  const built = {
    grok: chibi({
      dress: 0xf7b4c8,
      shirt: 0xf7b4c8,
      skirt: true,
      puffSleeves: 0xf9c4d2,
      shoes: 0xd67a96,
      hair: (head) => {
        hairVolume(head, 0xf59cbc, { sy: 1.02, cy: 0.06 });
        scallopBangs(head, 0xf59cbc, { y: 0.15, z: 0.24, spread: 0.2, r: 0.08 });
        const shine = mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffd0de), false);
        shine.scale.set(1.2, 0.5, 0.4);
        shine.position.set(-0.08, 0.26, 0.04);
        head.add(shine);
      },
      extraHead: (head) => {
        const hp = new THREE.Group();
        const band = mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 20, Math.PI), mat(0x3d2c2a), false);
        band.rotation.x = Math.PI;
        band.position.y = 0.14;
        const cupMat = mat(0x3d2c2a);
        const padMat = mat(0x5a403c);
        for (const x of [-1, 1]) {
          const cup = mesh(new THREE.SphereGeometry(0.1, 12, 10), cupMat);
          cup.scale.set(0.7, 1.05, 1.05);
          cup.position.set(x * 0.34, 0.02, 0);
          const pad = mesh(new THREE.SphereGeometry(0.07, 10, 8), padMat, false);
          pad.scale.set(0.45, 0.9, 0.9);
          pad.position.set(x * 0.28, 0.02, 0);
          hp.add(cup, pad);
        }
        hp.add(band);
        head.add(hp);
      },
    }),
    tingyu: chibi({
      dress: 0xfff8f2,
      shirt: 0xfff8f2,
      jumper: 0xa8ccee,
      puffSleeves: 0xfff8f2,
      legs: 0xfffaf6,
      shoes: 0x7a93b0,
      hold: true,
      hair: (head) => {
        const dark = 0x2a3148;
        hairVolume(head, dark, { sy: 1.06, cy: 0.08, sideY: -0.04, sideR: 0.13 });
        scallopBangs(head, dark, { y: 0.15, z: 0.24, spread: 0.2, r: 0.078 });
        for (const x of [-0.2, 0.2]) {
          const lock = mesh(new THREE.CapsuleGeometry(0.07, 0.52, 6, 10), mat(dark));
          lock.position.set(x, -0.28, -0.04);
          lock.rotation.z = x > 0 ? -0.08 : 0.08;
          head.add(lock);
          const tip = mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(dark));
          tip.position.set(x * 1.05, -0.54, -0.03);
          head.add(tip);
        }
        const back = mesh(new THREE.CapsuleGeometry(0.1, 0.36, 6, 10), mat(dark));
        back.position.set(0, -0.2, -0.16);
        head.add(back);
        const ribbon = bow(0xc5e4f7);
        ribbon.position.set(0, 0.36, 0.04);
        ribbon.scale.setScalar(1.28);
        head.add(ribbon);
        const clip = flowerClip(0xfff6ea, 0xffe8c8);
        clip.position.set(-0.22, 0.08, 0.22);
        clip.scale.setScalar(0.95);
        head.add(clip);
      },
      prop: () => {
        const g = new THREE.Group();
        const cover = mesh(rbox(0.2, 0.26, 0.04, 0.02), mat(0x8d5a36));
        const page = mesh(rbox(0.17, 0.23, 0.016, 0.01), mat(0xfffaf3), false);
        page.position.z = 0.022;
        g.add(cover, page);
        return g;
      },
      propPos: [0, 0.5, 0.24],
      propRot: [0.18, 0, 0],
    }),
    fabao: chibi({
      dress: 0xc4a7e8,
      shirt: 0xc4a7e8,
      skirt: true,
      collar: 0xfff8fe,
      puffSleeves: 0xd4bff0,
      shoes: 0x8d74b0,
      hold: true,
      hair: (head) => {
        const lav = 0xcbb4e8;
        hairVolume(head, lav, { sy: 1.12, cy: 0.1, sideR: 0.15, sideY: 0.02 });
        scallopBangs(head, lav, { y: 0.16, z: 0.24, spread: 0.21, r: 0.08 });
        for (const x of [-0.2, 0.2]) {
          const lock = mesh(new THREE.CapsuleGeometry(0.065, 0.22, 5, 8), mat(lav));
          lock.position.set(x, -0.16, -0.02);
          head.add(lock);
        }
        const shine = mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xe6d8f8), false);
        shine.scale.set(1.2, 0.5, 0.4);
        shine.position.set(0.08, 0.3, 0.02);
        head.add(shine);
      },
      prop: () => {
        const g = new THREE.Group();
        const cover = mesh(rbox(0.2, 0.27, 0.045, 0.02), mat(0x8a6c48));
        const page = mesh(rbox(0.16, 0.23, 0.016, 0.01), mat(0xfff8ee), false);
        page.position.z = 0.026;
        g.add(cover, page);
        return g;
      },
      propPos: [0, 0.5, 0.24],
      propRot: [0.18, 0, 0],
    }),
    douhua: chibi({
      dress: 0xf6d889,
      shirt: 0xf6d889,
      skirt: true,
      puffSleeves: 0xffe9b0,
      shoes: 0xc4894a,
      hold: true,
      hair: (head) => {
        const br = 0xb8895c;
        hairVolume(head, br, { sy: 1.04, cy: 0.07, sideR: 0.145, sideY: 0.0 });
        scallopBangs(head, br, { y: 0.15, z: 0.24, spread: 0.2, r: 0.078 });
        const flower = flowerClip(0xf7b7c8, 0xffe08a);
        flower.position.set(0.2, 0.16, 0.18);
        head.add(flower);
      },
      prop: () => {
        const g = new THREE.Group();
        const plate = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), mat(0xfff6ea));
        const sponge = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 14), mat(0xf0c27a));
        sponge.position.y = 0.04;
        const frost = mesh(new THREE.SphereGeometry(0.095, 12, 10), mat(0xf7a8c4));
        frost.scale.y = 0.55;
        frost.position.y = 0.09;
        const cherry = mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0xe85d6c));
        cherry.position.y = 0.14;
        g.add(plate, sponge, frost, cherry);
        return g;
      },
      propPos: [0, 0.52, 0.22],
    }),
    tiesuan: chibi({
      dress: 0xfff8f2,
      shirt: 0xfff8f2,
      vest: 0xa9ddd0,
      bowTie: true,
      tie: 0x6fb5aa,
      legs: 0x8aa8c8,
      shoes: 0x4a5563,
      hold: true,
      hair: (head) => {
        const dark = 0x3a3430;
        const cap = mesh(new THREE.SphereGeometry(0.34, 16, 14), mat(dark));
        cap.scale.set(1.05, 0.72, 0.92);
        cap.position.set(0, 0.14, -0.04);
        head.add(cap);
        const swoosh = mesh(new THREE.SphereGeometry(0.14, 12, 10), mat(dark));
        swoosh.scale.set(1.35, 0.7, 0.7);
        swoosh.position.set(-0.06, 0.26, 0.12);
        swoosh.rotation.z = 0.35;
        head.add(swoosh);
        const tuft = mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(dark));
        tuft.scale.set(1.1, 0.7, 0.7);
        tuft.position.set(0.08, 0.28, 0.02);
        head.add(tuft);
        for (const x of [-0.22, 0.22]) {
          const side = mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(dark));
          side.scale.set(0.7, 0.95, 0.75);
          side.position.set(x, 0.04, -0.02);
          head.add(side);
        }
      },
      extraHead: (head) => {
        const frame = mat(0x322c2a);
        for (const x of [-0.1, 0.1]) {
          const ring = mesh(new THREE.TorusGeometry(0.062, 0.009, 8, 16), frame, false);
          ring.position.set(x, 0.02, 0.3);
          head.add(ring);
        }
        const bridge = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), frame, false);
        bridge.rotation.z = Math.PI / 2;
        bridge.position.set(0, 0.02, 0.305);
        head.add(bridge);
        for (const x of [-1, 1]) {
          const arm = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 6), frame, false);
          arm.rotation.y = x * 0.7;
          arm.position.set(x * 0.155, 0.02, 0.24);
          head.add(arm);
        }
      },
      prop: () => {
        const g = new THREE.Group();
        const wood = mat(0xc4894a);
        g.add(mesh(rbox(0.34, 0.26, 0.035, 0.02), wood));
        const rail = mesh(rbox(0.36, 0.03, 0.04, 0.01), wood);
        rail.position.y = 0.13;
        const rail2 = mesh(rbox(0.36, 0.03, 0.04, 0.01), wood);
        rail2.position.y = -0.13;
        g.add(rail, rail2);
        for (let i = 0; i < 4; i++) {
          const y = -0.08 + i * 0.055;
          const rod = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 5), mat(0xf3ecdf), false);
          rod.rotation.z = Math.PI / 2;
          rod.position.set(0, y, 0.02);
          g.add(rod);
          for (let j = 0; j < 5; j++) {
            const bead = mesh(new THREE.SphereGeometry(0.02, 7, 6), mat(j % 2 ? 0x6d3a34 : 0xb56a4a), false);
            bead.scale.set(1.15, 0.7, 0.7);
            bead.position.set(-0.1 + j * 0.05, y, 0.025);
            g.add(bead);
          }
        }
        return g;
      },
      propPos: [0, 0.5, 0.24],
      propRot: [0.12, 0, 0],
    }),
  };

  const actors = {};
  const routes = {
    grok: [
      [-4.3, 1.2],
      [-1.6, 1.3],
      [1.35, 1.22],
      [1.28, 0.15],
      [1.15, -1.05],
      [1.05, -2.2],
    ],
    tingyu: [
      [-2.7, 1.25],
      [0.2, 1.32],
      [1.35, 1.22],
      [1.28, 0.15],
      [1.15, -1.05],
      [1.05, -2.2],
    ],
    fabao: [
      [1.2, -0.35],
      [1.2, -1.15],
      [1.05, -2.2],
    ],
    douhua: [
      [3.0, 1.18],
      [1.35, 1.22],
      [1.28, 0.15],
      [1.15, -1.05],
      [1.05, -2.2],
    ],
    tiesuan: [
      [4.2, 1.15],
      [1.4, 1.2],
      [1.28, 0.15],
      [1.15, -1.05],
      [1.05, -2.2],
    ],
  };

  for (const meta of CHARACTERS) {
    const spot = LAYOUT[meta.id];
    const front = 1.12;
    const hx = spot.x + Math.sin(spot.rot) * front;
    const hz = spot.z + Math.cos(spot.rot) * front;
    const actor = built[meta.id];
    actor.id = meta.id;
    actor.name = meta.name;
    actor.sign = meta.sign;
    actor.home = new THREE.Vector3(hx, 0, hz);
    actor.waypoints = routes[meta.id].map(([x, z]) => new THREE.Vector3(x, 0, z));
    actor.waypoints[actor.waypoints.length - 1].copy(VISIT);
    actor.group.position.set(hx, 0.02, hz);
    actor.group.userData.pick = meta.id;
    actor.mode = "idle";
    actor.route = null;
    actor.routeIndex = 0;
    actor.routeAlong = 0;
    actor.visitLeft = 0;
    actor.wanderLeft = 1 + Math.random();
    actor.wanderTarget = new THREE.Vector3(hx, 0, hz);
    actor.phase = Math.random() * Math.PI * 2;
    actor.moving = false;
    scene.add(actor.group);
    pickables.push(actor.group);

    const plate = namePlate(meta.name);
    plate.position.set(hx, 0.22, hz + 0.48);
    scene.add(plate);

    const connector = ribbon(
      [
        [hx, hz - 0.15],
        [hx, Math.min(hz + 0.7, 1.2)],
      ],
      0.42,
      0.042,
      pathMat
    );
    scene.add(connector);
    actors[meta.id] = actor;
  }

  // Short trails from the side cottages onto the front path.
  scene.add(
    ribbon(
      [
        [-5.3, 0.55],
        [-5.2, 1.18],
      ],
      0.42,
      0.042,
      pathMat
    )
  );
  scene.add(
    ribbon(
      [
        [5.45, 0.65],
        [5.3, 1.12],
      ],
      0.42,
      0.042,
      pathMat
    )
  );

  let userMoved = false;
  controls.addEventListener("start", () => {
    userMoved = true;
  });

  function frameCamera() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const portrait = aspect < 0.92;
    // Narrow phones need a wider view so all five cottages stay on screen.
    const hFovDeg = portrait ? 58 : 40;
    const vFov = (2 * Math.atan(Math.tan((hFovDeg * Math.PI) / 360) / aspect) * 180) / Math.PI;
    camera.fov = Math.max(32, Math.min(vFov, 92));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    controls.maxDistance = portrait ? 28 : 18;
    controls.minDistance = portrait ? 10 : 8.5;
    if (!userMoved) {
      camera.position.set(0.05, portrait ? 9.5 : 8.2, portrait ? 13.0 : 11.6);
      controls.target.set(0, portrait ? 0.55 : 0.7, portrait ? -0.5 : -0.7);
    }
    controls.update();
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    labelLayer.setSize(w, h);
    frameCamera();
  }

  function project(id) {
    const obj = houses[id] || actors[id]?.group;
    if (!obj) return null;
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.y += id === "president" ? 0.7 : 0.65;
    v.project(camera);
    const rect = canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-v.y * 0.5 + 0.5) * rect.height + rect.top,
    };
  }

  function updateDecor(t) {
    clouds.forEach((c, i) => {
      c.position.x = c.userData.baseX + Math.sin(t * 0.15 + i) * 0.35;
    });
    const tingyu = houses.tingyu;
    if (tingyu?.userData.dish) tingyu.userData.dish.rotation.y = Math.sin(t * 0.4) * 0.4;
    const fabao = houses.fabao;
    if (fabao?.userData.scales) fabao.userData.scales.rotation.z = Math.sin(t * 0.8) * 0.08;
  }

  resize();

  return {
    scene,
    camera,
    renderer,
    labelLayer,
    controls,
    houses,
    actors,
    pickables,
    resize,
    project,
    updateDecor,
    frameCamera,
  };
}
