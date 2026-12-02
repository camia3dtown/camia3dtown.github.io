import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

// 粉彩大辦公室（2026-11-27 總裁核准概念圖）。
export const CHARACTERS = [
  { id: "grok", name: "執行長", sign: "團隊目標", art: "ceo",
    intro: "我是執行長，負責帶團隊把目標落地。週會重點我會先幫總裁整理好。",
    greet: "總裁好，我是執行長，負責團隊目標。有要決策的再叫我。" },
  { id: "tingyu", name: "聽語秘書", sign: "語音協助", art: "tingyu",
    intro: "我是聽語秘書，負責語音協助。總裁用說的，我來幫忙聽和記。",
    greet: "總裁好，我是聽語秘書，負責語音協助。有要吩咐的請直接說。" },
  { id: "fabao", name: "法寶", sign: "法律整理", art: "fabao",
    intro: "我是法寶，負責法律整理。合約和文件歸檔交給我。",
    greet: "總裁好，我是法寶，負責法律整理。需要看文件再叫我。" },
  { id: "douhua", name: "豆花", sign: "甜點支援", art: "douhua",
    intro: "我是豆花，負責甜點支援。活動和海報我會先準備好，再請總裁選。",
    greet: "總裁好，我是豆花，負責甜點支援。想吃甜的或要看海報隨時叫我。" },
  { id: "tiesuan", name: "鐵算盤", sign: "金流紀錄", art: "tiesuan",
    intro: "我是鐵算盤，負責金流紀錄。收支和對帳我會盯好。",
    greet: "總裁好，我是鐵算盤，負責金流紀錄。帳目有問題立刻跟您說。" },
  { id: "jianjian", name: "剪剪", sign: "剪片師", art: "jianjian",
    intro: "我是剪剪，團隊的剪片師。負責把今天的短影音先粗剪好，再交給閃閃加動態。",
    greet: "總裁好，我是剪剪，負責剪片。有要看的片段隨時叫我！" },
  { id: "shanshan", name: "閃閃", sign: "動態字幕／開頭鉤子", art: "shanshan",
    intro: "我是閃閃，負責動態字幕和開頭鉤子。粗剪過來後，我會把畫面變好看、字也跟著動。",
    greet: "總裁好，我是閃閃，負責動態字幕和開頭鉤子。做好了再交給文文。" },
  { id: "wenwen", name: "文文", sign: "社群文案與排程", art: "wenwen",
    intro: "我是文文，負責社群文案和排程。文案會先放在待審盤，總裁看過批准才會發。",
    greet: "總裁好，我是文文，負責社群文案和排程。草稿好了會先請總裁看過。" },
];

// 2026-12-02 總裁定：左邊全部男生夥伴、右邊全部女生夥伴，中間走道（圓形地毯）隔開，一眼能數人數。
// 總裁最大桌仍在最後面中間（不列入左右側人數）。side：櫃子／書架放在桌子的哪一邊（-1 左、1 右），靠外側以免擋中間走道。
const TEAM_MALE = ["jianjian", "shanshan", "wenwen", "tiesuan"];
const TEAM_FEMALE = ["grok", "tingyu", "fabao", "douhua"];
const LAYOUT = {
  // 左側男生：前排剪剪、閃閃；後排鐵算盤、文文
  jianjian: { x: -6.95, z: 1.45, side: -1, color: 0xf4b496, trim: 0xffd8c8 },
  shanshan: { x: -3.85, z: 1.45, side: -1, color: 0xefc56e, trim: 0xffe9b8 },
  tiesuan: { x: -6.95, z: -2.85, side: -1, color: 0xa8dcc6, trim: 0xd8f2e6 },
  wenwen: { x: -3.85, z: -2.85, side: -1, color: 0xb7b6e6, trim: 0xdddcf6 },
  // 右側女生：前排豆花、聽語；後排執行長、法寶（執行長靠中間走道、較近總裁桌）
  douhua: { x: 3.85, z: 1.45, side: 1, color: 0xf8dc8a, trim: 0xfff0c4 },
  tingyu: { x: 6.95, z: 1.45, side: 1, color: 0xa9cdf0, trim: 0xd9ebfa },
  grok: { x: 3.85, z: -2.85, side: 1, color: 0xf6b6cb, trim: 0xfde0ea },
  fabao: { x: 6.95, z: -2.85, side: 1, color: 0xc9b3ec, trim: 0xe9dcfa, board: [0.85, 2.15] },
};
const PRESIDENT = { x: 0, z: -6.6 };
// 總裁本人的立體人偶：2026-11-27 總裁要求先藏起來（等 2D 新設計核准），椅子保持空著。程式保留，改成 true 就會出現。
const SHOW_PRESIDENT_FIGURE = false;
const DOOR = { x: -10.5, z: -6.2 };
// 2026-12-02：總裁說沙發要在預設鏡頭的「右上角」才看得到（畫面右上＝辦公室右後方、法寶一側靠後牆），面向辦公室，預設鏡頭看得到人影。
// 不擋法寶／執行長的桌子、女生標示、中間地毯走道、剪剪→閃閃→文文交接路線。訪客從門口沿總裁桌前方走到右後沙發角。
const SOFA = { x: 8.55, z: -6.55, rot: 0 };

export function createTown(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfbe3e8);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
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
  controls.minDistance = 9;
  controls.maxDistance = 30;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.12; // 不會轉到地板下面
  controls.minAzimuthAngle = -0.7;
  controls.maxAzimuthAngle = 0.7;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.6;
  controls.target.set(0, 0.6, -1.6);
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const hemi = new THREE.HemisphereLight(0xfff8f4, 0xf0d4cc, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6ee, 1.15);
  sun.position.set(6, 16, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 40;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffe6f0, 0.35);
  fill.position.set(-8, 6, 6);
  scene.add(fill);

  const mats = new Map();
  function mat(color, extra) {
    const key = color + JSON.stringify(extra || {});
    if (!mats.has(key)) {
      mats.set(key, new THREE.MeshLambertMaterial({ color, ...(extra || {}) }));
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
  function label(text, className) {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    return new CSS2DObject(el);
  }
  function roleSign(text, accent) {
    const obj = label(text, "role-sign");
    obj.element.style.setProperty("--accent", accent);
    return obj;
  }
  function namePlate(text) {
    return label(text, "name-plate");
  }
  // 桌子上方的完整任務看板（底部對齊錨點，往上長）。
  function taskboard(accent) {
    const anchor = document.createElement("div");
    anchor.className = "board-anchor";
    const el = document.createElement("div");
    el.className = "taskbar desk-board";
    el.style.setProperty("--accent", accent);
    el.innerHTML = '<div class="taskbar-item"><span class="lamp"></span><div class="taskbar-body"><div class="taskbar-text">讀取任務中</div></div></div>';
    anchor.appendChild(el);
    const obj = new CSS2DObject(anchor);
    return { el, obj };
  }
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  const pickables = [];
  const houses = {};

  // ---------- 房間 ----------
  const ROOM = { x0: -10.5, x1: 10.5, z0: -9.0, z1: 4.9 };
  const W = ROOM.x1 - ROOM.x0;
  const D = ROOM.z1 - ROOM.z0;
  const floor = mesh(rbox(W, 0.3, D, 0.12), mat(0xf3e2d3), false);
  floor.position.set((ROOM.x0 + ROOM.x1) / 2, -0.15, (ROOM.z0 + ROOM.z1) / 2);
  scene.add(floor);
  // 粉色外框底座
  const base = mesh(rbox(W + 0.6, 0.5, D + 0.6, 0.2), mat(0xf3b9c6), false);
  base.position.set(floor.position.x, -0.42, floor.position.z);
  scene.add(base);

  const wallMat = mat(0xfbeee4);
  const wainscot = mat(0xf6cdd6);
  // 牆壁分三組：鏡頭轉到牆外面時那面牆會先藏起來，才看得到夥伴的背面
  const walls = { back: new THREE.Group(), left: new THREE.Group(), right: new THREE.Group() };
  scene.add(walls.back, walls.left, walls.right);
  const backWall = mesh(rbox(W, 3.4, 0.3, 0.08), wallMat);
  backWall.position.set(floor.position.x, 1.7, ROOM.z0 - 0.15);
  walls.back.add(backWall);
  const backTrim = mesh(rbox(W, 0.7, 0.34, 0.06), wainscot, false);
  backTrim.position.set(floor.position.x, 0.35, ROOM.z0 - 0.12);
  walls.back.add(backTrim);
  for (const sx of [-1, 1]) {
    const side = mesh(rbox(0.3, 3.4, D, 0.08), wallMat);
    side.position.set(sx > 0 ? ROOM.x1 + 0.15 : ROOM.x0 - 0.15, 1.7, floor.position.z);
    (sx > 0 ? walls.right : walls.left).add(side);
    const st = mesh(rbox(0.34, 0.7, D, 0.06), wainscot, false);
    st.position.set(side.position.x - sx * 0.02, 0.35, floor.position.z);
    (sx > 0 ? walls.right : walls.left).add(st);
  }

  // 窗戶（右後方）與窗簾
  function windowFrame(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    const frame = mesh(rbox(2.6, 1.9, 0.12, 0.06), mat(0xfff8f0));
    const sky = mesh(new THREE.PlaneGeometry(2.3, 1.6), mat(0xbfe3fb), false);
    sky.position.z = 0.07;
    g.add(frame, sky);
    for (const [cx, cy, s] of [[-0.6, 0.3, 0.28], [0.5, -0.2, 0.34], [0.1, 0.45, 0.22]]) {
      const c = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const puff = mesh(new THREE.SphereGeometry(s * (i === 1 ? 1 : 0.75), 12, 10), mat(0xffffff), false);
        puff.scale.z = 0.3;
        puff.position.set((i - 1) * s * 0.9, i === 1 ? s * 0.25 : 0, 0.09);
        c.add(puff);
      }
      c.position.set(cx, cy, 0);
      g.add(c);
    }
    const barV = mesh(rbox(0.06, 1.6, 0.06, 0.02), mat(0xfff8f0), false);
    barV.position.z = 0.1;
    const barH = mesh(rbox(2.3, 0.06, 0.06, 0.02), mat(0xfff8f0), false);
    barH.position.z = 0.1;
    g.add(barV, barH);
    for (const sx of [-1, 1]) {
      const curtain = mesh(new THREE.CapsuleGeometry(0.2, 1.7, 6, 12), mat(0xf6a9bd));
      curtain.scale.z = 0.5;
      curtain.position.set(sx * 1.45, -0.1, 0.2);
      const tie = mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), mat(0xf28aa6), false);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(sx * 1.45, -0.3, 0.2);
      g.add(curtain, tie);
    }
    const rod = mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.3, 8), mat(0xe8b8a0), false);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 1.05, 0.2);
    g.add(rod);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    scene.add(g);
    return g;
  }
  walls.back.attach(windowFrame(4.0, 1.95, ROOM.z0 + 0.02));
  walls.right.attach(windowFrame(ROOM.x1 - 0.02, 1.95, -3.2, -Math.PI / 2));

  // 門（左後方），訪客從這裡進來
  const doorG = new THREE.Group();
  const doorFrame = mesh(rbox(1.5, 2.5, 0.14, 0.08), mat(0xfff8f0));
  const doorPanel = mesh(rbox(1.24, 2.28, 0.1, 0.08), mat(0xf6b6c8));
  doorPanel.position.set(0, -0.06, 0.07);
  const knob = mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0xe8c070), false);
  knob.position.set(0.42, -0.1, 0.16);
  const heartWin = mesh(new THREE.SphereGeometry(0.16, 12, 10), mat(0xfde0ea), false);
  heartWin.scale.z = 0.3;
  heartWin.position.set(0, 0.55, 0.13);
  doorG.add(doorFrame, doorPanel, knob, heartWin);
  doorG.position.set(ROOM.x0 + 0.04, 1.25, DOOR.z);
  doorG.rotation.y = Math.PI / 2;
  walls.left.add(doorG);
  const doorMat = mesh(rbox(0.8, 0.03, 1.5, 0.02), mat(0xf7c9a0), false);
  doorMat.position.set(ROOM.x0 + 0.6, 0.015, DOOR.z);
  scene.add(doorMat);

  // 圓形粉彩地毯
  const rug = new THREE.Group();
  const rugColors = [0xf9c9d6, 0xd8c8f0, 0xc4e6d6, 0xfbe3b8, 0xc8def4, 0xf3d3e8];
  for (let i = 0; i < rugColors.length; i++) {
    const seg = mesh(
      new THREE.CircleGeometry(2.9, 24, (i / rugColors.length) * Math.PI * 2, (Math.PI * 2) / rugColors.length),
      mat(rugColors[i]),
      false
    );
    seg.rotation.x = -Math.PI / 2;
    rug.add(seg);
  }
  const rugEdge = mesh(new THREE.TorusGeometry(2.9, 0.06, 6, 48), mat(0xfff4ea), false);
  rugEdge.rotation.x = Math.PI / 2;
  rug.add(rugEdge);
  rug.position.set(0, 0.012, -0.2);
  scene.add(rug);

  // ---------- 家具小工具 ----------
  function plant(x, z, s = 1, pot = 0xf6b6c8) {
    const g = new THREE.Group();
    const p = mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 16), mat(pot));
    p.position.y = 0.21;
    const rim = mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 16), mat(0xfff4ea), false);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.42;
    g.add(p, rim);
    const leafM = mat(0x8fcf8a);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = mesh(new THREE.SphereGeometry(0.17, 10, 8), leafM);
      leaf.scale.set(0.6, 1.2, 0.35);
      leaf.position.set(Math.cos(a) * 0.16, 0.66 + (i % 2) * 0.12, Math.sin(a) * 0.16);
      leaf.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
      g.add(leaf);
    }
    const top = mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x9ed898));
    top.scale.set(0.7, 1.3, 0.5);
    top.position.y = 0.92;
    g.add(top);
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }
  function chair(color) {
    const g = new THREE.Group();
    const seat = mesh(rbox(0.62, 0.14, 0.58, 0.06), mat(color));
    seat.position.y = 0.4;
    const back = mesh(rbox(0.62, 0.62, 0.12, 0.06), mat(color));
    back.position.set(0, 0.74, -0.27);
    const post = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 8), mat(0xfff4ea));
    post.position.y = 0.2;
    const foot = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14), mat(0xfff4ea));
    foot.position.y = 0.03;
    g.add(seat, back, post, foot);
    return g;
  }
  function desk(w, d, h, color, trim) {
    const g = new THREE.Group();
    const top = mesh(rbox(w, 0.12, d, 0.05), mat(trim));
    top.position.y = h - 0.06;
    const topColor = mesh(rbox(w - 0.08, 0.04, d - 0.08, 0.02), mat(color), false);
    topColor.position.y = h + 0.005;
    g.add(top, topColor);
    const pedW = Math.min(0.5, w * 0.28);
    for (const sx of [-1, 1]) {
      const ped = mesh(rbox(pedW, h - 0.12, d - 0.1, 0.05), mat(color));
      ped.position.set(sx * (w / 2 - pedW / 2 - 0.05), (h - 0.12) / 2, 0);
      g.add(ped);
      for (let i = 0; i < 2; i++) {
        const drw = mesh(rbox(pedW - 0.1, (h - 0.2) / 2 - 0.06, 0.04, 0.03), mat(trim), false);
        drw.position.set(ped.position.x, 0.12 + i * ((h - 0.2) / 2) + (h - 0.2) / 4, d / 2 - 0.04);
        const k = mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0xe8c070), false);
        k.position.set(ped.position.x, drw.position.y, d / 2 - 0.0);
        g.add(drw, k);
      }
    }
    const modesty = mesh(rbox(w - pedW * 2 - 0.1, h * 0.5, 0.06, 0.03), mat(color));
    modesty.position.set(0, h * 0.55, d / 2 - 0.12);
    g.add(modesty);
    return g;
  }
  function book(color, w = 0.08, h = 0.3, dz = 0.22) {
    return mesh(rbox(w, h, dz, 0.015), mat(color));
  }
  // 櫃子／書架：可以抽出的那本書放在 userData.pullBook。
  function shelf(color, trim, kind) {
    const g = new THREE.Group();
    const H = 1.55;
    const body = mesh(rbox(1.0, H, 0.5, 0.06), mat(trim));
    body.position.y = H / 2;
    g.add(body);
    const back = mesh(rbox(0.9, H - 0.12, 0.04, 0.02), mat(color), false);
    back.position.set(0, H / 2, -0.18);
    g.add(back);
    const bookColors = [0xf6a9bd, 0xa9cdf0, 0xf8dc8a, 0xc9b3ec, 0xa8dcc6, 0xfbd0b0];
    let pullBook = null;
    for (let row = 0; row < 3; row++) {
      const y = 0.18 + row * 0.47;
      const board = mesh(rbox(0.9, 0.04, 0.42, 0.02), mat(0xfff8f0), false);
      board.position.set(0, y - 0.02, 0.02);
      g.add(board);
      if (row === 0 && kind === "drawers") {
        for (const sx of [-1, 1]) {
          const dr = mesh(rbox(0.4, 0.34, 0.06, 0.04), mat(color), false);
          dr.position.set(sx * 0.215, y + 0.18, 0.23);
          const kn = mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0xe8c070), false);
          kn.position.set(sx * 0.215, y + 0.2, 0.27);
          g.add(dr, kn);
        }
        continue;
      }
      let x = -0.38;
      let i = row * 2;
      while (x < 0.32) {
        const bw = 0.07 + ((i * 37) % 5) * 0.012;
        const bh = 0.28 + ((i * 13) % 4) * 0.03;
        const b = book(bookColors[i % bookColors.length], bw, bh);
        b.position.set(x + bw / 2, y + bh / 2, 0.04);
        g.add(b);
        if (row === 1 && !pullBook && x > -0.05) {
          pullBook = b;
          b.material = mat(0xfff0a8);
        }
        x += bw + 0.012;
        i++;
      }
    }
    const topDeco = new THREE.Group();
    g.add(topDeco);
    g.userData.pullBook = pullBook;
    g.userData.pullBase = pullBook.position.clone();
    g.userData.topDeco = topDeco;
    return g;
  }
  function sofa(color, seats = 2) {
    // 軟呼呼的粉彩沙發：分開的圓潤坐墊與靠墊、滾圓扶手、小圓腳
    const g = new THREE.Group();
    const pitch = 0.78;
    const w = pitch * seats + 0.42;
    for (const [fx, fz] of [[-w / 2 + 0.16, 0.3], [w / 2 - 0.16, 0.3], [-w / 2 + 0.16, -0.26], [w / 2 - 0.16, -0.26]]) {
      const foot = mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(0xe8c070), false);
      foot.scale.y = 0.65;
      foot.position.set(fx, 0.055, fz);
      g.add(foot);
    }
    const base = mesh(rbox(w, 0.2, 0.88, 0.1), mat(0xfff6ea));
    base.position.y = 0.2;
    g.add(base);
    for (let i = 0; i < seats; i++) {
      const x = -((seats - 1) * pitch) / 2 + i * pitch;
      const cush = mesh(rbox(0.68, 0.2, 0.7, 0.1), mat(color));
      cush.position.set(x, 0.36, 0.05);
      g.add(cush);
      const btn = mesh(new THREE.SphereGeometry(0.032, 8, 6), mat(0xfff4ea), false);
      btn.position.set(x, 0.47, 0.08);
      g.add(btn);
      const bk = mesh(rbox(0.66, 0.52, 0.22, 0.11), mat(color));
      bk.position.set(x, 0.62, -0.3);
      bk.rotation.x = -0.2;
      g.add(bk);
    }
    const back = mesh(rbox(w, 0.46, 0.16, 0.08), mat(0xfff6ea));
    back.position.set(0, 0.5, -0.4);
    g.add(back);
    for (const sx of [-1, 1]) {
      const arm = mesh(rbox(0.2, 0.36, 0.82, 0.1), mat(0xfff6ea));
      arm.position.set(sx * (w / 2 - 0.07), 0.38, 0);
      g.add(arm);
      const bolster = mesh(new THREE.SphereGeometry(0.125, 12, 10), mat(0xfde0ea));
      bolster.scale.set(0.85, 0.7, 1.65);
      bolster.position.set(sx * (w / 2 - 0.09), 0.56, 0.02);
      g.add(bolster);
    }
    [[0xfbd0dc, -0.28, 0.08], [0xc9b3ec, 0.24, -0.12], [0xf8dc8a, 0.02, 0.16]].forEach(([col, x, rz], i) => {
      if (i >= seats + 1) return;
      const pillow = mesh(rbox(0.28, 0.26, 0.12, 0.08), mat(col), false);
      pillow.position.set(x, 0.64, -0.16);
      pillow.rotation.z = rz;
      g.add(pillow);
    });
    g.userData.seatPitch = pitch;
    g.userData.seatCount = seats;
    return g;
  }

  function armchair(color) {
    const g = new THREE.Group();
    for (const [fx, fz] of [[-0.22, 0.22], [0.22, 0.22], [-0.22, -0.2], [0.22, -0.2]]) {
      const foot = mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xe8c070), false);
      foot.scale.y = 0.65;
      foot.position.set(fx, 0.05, fz);
      g.add(foot);
    }
    const base = mesh(rbox(0.62, 0.2, 0.62, 0.1), mat(0xfff6ea));
    base.position.y = 0.2;
    const cush = mesh(rbox(0.5, 0.18, 0.5, 0.1), mat(color));
    cush.position.set(0, 0.35, 0.04);
    const bk = mesh(rbox(0.52, 0.5, 0.2, 0.11), mat(color));
    bk.position.set(0, 0.6, -0.22);
    bk.rotation.x = -0.18;
    g.add(base, cush, bk);
    for (const sx of [-1, 1]) {
      const arm = mesh(rbox(0.14, 0.3, 0.54, 0.08), mat(0xfff6ea));
      arm.position.set(sx * 0.28, 0.36, 0);
      g.add(arm);
    }
    const pillow = mesh(rbox(0.22, 0.2, 0.1, 0.07), mat(0xa8dcc6), false);
    pillow.position.set(0.05, 0.6, -0.08);
    pillow.rotation.z = 0.2;
    g.add(pillow);
    return g;
  }

  // ---------- 桌上小物 ----------
  // ---------- 豆沙花（韓式豆沙裱花）小零件 ----------
  const LEAF = 0x9fd39a;
  function pipedFlower(color, inner, r = 0.045, kind = "rose") {
    const f = new THREE.Group();
    const bud = mesh(new THREE.SphereGeometry(r * 0.42, 10, 8), mat(inner), false);
    bud.scale.set(1, kind === "rose" ? 1.15 : 0.8, 1);
    bud.position.y = r * 0.55;
    f.add(bud);
    const rings = kind === "rose" ? [[5, 0.48, 0.55, 0.45], [7, 0.82, 0.32, 0.9]] : [[6, 0.45, 0.5, 0.7], [8, 0.8, 0.3, 1.15], [9, 1.05, 0.12, 1.35]];
    rings.forEach(([n, rad, y, tilt], ri) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ri * 0.4;
        const petal = mesh(new THREE.SphereGeometry(r * 0.5, 10, 8), mat(ri === 0 ? inner : color), false);
        petal.scale.set(1.05, 0.95, 0.38);
        const piv = new THREE.Group();
        piv.rotation.y = a;
        petal.position.set(0, r * y, r * rad);
        petal.rotation.x = -tilt;
        piv.add(petal);
        f.add(piv);
      }
    });
    return f;
  }
  function leaf(len = 0.05) {
    const l = mesh(new THREE.SphereGeometry(len * 0.5, 8, 6), mat(LEAF), false);
    l.scale.set(0.45, 0.18, 1);
    return l;
  }
  const deskItems = {
    douhua(g, h) {
      const plate = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 18), mat(0xfff8f0));
      plate.position.set(-0.72, h + 0.02, 0.2);
      const cake = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 18), mat(0xfbd0dc));
      cake.position.set(-0.72, h + 0.13, 0.2);
      const cream = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 18), mat(0xfff8f0));
      cream.position.set(-0.72, h + 0.25, 0.2);
      const berry = mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0xf0606e));
      berry.scale.y = 1.2;
      berry.position.set(-0.72, h + 0.33, 0.2);
      g.add(plate, cake, cream, berry);
      // 蛋糕上加三朵豆沙花
      [[0.11, 0.06, 0xf6a9bd, 0xf08aa6, "rose"], [-0.11, 0.06, 0xd9c6f2, 0xbda6e8, "peony"], [0.0, -0.115, 0xfff1dc, 0xf6dcae, "rose"]].forEach(([dx, dz, c, ci, k]) => {
        const fl = pipedFlower(c, ci, 0.058, k);
        fl.position.set(-0.72 + dx, h + 0.275, 0.2 + dz);
        g.add(fl);
        const lf = leaf(0.05);
        lf.position.set(-0.72 + dx * 1.5, h + 0.28, 0.2 + dz * 1.5);
        lf.rotation.y = Math.atan2(dx, dz);
        g.add(lf);
      });
      const cup = (x, z, frost) => {
        const base = mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.1, 12), mat(0xfff0c4));
        base.position.set(x, h + 0.05, z);
        const top = mesh(new THREE.SphereGeometry(0.09, 12, 10), mat(frost));
        top.scale.y = 0.8;
        top.position.set(x, h + 0.13, z);
        const tip = mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0xf0606e), false);
        tip.position.set(x, h + 0.21, z);
        g.add(base, top, tip);
      };
      cup(0.05, 0.18, 0xf6a9bd);
      cup(0.3, 0.05, 0xc9b3ec);
      const mac = [0xa8dcc6, 0xf6a9bd, 0xf8dc8a];
      mac.forEach((c, i) => {
        const m = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), mat(c));
        m.position.set(0.55, h + 0.03 + i * 0.055, 0.2);
        g.add(m);
      });
    },
    fabao(g, h) {
      const s = new THREE.Group();
      const gold = mat(0xe9c46a);
      const baseS = mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.05, 14), gold);
      baseS.position.y = 0.025;
      const pole = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), gold);
      pole.position.y = 0.28;
      const beam = new THREE.Group();
      beam.position.y = 0.52;
      const bar = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), gold);
      bar.rotation.z = Math.PI / 2;
      beam.add(bar);
      for (const sx of [-1, 1]) {
        const pan = mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xf2d6f0));
        pan.position.set(sx * 0.27, -0.16, 0);
        const cord = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), gold, false);
        cord.position.set(sx * 0.27, -0.08, 0);
        beam.add(pan, cord);
      }
      const knobS = mesh(new THREE.SphereGeometry(0.04, 10, 8), gold);
      knobS.position.y = 0.56;
      s.add(baseS, pole, beam, knobS);
      s.position.set(0.7, h, 0.15);
      g.add(s);
      g.userData.scales = beam;
      const bc = [0xf6a9bd, 0xa9cdf0, 0xc9b3ec, 0xfff0c4];
      bc.forEach((c, i) => {
        const b = mesh(rbox(0.42, 0.07, 0.3, 0.02), mat(c));
        b.position.set(-0.5, h + 0.04 + i * 0.075, 0.05);
        b.rotation.y = (i % 2 ? 0.12 : -0.08);
        g.add(b);
      });
    },
    tingyu(g, h) {
      const nb = new THREE.Group();
      for (const sx of [-1, 1]) {
        const page = mesh(rbox(0.26, 0.02, 0.34, 0.01), mat(0xfffaf3));
        page.position.set(sx * 0.135, 0, 0);
        page.rotation.z = sx * -0.06;
        nb.add(page);
      }
      const cover = mesh(rbox(0.56, 0.015, 0.38, 0.01), mat(0x8fb6e0), false);
      cover.position.y = -0.012;
      nb.add(cover);
      for (let i = 0; i < 4; i++) {
        const line = mesh(rbox(0.18, 0.004, 0.012, 0.002), mat(0xb8c8dc), false);
        line.position.set(0.14, 0.014, -0.1 + i * 0.06);
        nb.add(line);
      }
      nb.position.set(-0.05, h + 0.02, 0.05);
      g.add(nb);
      const pen = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), mat(0x6f9fd8));
      pen.rotation.z = Math.PI / 2;
      pen.rotation.y = 0.5;
      pen.position.set(0.32, h + 0.02, 0.2);
      g.add(pen);
      // 耳麥
      const hs = new THREE.Group();
      const band = mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 16, Math.PI), mat(0xf6b6cb));
      hs.add(band);
      for (const sx of [-1, 1]) {
        const cup = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), mat(0xf6b6cb));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx * 0.11, 0, 0);
        hs.add(cup);
      }
      const mic = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), mat(0x8a8a9a), false);
      mic.rotation.z = 1.0;
      mic.position.set(-0.15, -0.04, 0.03);
      hs.add(mic);
      hs.position.set(-0.6, h + 0.06, -0.05);
      hs.rotation.set(-1.3, 0.3, 0);
      g.add(hs);
      // 文件盒
      const tray = mesh(rbox(0.36, 0.2, 0.26, 0.03), mat(0x8fb6e0));
      tray.position.set(0.58, h + 0.1, -0.12);
      g.add(tray);
      for (let i = 0; i < 4; i++) {
        const f = mesh(rbox(0.3, 0.26, 0.02, 0.005), mat(i % 2 ? 0xfffaf3 : 0xd9ebfa), false);
        f.position.set(0.58, h + 0.2, -0.2 + i * 0.05);
        g.add(f);
      }
    },
    tiesuan(g, h) {
      const ab = new THREE.Group();
      const wood = mat(0xd8a874);
      const frame = mesh(rbox(0.5, 0.36, 0.05, 0.02), wood);
      ab.add(frame);
      const inner = mesh(rbox(0.44, 0.3, 0.03, 0.01), mat(0xfff4ea), false);
      inner.position.z = 0.012;
      ab.add(inner);
      const beadC = [0xf6a9bd, 0xa9cdf0, 0xf8dc8a, 0xa8dcc6, 0xc9b3ec];
      for (let r = 0; r < 5; r++) {
        const y = -0.12 + r * 0.06;
        const rod = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.44, 5), mat(0xc0a080), false);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, y, 0.03);
        ab.add(rod);
        for (let j = 0; j < 5; j++) {
          const bead = mesh(new THREE.SphereGeometry(0.024, 8, 6), mat(beadC[r]), false);
          bead.scale.set(1.2, 0.8, 0.8);
          bead.position.set(-0.16 + j * 0.06 + (j > 2 ? 0.06 : 0), y, 0.035);
          ab.add(bead);
        }
      }
      ab.position.set(0.5, h + 0.2, -0.1);
      ab.rotation.x = -0.25;
      g.add(ab);
      // 帳本
      const ledger = new THREE.Group();
      const lc = mesh(rbox(0.5, 0.03, 0.36, 0.01), mat(0x8bc4a8));
      const lp = mesh(rbox(0.46, 0.02, 0.32, 0.01), mat(0xfffaf3), false);
      lp.position.y = 0.022;
      ledger.add(lc, lp);
      for (let i = 0; i < 5; i++) {
        const line = mesh(rbox(0.38, 0.004, 0.01, 0.002), mat(0xc8dcd0), false);
        line.position.set(0, 0.034, -0.12 + i * 0.06);
        ledger.add(line);
      }
      ledger.position.set(-0.1, h + 0.02, 0.08);
      g.add(ledger);
      // 計算機
      const calc = mesh(rbox(0.2, 0.04, 0.27, 0.03), mat(0xfff4ea));
      calc.position.set(-0.6, h + 0.02, 0.12);
      g.add(calc);
      const scr = mesh(rbox(0.15, 0.01, 0.06, 0.005), mat(0xbfe3d0), false);
      scr.position.set(-0.6, h + 0.045, 0.03);
      g.add(scr);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const k = mesh(rbox(0.035, 0.015, 0.035, 0.008), mat(0xa9cdf0), false);
          k.position.set(-0.65 + c * 0.05, h + 0.045, 0.1 + r * 0.05);
          g.add(k);
        }
      }
      // 金幣
      for (let i = 0; i < 6; i++) {
        const coin = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 14), mat(0xf2c75c));
        coin.position.set(0.2 + (i % 3) * 0.12, h + 0.01 + Math.floor(i / 3) * 0.016, 0.28 - (i % 2) * 0.03);
        g.add(coin);
      }
    },
    jianjian(g, h) {
      // 剪輯螢幕（彩色時間軸色塊，沒有文字）
      const mon = new THREE.Group();
      const screen = mesh(rbox(0.58, 0.38, 0.05, 0.04), mat(0xf4b496));
      screen.position.y = 0.36;
      const glow = mesh(new THREE.PlaneGeometry(0.5, 0.3), mat(0xffe8dc), false);
      glow.position.set(0, 0.36, -0.028);
      glow.rotation.y = Math.PI;
      const neck = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), mat(0xf4b496));
      neck.position.y = 0.1;
      const foot = mesh(rbox(0.24, 0.03, 0.15, 0.015), mat(0xf4b496));
      foot.position.y = 0.015;
      mon.add(screen, glow, neck, foot);
      // 時間軸色塊
      [0xf6a9bd, 0xa9cdf0, 0xf8dc8a, 0xa8dcc6].forEach((c, i) => {
        const bar = mesh(rbox(0.16 + (i % 2) * 0.06, 0.03, 0.03, 0.008), mat(c), false);
        bar.position.set(-0.12 + i * 0.08, 0.28, 0.03);
        mon.add(bar);
      });
      mon.position.set(0.55, h, -0.12);
      mon.rotation.y = Math.PI + 0.4;
      g.add(mon);
      // 場記板
      const clap = new THREE.Group();
      const board = mesh(rbox(0.28, 0.2, 0.04, 0.02), mat(0xc4894a));
      const bar = mesh(rbox(0.28, 0.05, 0.04, 0.02), mat(0xfff4ea));
      bar.position.set(0, 0.14, 0);
      bar.rotation.z = -0.35;
      clap.add(board, bar);
      [0xf6a9bd, 0xa9cdf0, 0xf8dc8a, 0xa8dcc6].forEach((c, i) => {
        const stripe = mesh(rbox(0.05, 0.035, 0.02, 0.006), mat(c), false);
        stripe.position.set(-0.09 + i * 0.06, 0.14, 0.02);
        stripe.rotation.z = -0.35;
        clap.add(stripe);
      });
      clap.position.set(-0.45, h + 0.12, 0.12);
      g.add(clap);
      // 耳麥
      const hs = new THREE.Group();
      const band = mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 16, Math.PI), mat(0xf4b496));
      hs.add(band);
      for (const sx of [-1, 1]) {
        const cup = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 12), mat(0xfff4ea));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx * 0.09, 0, 0);
        hs.add(cup);
      }
      hs.position.set(-0.15, h + 0.06, 0.18);
      hs.rotation.set(-1.2, 0.2, 0);
      g.add(hs);
    },
    shanshan(g, h) {
      // 繪圖平板（抽象色塊，沒有文字）
      const tab = new THREE.Group();
      const body = mesh(rbox(0.38, 0.02, 0.5, 0.02), mat(0xd8d6ea));
      const scr = mesh(rbox(0.32, 0.008, 0.42, 0.01), mat(0xfff6ea), false);
      scr.position.y = 0.012;
      tab.add(body, scr);
      [[-0.06, -0.06, 0xf6a9bd], [0.05, -0.02, 0xa9cdf0], [0.0, 0.08, 0xf8dc8a], [-0.08, 0.06, 0xc9b3ec]].forEach(([x, z, c]) => {
        const blob = mesh(new THREE.SphereGeometry(0.055, 10, 8), mat(c), false);
        blob.scale.set(1.2, 0.25, 1);
        blob.position.set(x, 0.022, z);
        tab.add(blob);
      });
      tab.position.set(-0.15, h + 0.02, 0.02);
      tab.rotation.y = 0.2;
      g.add(tab);
      const stylus = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), mat(0x7a8aa0));
      stylus.rotation.z = Math.PI / 2;
      stylus.rotation.y = 0.6;
      stylus.position.set(0.28, h + 0.02, 0.16);
      g.add(stylus);
      // 小星星別針座
      const star = mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xf2c75c));
      star.position.set(0.62, h + 0.04, -0.1);
      g.add(star);
      const mug = mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.11, 12), mat(0xffe9b8));
      mug.position.set(0.62, h + 0.06, 0.2);
      g.add(mug);
    },
    wenwen(g, h) {
      // 手帳與筆
      const nb = new THREE.Group();
      const cover = mesh(rbox(0.36, 0.025, 0.48, 0.015), mat(0xc5c3e8));
      const page = mesh(rbox(0.32, 0.018, 0.44, 0.01), mat(0xfffaf3), false);
      page.position.y = 0.02;
      nb.add(cover, page);
      for (let i = 0; i < 4; i++) {
        const line = mesh(rbox(0.24, 0.004, 0.012, 0.002), mat(0xd0cce8), false);
        line.position.set(0, 0.032, -0.12 + i * 0.08);
        nb.add(line);
      }
      nb.position.set(-0.15, h + 0.02, 0.05);
      g.add(nb);
      const pen = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), mat(0xb7b6e6));
      pen.rotation.z = Math.PI / 2;
      pen.rotation.y = 0.45;
      pen.position.set(0.22, h + 0.025, 0.18);
      g.add(pen);
      // 關閉螢幕的小手機（沒有文字）
      const phone = mesh(rbox(0.12, 0.02, 0.22, 0.015), mat(0xf4f0ea));
      phone.position.set(0.58, h + 0.015, 0.08);
      g.add(phone);
      const scr = mesh(rbox(0.09, 0.006, 0.16, 0.006), mat(0x3a3a42), false);
      scr.position.set(0.58, h + 0.028, 0.08);
      g.add(scr);
      // 小日曆磚（只有格子，沒有數字或文字）
      const cal = mesh(rbox(0.22, 0.16, 0.06, 0.02), mat(0xdddcf6));
      cal.position.set(0.55, h + 0.08, -0.18);
      g.add(cal);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cell = mesh(rbox(0.04, 0.03, 0.01, 0.004), mat(0xfffaf3), false);
          cell.position.set(0.49 + c * 0.05, h + 0.05 + r * 0.04, -0.15);
          g.add(cell);
        }
      }

      // 待總裁審核盒子（2026-12-02 總裁核准：只新增，不改原有手帳／筆／手機／日曆磚位置）
      const tray = new THREE.Group();
      const box = mesh(rbox(0.48, 0.12, 0.38, 0.03), mat(0xdddcf6));
      const inner = mesh(rbox(0.4, 0.06, 0.3, 0.02), mat(0xfffaf3), false);
      inner.position.y = 0.05;
      const front = mesh(rbox(0.48, 0.1, 0.03, 0.02), mat(0xb7b6e6), false);
      front.position.set(0, 0.08, 0.2);
      tray.add(box, inner, front, shorts.trayItems);
      shorts.trayItems.position.set(0, 0.02, 0);
      tray.position.set(-0.68, h + 0.02, 0.18);
      g.add(tray);
      g.userData.reviewTray = tray;
    },
    grok(g, h) {
      const mon = new THREE.Group();
      const screen = mesh(rbox(0.62, 0.42, 0.05, 0.04), mat(0xf6b6cb));
      screen.position.y = 0.38;
      const glow = mesh(new THREE.PlaneGeometry(0.54, 0.34), mat(0xfde8f0), false);
      glow.position.set(0, 0.38, -0.028);
      glow.rotation.y = Math.PI;
      const neck = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), mat(0xf6b6cb));
      neck.position.y = 0.1;
      const foot = mesh(rbox(0.26, 0.03, 0.16, 0.015), mat(0xf6b6cb));
      foot.position.y = 0.015;
      const heartLogo = mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xfff4ea), false);
      heartLogo.position.set(0, 0.38, 0.03);
      mon.add(screen, glow, neck, foot, heartLogo);
      mon.position.set(0.45, h, -0.12);
      mon.rotation.y = Math.PI + 0.45;
      g.add(mon);
      g.userData.screenGlow = glow;
      const kb = mesh(rbox(0.56, 0.035, 0.2, 0.02), mat(0xfde0ea));
      kb.position.set(-0.1, h + 0.02, -0.05);
      g.add(kb);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 9; c++) {
          const k = mesh(rbox(0.045, 0.012, 0.045, 0.006), mat(0xffffff), false);
          k.position.set(-0.3 + c * 0.05, h + 0.042, -0.11 + r * 0.055);
          g.add(k);
        }
      }
      const mouse = mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xffffff));
      mouse.scale.set(0.8, 0.5, 1.1);
      mouse.position.set(0.24, h + 0.02, 0.16);
      g.add(mouse);
      const mug = mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 12), mat(0xfff4ea));
      mug.position.set(0.8, h + 0.06, 0.26);
      g.add(mug);
      // 豆沙花工作台：淺粉工作墊、轉台上的小蛋糕＋擠好的花、擠花袋、花釘上的半朵玫瑰、小顏料罐
      const st = new THREE.Group();
      const matPad = mesh(rbox(0.52, 0.012, 0.46, 0.04), mat(0xfde3ea), false);
      matPad.position.set(0, 0.006, 0);
      st.add(matPad);
      const tt = new THREE.Group();
      const ttBase = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 16), mat(0xdfe3ec));
      ttBase.position.y = 0.037;
      const ttTop = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.018, 20), mat(0xeef0f6));
      ttTop.position.y = 0.071;
      const cakeB = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 18), mat(0xfff6ea));
      cakeB.position.y = 0.125;
      tt.add(ttBase, ttTop, cakeB);
      const top = 0.17;
      [[0, 0, 0xf6a9bd, 0xf08aa6, "peony", 0.062], [0.058, 0.045, 0xd9c6f2, 0xbda6e8, "rose", 0.05], [-0.06, 0.04, 0xfff1dc, 0xf6dcae, "rose", 0.048], [0.005, -0.065, 0xf9c4d2, 0xf2a0b8, "rose", 0.046]].forEach(([x, z, c, ci, k, r]) => {
        const fl = pipedFlower(c, ci, r, k);
        fl.position.set(x, top, z);
        tt.add(fl);
      });
      [[0.085, -0.02, 0.6], [-0.08, -0.04, 2.6], [0.04, 0.08, -0.9], [-0.03, 0.085, -2.2]].forEach(([x, z, ry]) => {
        const lf = leaf(0.055);
        lf.position.set(x, top + 0.012, z);
        lf.rotation.y = ry;
        tt.add(lf);
      });
      tt.position.set(-0.08, 0, -0.06);
      st.add(tt);
      // 擠花袋（躺著）＋花嘴
      const bag = new THREE.Group();
      const cone = mesh(new THREE.ConeGeometry(0.045, 0.2, 14), mat(0xd9c6f2));
      cone.rotation.z = Math.PI / 2;
      const twist = mesh(new THREE.SphereGeometry(0.03, 10, 8), mat(0xc9b3ec), false);
      twist.position.x = 0.11;
      const tip = mesh(new THREE.ConeGeometry(0.018, 0.04, 10), mat(0xd8dce6), false);
      tip.rotation.z = Math.PI / 2;
      tip.position.x = -0.115;
      bag.add(cone, twist, tip);
      bag.position.set(0.14, 0.048, 0.15);
      bag.rotation.y = -0.5;
      st.add(bag);
      // 花釘＋半朵玫瑰
      const nail = new THREE.Group();
      const stem = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.11, 8), mat(0xd8dce6), false);
      stem.position.y = 0.055;
      const disk = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 14), mat(0xe8ebf2), false);
      disk.position.y = 0.112;
      const half = pipedFlower(0xf6a9bd, 0xf08aa6, 0.04, "rose");
      half.children.splice(2);
      half.position.y = 0.116;
      const nailFoot = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.015, 12), mat(0xdfe3ec), false);
      nailFoot.position.y = 0.0075;
      nail.add(stem, disk, half, nailFoot);
      nail.position.set(0.17, 0.012, -0.08);
      st.add(nail);
      // 小顏料罐
      [[0xf6a9bd, -0.19], [0xd9c6f2, -0.11], [0xa8dcc6, -0.03]].forEach(([c, x]) => {
        const jar = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12), mat(0xfffaf3), false);
        jar.position.set(x, 0.032, 0.18);
        const lid = mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 12), mat(c), false);
        lid.position.set(x, 0.058, 0.18);
        st.add(jar, lid);
      });
      st.position.set(-0.64, h, 0.1);
      g.add(st);
      g.userData.flowerStation = st;
    },
  };

  // ---------- 總裁最大的桌子（最後面中間） ----------
  {
    const g = new THREE.Group();
    const h = 0.86;
    const big = desk(3.6, 1.4, h, 0xfbd3dd, 0xfff4e8);
    g.add(big);
    const armchair = new THREE.Group();
    const seat = mesh(rbox(1.0, 0.24, 0.9, 0.1), mat(0xfbd3dd));
    seat.position.y = 0.48;
    const back = mesh(rbox(1.1, 1.2, 0.26, 0.14), mat(0xfff0e4));
    back.position.set(0, 1.08, -0.4);
    const cushion = mesh(rbox(0.7, 0.6, 0.12, 0.1), mat(0xf6b6c8));
    cushion.position.set(0, 1.0, -0.24);
    const baseC = mesh(rbox(1.0, 0.36, 0.86, 0.1), mat(0xfff0e4));
    baseC.position.y = 0.2;
    armchair.add(seat, back, cushion, baseC);
    for (const sx of [-1, 1]) {
      const arm = mesh(rbox(0.22, 0.42, 0.86, 0.1), mat(0xfff0e4));
      arm.position.set(sx * 0.6, 0.62, 0);
      armchair.add(arm);
    }
    armchair.position.set(0, 0, -1.25);
    g.add(armchair);
    const vase = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.26, 14), mat(0xf6a9bd));
    vase.position.set(-1.1, h + 0.13, 0.1);
    g.add(vase);
    const fc = [0xf6a9bd, 0xfff0a8, 0xc9b3ec, 0xffffff, 0xa9cdf0];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const f = mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(fc[i % fc.length]));
      f.position.set(-1.1 + Math.cos(a) * 0.12, h + 0.36 + (i % 2) * 0.05, 0.1 + Math.sin(a) * 0.12);
      g.add(f);
    }
    const pad = mesh(rbox(0.9, 0.02, 0.6, 0.01), mat(0xfff8f0), false);
    pad.position.set(0.15, h + 0.01, 0.05);
    g.add(pad);
    const pen = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8), mat(0xe9c46a));
    pen.rotation.z = Math.PI / 2;
    pen.position.set(0.3, h + 0.03, 0.25);
    g.add(pen);
    const plaque = mesh(rbox(0.6, 0.18, 0.1, 0.04), mat(0xe9c46a));
    plaque.position.set(0.95, h + 0.09, 0.4);
    g.add(plaque);
    const crown = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const sp = mesh(new THREE.ConeGeometry(0.04, 0.1, 6), mat(0xf2c75c), false);
      sp.position.set(-0.1 + i * 0.05, 0.08, 0);
      crown.add(sp);
    }
    const band = mesh(rbox(0.28, 0.06, 0.06, 0.02), mat(0xf2c75c), false);
    band.position.y = 0.03;
    crown.add(band);
    crown.position.set(0.95, h + 0.18, 0.4);
    g.add(crown);
    // 白色陶瓷甕形花瓶＋蜜桃色玫瑰（放在桌子右邊，跟左邊原本的粉色花瓶平衡；不擋總裁）
    {
      const roseVase = new THREE.Group();
      const glaze = new THREE.MeshPhongMaterial({ color: 0xfffaf2, emissive: 0x1c1a16, shininess: 90, specular: 0x6a6660 });
      const prof = [[0, 0], [0.055, 0], [0.058, 0.012], [0.04, 0.03], [0.05, 0.045], [0.085, 0.08], [0.1, 0.12], [0.095, 0.16], [0.07, 0.195], [0.04, 0.215], [0.034, 0.235], [0.045, 0.26], [0.05, 0.268]].map(([x, y]) => new THREE.Vector2(x, y));
      const body = mesh(new THREE.LatheGeometry(prof, 28), glaze);
      roseVase.add(body);
      // 淺浮雕葉子（花瓶身上）
      const relief = new THREE.MeshPhongMaterial({ color: 0xf5ecdc, shininess: 70, specular: 0x5a5650 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const piv = new THREE.Group();
        piv.rotation.y = a;
        const lf = mesh(new THREE.SphereGeometry(0.03, 10, 8), relief, false);
        lf.scale.set(0.42, 1, 0.16);
        lf.position.set(0, 0.125, 0.097);
        lf.rotation.z = i % 2 ? 0.45 : -0.45;
        piv.add(lf);
        roseVase.add(piv);
      }
      const PEACH = 0xf7ad7e, APRI = 0xfbc9a0, CREAMP = 0xfff0de;
      // 半開玫瑰：杯狀花瓣往上包（中心杏桃色、外圈奶油色）
      const halfRose = (r) => {
        const f = new THREE.Group();
        const bud = mesh(new THREE.SphereGeometry(r * 0.38, 10, 8), mat(PEACH), false);
        bud.scale.set(1, 1.25, 1);
        bud.position.y = r * 0.55;
        f.add(bud);
        [[4, 0.3, 0.6, 0.12, PEACH], [5, 0.55, 0.45, 0.32, APRI], [7, 0.8, 0.28, 0.6, CREAMP]].forEach(([n, rad, y, tilt, col], ri) => {
          for (let i = 0; i < n; i++) {
            const piv = new THREE.Group();
            piv.rotation.y = (i / n) * Math.PI * 2 + ri * 0.5;
            const pt = mesh(new THREE.SphereGeometry(r * 0.55, 10, 8), mat(col), false);
            pt.scale.set(1.0, 1.05, 0.32);
            pt.position.set(0, r * y, r * rad);
            pt.rotation.x = -tilt;
            piv.add(pt);
            f.add(piv);
          }
        });
        return f;
      };
      const roses = [[0, 0.39, 0, 0.07], [0.085, 0.355, 0.04, 0.064], [-0.085, 0.35, 0.03, 0.066], [0.025, 0.345, -0.085, 0.062], [-0.06, 0.33, -0.065, 0.058], [0.09, 0.325, -0.05, 0.056]];
      roses.forEach(([x, y, z, r], i) => {
        const stem = mesh(new THREE.CylinderGeometry(0.006, 0.006, y - 0.22, 6), mat(0x8fc58a), false);
        stem.position.set(x * 0.4, 0.22 + (y - 0.22) / 2, z * 0.4);
        stem.rotation.set(z * 2, 0, -x * 2);
        roseVase.add(stem);
        const fl = halfRose(r);
        fl.position.set(x, y - r * 0.4, z);
        fl.rotation.set(z * 3.2 + (i % 2 ? 0.12 : -0.08), i * 0.9, -x * 3.2);
        roseVase.add(fl);
      });
      [[0.11, 0.29, 0.06, 0.6], [-0.115, 0.285, -0.01, -0.7], [0.04, 0.275, 0.11, 0.2], [-0.03, 0.295, -0.115, 2.8], [0.115, 0.3, -0.08, 1.9], [-0.08, 0.28, 0.09, -0.3]].forEach(([x, y, z, ry]) => {
        const lf = leaf(0.1);
        lf.position.set(x, y, z);
        lf.rotation.set(0.35, ry, 0.25);
        roseVase.add(lf);
      });
      roseVase.scale.setScalar(1.25);
      roseVase.position.set(1.52, h, 0.08);
      g.add(roseVase);
      g.userData.roseVase = roseVase;
    }
    g.position.set(PRESIDENT.x, 0, PRESIDENT.z);
    g.userData.pick = "president";
    scene.add(g);
    pickables.push(g);
    houses.president = g;
    const sign = roleSign("總裁的辦公桌", "#fde0ea");
    sign.element.classList.add("cabin-sign", "ceo-sign");
    sign.position.set(PRESIDENT.x - 0.9, 2.75, PRESIDENT.z - 0.9);
    scene.add(sign);
  }

  // ---------- 沙發角（訪客坐這裡；2026-12-02 搬到左前方空角並換成軟墊造型） ----------
  const sofaG = new THREE.Group();
  const nookRug = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.025, 24), mat(0xfde0ea), false);
  nookRug.position.y = 0.013;
  nookRug.position.z = 0.4;
  sofaG.add(nookRug);
  const sofaMain = sofa(0xf6b6c8, 2);
  sofaG.add(sofaMain);
  const armChair = armchair(0xc9b3ec);
  armChair.position.set(1.05, 0, 0.98);
  armChair.rotation.y = -0.75;
  sofaG.add(armChair);
  const table = new THREE.Group();
  const tTop = mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.06, 24), mat(0xfff6ea));
  tTop.position.y = 0.36;
  const tLeg = mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.32, 12), mat(0xf6cdd6));
  tLeg.position.y = 0.16;
  const tea = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.08, 12), mat(0xa9cdf0));
  tea.position.set(0.12, 0.44, 0.06);
  const tea2 = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.08, 12), mat(0xf8dc8a));
  tea2.position.set(-0.1, 0.44, -0.05);
  const vase = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.1, 12), mat(0xfde0ea), false);
  vase.position.set(0.02, 0.45, 0.12);
  table.add(tTop, tLeg, tea, tea2, vase);
  const bud = mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0xf6a9bd), false);
  bud.position.set(0.02, 0.54, 0.12);
  table.add(bud);
  table.position.set(0.06, 0, 0.9);
  sofaG.add(table);
  sofaG.position.set(SOFA.x, 0, SOFA.z);
  sofaG.rotation.y = SOFA.rot;
  sofaG.userData.pick = "sofa";
  scene.add(sofaG);
  pickables.push(sofaG);
  houses.sofa = sofaG;
  const sofaAnchor = document.createElement("div");
  sofaAnchor.className = "board-anchor";
  const sofaBoard = document.createElement("div");
  sofaBoard.className = "sofa-board";
  sofaBoard.innerHTML = '<div class="sofa-head">🛋️ 訪客沙發</div><div class="sofa-body">今天還沒有訪客。</div>';
  sofaAnchor.appendChild(sofaBoard);
  const sofaLabel = new CSS2DObject(sofaAnchor);
  sofaLabel.position.set(SOFA.x + 0.2, 1.7, SOFA.z + 1.25);
  scene.add(sofaLabel);
  // 雙人沙發兩個座位＋一張單人椅。座標已把沙發角的旋轉算進去。
  const worldFromLocal = (lx, lz) => {
    const c = Math.cos(SOFA.rot), s = Math.sin(SOFA.rot);
    return { x: SOFA.x + lx * c + lz * s, z: SOFA.z + -lx * s + lz * c };
  };
  const guestSeats = [
    { local: [-0.39, 0.08], rot: SOFA.rot },
    { local: [0.39, 0.08], rot: SOFA.rot },
    { local: [1.05, 0.98], rot: SOFA.rot - 0.75 },
  ].map((s) => {
    const p = worldFromLocal(s.local[0], s.local[1]);
    const approach = worldFromLocal(s.local[0] + (s.local[1] > 0.5 ? 0 : 0.15), s.local[1] + (s.local[1] > 0.5 ? 0.15 : 0.7));
    return { x: p.x, z: p.z, y: 0.28, rot: s.rot, approach: new THREE.Vector3(approach.x, 0, approach.z) };
  });
  const doorIn = new THREE.Vector3(ROOM.x0 + 0.35, 0, DOOR.z);
  // 從左後門走進，沿總裁桌前方（不走上圓形地毯、不穿過夥伴桌子）走到右後沙發角
  const guestPath = [
    new THREE.Vector3(-8.6, 0, -5.35),
    new THREE.Vector3(-2.2, 0, -5.35),
    new THREE.Vector3(2.2, 0, -5.35),
    new THREE.Vector3(7.15, 0, -5.35),
  ];

  // ---------- 其他擺設 ----------
  {
    // 後牆粉色衣櫃
    const ward = new THREE.Group();
    for (const sx of [-1, 1]) {
      const body = mesh(rbox(0.95, 2.3, 0.6, 0.1), mat(0xfff0e4));
      body.position.set(sx * 0.5, 1.15, 0);
      const panel = mesh(rbox(0.75, 1.9, 0.05, 0.08), mat(0xf6b6c8), false);
      panel.position.set(sx * 0.5, 1.2, 0.31);
      const k = mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(0xe8c070), false);
      k.position.set(sx * 0.12, 1.2, 0.36);
      ward.add(body, panel, k);
    }
    ward.position.set(7.9, 0, ROOM.z0 + 0.35);
    scene.add(ward);
    const ward2 = ward.clone();
    ward2.position.set(-6.6, 0, ROOM.z0 + 0.35);
    scene.add(ward2);
    // 抽屜櫃＋星星燈
    const dresser = new THREE.Group();
    const dbody = mesh(rbox(1.2, 1.1, 0.6, 0.08), mat(0xfff0e4));
    dbody.position.y = 0.55;
    dresser.add(dbody);
    for (let r = 0; r < 3; r++) {
      for (const sx of [-1, 1]) {
        const dr = mesh(rbox(0.5, 0.28, 0.05, 0.04), mat(0xf6b6c8), false);
        dr.position.set(sx * 0.28, 0.22 + r * 0.33, 0.31);
        dresser.add(dr);
      }
    }
    const star = new THREE.Group();
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.08 : 0.2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const starM = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), mat(0xfff0a8, { emissive: 0xfff0a8, emissiveIntensity: 0.4 }));
    starM.position.y = 0.32;
    const stem = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), mat(0xe8c070));
    stem.position.y = 0.1;
    star.add(starM, stem);
    star.position.set(0.3, 1.1, 0);
    dresser.add(star);
    const radio = mesh(rbox(0.36, 0.24, 0.18, 0.06), mat(0xf6b6c8));
    radio.position.set(-0.3, 1.22, 0);
    dresser.add(radio);
    dresser.position.set(ROOM.x1 - 0.5, 0, -8.15);
    dresser.rotation.y = -Math.PI / 2;
    scene.add(dresser);
    // 植物
    plant(ROOM.x0 + 0.6, ROOM.z0 + 0.6, 1.3, 0xc9b3ec);
    plant(-3.0, ROOM.z0 + 0.6, 1.0);
    plant(2.4, ROOM.z0 + 0.6, 1.0, 0xa9cdf0);
    plant(5.9, ROOM.z0 + 0.6, 1.15);
    plant(ROOM.x0 + 0.55, -3.9, 1.0, 0xa8dcc6);
    plant(ROOM.x0 + 0.55, 0.6, 1.0, 0xf8dc8a);
    plant(ROOM.x1 - 0.6, -1.55, 1.1, 0xc9b3ec);
    plant(-2.5, 4.3, 1.1, 0xf8dc8a);
    plant(2.5, 4.3, 1.1);
    plant(ROOM.x1 - 0.6, 4.3, 1.0, 0xa9cdf0);
    // 執行長搬走後，右前方空出來放一組植物
    plant(5.15, 2.75, 1.25, 0xf6b6c8); // 右前方，豆花與聽語座位之間的空位
    plant(5.6, 3.1, 0.95, 0xc9b3ec);
  }


  // ---------- 短影音流水線、今日牆螢幕、一天一支小日曆（2026-12-02，只新增、不改原擺設） ----------
  const CJK_FONT = '"Noto Sans CJK TC", "Noto Sans CJK SC", sans-serif';
  const PIPELINE_STEPS = [
    { id: "cut", label: "剪片" },
    { id: "motion", label: "動態" },
    { id: "copy", label: "文案" },
    { id: "review", label: "總裁審核" },
  ];

  function paintCanvas(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return { canvas: c, ctx, tex };
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function defaultShortsState() {
    return {
      date: "",
      current_step: "cut",
      video: { title: "今天這支短影音", previewed: false, posted: false },
      pending_review: [{ kind: "copy", title: "中英雙語文案草稿" }],
    };
  }

  function twDateParts(iso) {
    const raw = String(iso || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [y, m, d] = raw.split("-").map(Number);
      return { y, m, d, label: m + "月" + d + "日" };
    }
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-");
    const y = +parts[0], m = +parts[1], d = +parts[2];
    return { y, m, d, label: m + "月" + d + "日" };
  }

  function cssBoard(className) {
    const anchor = document.createElement("div");
    anchor.className = "board-anchor";
    const el = document.createElement("div");
    el.className = "shorts-board " + className;
    anchor.appendChild(el);
    const obj = new CSS2DObject(anchor);
    return { el, obj, anchor };
  }

  const shorts = {
    state: defaultShortsState(),
    pipeline: cssBoard("pipeline-board"),
    screenCard: cssBoard("wall-screen-card"),
    calendarCard: cssBoard("day-cal-card"),
    trayCard: cssBoard("review-tray-tag"),
    trayItems: new THREE.Group(),
  };

  function drawPipelineTex(ctx, w, h, state) {
    const step = (state && state.current_step) || "cut";
    ctx.fillStyle = "#fffaf6";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#f3c9c0";
    ctx.lineWidth = 16;
    roundedRect(ctx, 12, 12, w - 24, h - 24, 36);
    ctx.stroke();
    ctx.fillStyle = "#6a3a44";
    ctx.font = "800 70px " + CJK_FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("短影音流水線", w / 2, 86);
    const n = PIPELINE_STEPS.length;
    const boxW = 220;
    const gap = 72;
    const total = n * boxW + (n - 1) * gap;
    let x = (w - total) / 2;
    const y = 160;
    const boxH = 150;
    PIPELINE_STEPS.forEach((s, i) => {
      const on = s.id === step;
      roundedRect(ctx, x, y, boxW, boxH, 28);
      ctx.fillStyle = on ? "#f6b6cb" : "#fff3ea";
      ctx.fill();
      ctx.lineWidth = on ? 10 : 5;
      ctx.strokeStyle = on ? "#e88aa8" : "#efd2c4";
      ctx.stroke();
      ctx.fillStyle = on ? "#6a2e44" : "#7a5a55";
      ctx.font = (on ? "800 " : "700 ") + "52px " + CJK_FONT;
      ctx.fillText(s.label, x + boxW / 2, y + (on ? 58 : 75));
      if (on) {
        ctx.font = "700 32px " + CJK_FONT;
        ctx.fillStyle = "#8a3a52";
        ctx.fillText("進行中", x + boxW / 2, y + 112);
      }
      if (i < n - 1) {
        ctx.fillStyle = "#e8b0a4";
        ctx.font = "800 56px " + CJK_FONT;
        ctx.fillText("→", x + boxW + gap / 2, y + boxH / 2);
      }
      x += boxW + gap;
    });
  }

  function drawScreenTex(ctx, w, h, state) {
    const video = (state && state.video) || { title: "今天這支短影音", previewed: false, posted: false };
    ctx.fillStyle = "#3a3238";
    ctx.fillRect(0, 0, w, h);
    [
      [36, 36, 312, 170, "#f6a9bd"],
      [36, 220, 148, 110, "#a9cdf0"],
      [200, 220, 148, 110, "#f8dc8a"],
      [36, 346, 312, 80, "#a8dcc6"],
    ].forEach(([x, y, bw, bh, c]) => {
      ctx.fillStyle = c;
      roundedRect(ctx, x, y, bw, bh, 22);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.3);
    ctx.lineTo(w * 0.42, h * 0.48);
    ctx.lineTo(w * 0.62, h * 0.39);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,250,246,0.92)";
    ctx.fill();
    ctx.fillStyle = "rgba(255,250,246,0.96)";
    roundedRect(ctx, 24, 450, w - 48, 100, 20);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#5a3a3a";
    ctx.font = "700 28px " + CJK_FONT;
    ctx.fillText(String(video.title || "今天這支短影音").slice(0, 14), w / 2, 478);
    ctx.font = "800 30px " + CJK_FONT;
    if (!video.previewed) {
      ctx.fillStyle = "#6a4a14";
      ctx.fillText("等總裁看過", w / 2, 518);
    } else if (!video.posted) {
      ctx.fillStyle = "#3f7a3d";
      ctx.fillText("總裁已看過", w / 2, 518);
    } else {
      ctx.fillStyle = "#3f7a3d";
      ctx.fillText("今日已發出", w / 2, 518);
    }
  }

  function drawCalTex(ctx, w, h, state) {
    const d = twDateParts(state && state.date);
    const video = (state && state.video) || { previewed: false, posted: false };
    ctx.fillStyle = "#fffaf6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#b7b6e6";
    ctx.fillRect(0, 0, w, 70);
    ctx.fillStyle = "#3f3a6a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 36px " + CJK_FONT;
    ctx.fillText("一天一支", w / 2, 36);
    ctx.font = "800 48px " + CJK_FONT;
    ctx.fillText(d.label, w / 2, 112);
    [
      [140, "總裁看過", video.previewed ? "已看過" : "還沒看", video.previewed],
      [200, "已經發出", video.posted ? "已發出" : "還沒發", video.posted],
    ].forEach(([y, label, flag, yes]) => {
      roundedRect(ctx, 24, y, w - 48, 48, 12);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = "#dddcf6";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = "700 24px " + CJK_FONT;
      ctx.textAlign = "left";
      ctx.fillStyle = "#5a3a3a";
      ctx.fillText(label, 40, y + 24);
      ctx.textAlign = "right";
      ctx.fillStyle = yes ? "#3f7a3d" : "#8a6312";
      ctx.font = "800 24px " + CJK_FONT;
      ctx.fillText(flag, w - 40, y + 24);
    });
  }

  // 流水線看板放後牆左側（避開衣櫃與窗戶）；今日螢幕與一天一支日曆放右邊牆，靠近閃閃、文文
  {
    const wallZ = ROOM.z0 + 0.08;
    const pipePaint = paintCanvas(1280, 480, (ctx, w, h) => drawPipelineTex(ctx, w, h, shorts.state));
    const pipeFrame = mesh(rbox(2.7, 1.08, 0.08, 0.05), mat(0xfff0e4), false);
    const pipeFace = mesh(
      new THREE.PlaneGeometry(2.52, 0.96),
      new THREE.MeshBasicMaterial({ map: pipePaint.tex })
    );
    pipeFace.position.z = 0.045;
    const pipeG = new THREE.Group();
    pipeG.add(pipeFrame, pipeFace);
    pipeG.position.set(-4.05, 2.24, wallZ);
    walls.back.add(pipeG);

    const screenPaint = paintCanvas(384, 576, (ctx, w, h) => drawScreenTex(ctx, w, h, shorts.state));
    const mon = new THREE.Group();
    const bezel = mesh(rbox(0.72, 1.1, 0.08, 0.04), mat(0xf4b496), false);
    const glass = mesh(
      new THREE.PlaneGeometry(0.6, 0.96),
      new THREE.MeshBasicMaterial({ map: screenPaint.tex })
    );
    glass.position.z = 0.045;
    mon.add(bezel, glass);
    mon.position.set(1.05, 2.3, wallZ);
    walls.back.add(mon);

    const calPaint = paintCanvas(512, 512, (ctx, w, h) => drawCalTex(ctx, w, h, shorts.state));
    const calG = new THREE.Group();
    const calBody = mesh(rbox(0.76, 0.92, 0.08, 0.04), mat(0xdddcf6), false);
    const calTop = mesh(rbox(0.76, 0.2, 0.09, 0.03), mat(0xb7b6e6), false);
    calTop.position.y = 0.38;
    const calFace = mesh(
      new THREE.PlaneGeometry(0.66, 0.78),
      new THREE.MeshBasicMaterial({ map: calPaint.tex })
    );
    calFace.position.z = 0.05;
    calG.add(calBody, calTop, calFace);
    calG.position.set(1.95, 2.22, wallZ);
    walls.back.add(calG);

    shorts.pipeline.obj.position.set(-4.05, 2.88, wallZ + 0.15);
    shorts.screenCard.obj.position.set(1.05, 2.95, wallZ + 0.15);
    shorts.calendarCard.obj.position.set(1.95, 2.8, wallZ + 0.15);
    scene.add(shorts.pipeline.obj, shorts.screenCard.obj, shorts.calendarCard.obj);
    shorts.pipeTex = pipePaint;
    shorts.screenTex = screenPaint;
    shorts.calTex = calPaint;
  }

  function renderTrayCards(items) {
    const g = shorts.trayItems;
    while (g.children.length) g.remove(g.children[0]);
    const list = Array.isArray(items) ? items.slice(0, 3) : [];
    list.forEach((it, i) => {
      const card = mesh(rbox(0.28, 0.012, 0.2, 0.008), mat(i % 2 ? 0xfff6ea : 0xfde0ea), false);
      card.position.set(0, 0.045 + i * 0.02, 0.01 - i * 0.02);
      card.rotation.y = (i - 1) * 0.12;
      g.add(card);
    });
  }

  function setShortsState(raw) {
    const next = defaultShortsState();
    if (raw && typeof raw === "object") {
      if (raw.date) next.date = String(raw.date);
      if (raw.current_step) next.current_step = String(raw.current_step);
      if (raw.video && typeof raw.video === "object") {
        if (raw.video.title) next.video.title = String(raw.video.title).trim() || next.video.title;
        next.video.previewed = !!raw.video.previewed;
        next.video.posted = !!raw.video.posted;
      }
      if (Array.isArray(raw.pending_review)) {
        next.pending_review = raw.pending_review
          .map((it) => ({
            kind: String(it.kind || "").trim(),
            title: String(it.title || it.text || "").trim(),
          }))
          .filter((it) => it.title);
      }
    }
    const known = PIPELINE_STEPS.some((s) => s.id === next.current_step);
    if (!known) next.current_step = "cut";
    shorts.state = next;

    const pipe = shorts.pipeline.el;
    pipe.replaceChildren();
    const pTitle = document.createElement("div");
    pTitle.className = "shorts-title";
    pTitle.textContent = "短影音流水線";
    const ol = document.createElement("ol");
    ol.className = "pipe-steps";
    PIPELINE_STEPS.forEach((s) => {
      const li = document.createElement("li");
      if (s.id === next.current_step) li.className = "is-current";
      const name = document.createElement("span");
      name.className = "pipe-name";
      name.textContent = s.label;
      li.append(name);
      if (s.id === next.current_step) {
        const now = document.createElement("span");
        now.className = "pipe-now";
        now.textContent = "進行中";
        li.append(now);
      }
      ol.append(li);
    });
    pipe.append(pTitle, ol);

    const sc = shorts.screenCard.el;
    sc.replaceChildren();
    const sTitle = document.createElement("div");
    sTitle.className = "shorts-title";
    sTitle.textContent = "今日短影音";
    const vName = document.createElement("p");
    vName.className = "screen-video-name";
    vName.textContent = next.video.title;
    const stamp = document.createElement("p");
    stamp.className = "screen-stamp";
    if (!next.video.previewed) {
      stamp.textContent = "等總裁看過";
    } else if (!next.video.posted) {
      stamp.classList.add("is-ok");
      stamp.textContent = "總裁已看過";
    } else {
      stamp.classList.add("is-ok");
      stamp.textContent = "今日已發出";
    }
    sc.append(sTitle, vName, stamp);

    const cal = shorts.calendarCard.el;
    cal.replaceChildren();
    const cTitle = document.createElement("div");
    cTitle.className = "shorts-title";
    cTitle.textContent = "一天一支";
    const date = document.createElement("p");
    date.className = "cal-date";
    date.textContent = twDateParts(next.date).label;
    const marks = document.createElement("ul");
    marks.className = "cal-marks";
    [
      ["總裁看過", next.video.previewed, "已看過", "還沒看"],
      ["已經發出", next.video.posted, "已發出", "還沒發"],
    ].forEach(([label, yes, yWord, nWord]) => {
      const li = document.createElement("li");
      const k = document.createElement("span");
      k.textContent = label;
      const v = document.createElement("span");
      v.className = "cal-flag " + (yes ? "is-yes" : "is-no");
      v.textContent = yes ? yWord : nWord;
      li.append(k, v);
      marks.append(li);
    });
    cal.append(cTitle, date, marks);

    const tray = shorts.trayCard.el;
    tray.replaceChildren();
    const tTitle = document.createElement("div");
    tTitle.className = "shorts-title";
    tTitle.textContent = "待總裁審核";
    tray.append(tTitle);
    if (next.pending_review.length) {
      const ul = document.createElement("ul");
      ul.className = "tray-items";
      next.pending_review.forEach((it) => {
        const li = document.createElement("li");
        li.textContent = it.title;
        ul.append(li);
      });
      tray.append(ul);
    } else {
      const empty = document.createElement("p");
      empty.className = "tray-empty";
      empty.textContent = "目前沒有待審核";
      tray.append(empty);
    }
    renderTrayCards(next.pending_review);
    if (shorts.pipeTex) {
      drawPipelineTex(shorts.pipeTex.ctx, shorts.pipeTex.canvas.width, shorts.pipeTex.canvas.height, next);
      shorts.pipeTex.tex.needsUpdate = true;
    }
    if (shorts.screenTex) {
      drawScreenTex(shorts.screenTex.ctx, shorts.screenTex.canvas.width, shorts.screenTex.canvas.height, next);
      shorts.screenTex.tex.needsUpdate = true;
    }
    if (shorts.calTex) {
      drawCalTex(shorts.calTex.ctx, shorts.calTex.canvas.width, shorts.calTex.canvas.height, next);
      shorts.calTex.tex.needsUpdate = true;
    }
  }

  setShortsState(defaultShortsState());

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
      bang.position.set(-spread + t * spread * 2, y + 0.065 - Math.abs(t - 0.5) * 0.05, z - 0.03);
      head.add(bang);
    }
  }

  function makeEyes(head) {
    const groups = [];
    for (const x of [-0.11, 0.11]) {
      const eg = new THREE.Group();
      eg.position.set(x, -0.025, 0.272);
      const white = mesh(new THREE.SphereGeometry(0.072, 12, 10), mat(0xfffdfb), false);
      white.scale.set(1.2, 1.38, 0.6);
      const iris = mesh(new THREE.SphereGeometry(0.058, 12, 10), mat(0x4a342e), false);
      iris.scale.set(1, 1.05, 0.7);
      iris.position.set(0, -0.006, 0.028);
      const pupil = mesh(new THREE.SphereGeometry(0.032, 8, 7), mat(0x241816), false);
      pupil.position.set(0, -0.008, 0.046);
      const shine = mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xffffff), false);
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
      brow.visible = false;
      head.add(brow);
    }
    const smile = mesh(
      new THREE.TorusGeometry(0.048, 0.011, 6, 10, Math.PI),
      mat(0xc06a62),
      false
    );
    smile.rotation.z = Math.PI;
    smile.scale.setScalar(0.7);
    smile.position.set(0, -0.125, 0.3);
    head.add(smile);
    for (const x of [-0.155, 0.155]) {
      const blush = mesh(new THREE.SphereGeometry(0.048, 8, 6), mat(0xf3a8aa), false);
      blush.scale.set(1.25, 0.7, 0.4);
      blush.position.set(x * 1.12, -0.085, 0.245);
      head.add(blush);
    }
    return groups;
  }

  function chibi(opts) {
    const root = new THREE.Group();
    const skin = mat(opts.skin || 0xffdccb);
    const head = new THREE.Group();
    head.position.y = 1.1;
    head.scale.setScalar(opts.headScale || 1.22);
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
    const smile = head.children.find((c) => c.geometry?.type === "TorusGeometry" && c.position.y < -0.1) || null;
    // 說話用的嘴巴（平常藏起來，說話時一開一合）
    const mouth = mesh(new THREE.SphereGeometry(0.032, 12, 10), mat(0x8e3a48), false);
    mouth.scale.set(1.0, 0.2, 0.35);
    mouth.position.set(0, -0.135, 0.305);
    mouth.visible = false;
    head.add(mouth);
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
    const legMat = mat(opts.legs || opts.skin || 0xffdccb);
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
    bubble.position.set(0, 2.15, 0);
    bubble.visible = false;
    root.add(bubble);

    return {
      group: root,
      parts: { head, leftLeg: hipL, rightLeg: hipR, leftArm: armL, rightArm: armR, eyes, mouth, smile, handL, handR },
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

  const builtOpts = {
    grok: ({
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
    tingyu: ({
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
    fabao: ({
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
    douhua: ({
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
    tiesuan: ({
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
        for (const x of [-0.112, 0.112]) {
          const ring = mesh(new THREE.TorusGeometry(0.088, 0.01, 8, 18), frame, false);
          ring.position.set(x, -0.025, 0.325);
          head.add(ring);
        }
        const bridge = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), frame, false);
        bridge.rotation.z = Math.PI / 2;
        bridge.scale.y = 0.85;
        bridge.position.set(0, -0.01, 0.335);
        head.add(bridge);
        for (const x of [-1, 1]) {
          const arm = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 6), frame, false);
          arm.rotation.y = x * 0.7;
          arm.position.set(x * 0.2, -0.02, 0.27);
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


  // ---------- 夥伴的桌子、櫃子、人物 ----------
  const actors = {};
  const DESK_H = 0.7;
  // ---------- 2D 角色立牌 ----------
  // 從座位走到總裁桌前的路線（世界座標 x, z；第一點是座位）
  const WALK = {
    // 男生走左側走廊，站到總裁桌左前方
    jianjian: [[-6.95, 0.83], [-5.4, 0.15], [-2.35, 0.1], [-2.3, -4.4], [-1.55, -4.95]],
    shanshan: [[-3.85, 0.83], [-2.4, 0.15], [-2.3, -4.4], [-1.55, -4.95]],
    tiesuan: [[-6.95, -3.47], [-5.4, -3.7], [-2.4, -3.95], [-1.55, -4.95]],
    wenwen: [[-3.85, -3.47], [-2.4, -3.95], [-1.55, -4.95]],
    // 女生走右側走廊，站到總裁桌右前方
    douhua: [[3.85, 0.83], [2.4, 0.15], [2.3, -4.4], [1.6, -4.95]],
    tingyu: [[6.95, 0.83], [5.4, 0.15], [2.35, 0.1], [2.3, -4.4], [1.6, -4.95]],
    grok: [[3.85, -3.47], [2.4, -3.95], [1.6, -4.95]],
    fabao: [[6.95, -3.47], [5.4, -3.7], [2.4, -3.95], [1.6, -4.95]],
  };

  // 剪剪→閃閃、閃閃→文文的交接路線（三人都在左側，走同側走廊，不穿過桌子）
  const HANDOFF = {
    jianjian: {
      shanshan: [[-6.95, 0.83], [-5.4, 0.2], [-5.4, 2.25], [-3.85, 2.25]],
    },
    shanshan: {
      wenwen: [[-3.85, 0.83], [-2.5, 0.15], [-2.5, -3.2], [-2.55, -3.47]],
    },
  };

  // a＝原圖（只去背）、b＝只改嘴巴的那一張；說話時 a/b 交替。
  // 聽語秘書、豆花的原圖本來就是張嘴笑，所以 b 是閉嘴版，平常顯示原圖。
  const CHAR_ART = {
    president: { w: 428, h: 613 },
    grok: { file: "ceo", w: 567, h: 643, fh: 1052 },
    tingyu: { w: 601, h: 647, fh: 1028 },
    fabao: { w: 447, h: 600, fh: 1019 },
    douhua: { w: 472, h: 601, fh: 1053 },
    tiesuan: { w: 477, h: 585, fh: 1024 },
    jianjian: { w: 451, h: 633, fh: 1038 },
    shanshan: { w: 456, h: 639, fh: 1045 },
    wenwen: { w: 394, h: 624, fh: 1028 },
  };
  const PX = 0.002; // 每個像素在場景裡的大小（六個人同一比例）
  const texLoader = new THREE.TextureLoader();
  const standees = [];
  function charTex(name) {
    const tex = texLoader.load(new URL(`../assets/chars/${name}.png?v=20261202p`, import.meta.url).href);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  // 地上的柔和影子（走路／站著時才出現）
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, "rgba(120,80,90,0.42)");
    gr.addColorStop(1, "rgba(120,80,90,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  function standee(id, x, z, bottomY, bubbleSide) {
    const art = CHAR_ART[id];
    const file = art.file || id;
    const texA = charTex(`${file}_a`);
    const texB = charTex(`${file}_b`);
    const w = art.w * PX;
    const h = art.h * PX;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    const material = new THREE.MeshBasicMaterial({ map: texA, transparent: true, alphaTest: 0.08, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const plane = new THREE.Mesh(geo, material);
    plane.renderOrder = 2;
    const group = new THREE.Group();
    group.position.set(x, bottomY, z);
    // tilt：走路時左右輕晃（整張圖一起晃，不變形）
    const tilt = new THREE.Group();
    tilt.add(plane);
    group.add(tilt);
    const s = { id, group, tilt, plane, material, texA, texB, baseY: bottomY, height: h, talkUntil: 0, listening: false, phase: Math.random() * Math.PI * 2, talking: false, standing: false, rise: 0, walking: false, stepT: 0 };
    if (art.fh) {
      // 走出座位用的全身圖（同一張原圖，不裁腰）
      s.fullH = art.fh * PX;
      s.texFA = charTex(`${file}_full_a`);
      s.texFB = charTex(`${file}_full_b`);
      const fgeo = new THREE.PlaneGeometry(w, s.fullH);
      fgeo.translate(0, s.fullH / 2, 0);
      s.fullMaterial = new THREE.MeshBasicMaterial({ map: s.texFA, transparent: true, alphaTest: 0.08, toneMapped: false, fog: false, side: THREE.DoubleSide });
      s.fullPlane = new THREE.Mesh(fgeo, s.fullMaterial);
      s.fullPlane.renderOrder = 2;
      s.fullPlane.visible = false;
      tilt.add(s.fullPlane);
      s.shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, w * 0.45), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
      s.shadow.rotation.x = -Math.PI / 2;
      s.shadow.visible = false;
      scene.add(s.shadow);
    }
    const bubbleEl = document.createElement("div");
    bubbleEl.className = "bubble standee-bubble";
    const bubble = new CSS2DObject(bubbleEl);
    s.bubbleX = bubbleSide * (w * 0.5 + 0.35);
    bubble.position.set(s.bubbleX, h * 0.78, 0);
    bubble.visible = false;
    group.add(bubble);
    s.bubble = bubble;
    s.bubbleEl = bubbleEl;
    scene.add(group);
    standees.push(s);
    return s;
  }
  // 每一幀：永遠面向鏡頭（只轉 y 軸）、輕輕上下浮動、說話時換嘴巴圖。
  // 站起來走路時換成全身圖（原圖不裁），走路＝小跳步＋左右輕晃＋地上影子。
  function updateStandees(t) {
    const c = camera.position;
    for (const s of standees) {
      const g = s.group;
      g.rotation.y = Math.atan2(c.x - g.position.x, c.z - g.position.z);
      const talking = s.listening || t < s.talkUntil;
      s.talking = talking;
      const open = s.force ? s.force === "b" : talking && Math.floor(t * 7 + s.phase) % 2 === 0;
      const full = !!(s.standing && s.fullPlane);
      s.plane.visible = !full;
      if (s.fullPlane) s.fullPlane.visible = full;
      if (full) {
        // 起身：頭的位置先跟坐著時一樣，再慢慢升到地板上
        const seatAlign = s.baseY + s.height - s.fullH;
        const r = s.rise * s.rise * (3 - 2 * s.rise);
        const hop = s.walking ? Math.abs(Math.sin(s.stepT * Math.PI)) * 0.07 : Math.sin(t * 1.6 + s.phase) * 0.01;
        g.position.y = seatAlign + (0 - seatAlign) * r + hop * r;
        s.tilt.rotation.z = s.walking ? Math.sin(s.stepT * Math.PI) * 0.055 : s.tilt.rotation.z * 0.85;
        s.shadow.visible = r > 0.05;
        s.shadow.position.set(g.position.x, 0.012, g.position.z + 0.02);
        s.shadow.material.opacity = r * (s.walking ? 0.85 - Math.abs(Math.sin(s.stepT * Math.PI)) * 0.25 : 1);
        const tex = open ? s.texFB : s.texFA;
        if (s.fullMaterial.map !== tex) {
          s.fullMaterial.map = tex;
          s.fullMaterial.needsUpdate = true;
        }
        s.bubble.position.set(s.bubbleX, s.fullH * 0.9, 0);
      } else {
        g.position.y = s.baseY + Math.sin(t * 1.6 + s.phase) * 0.012;
        s.tilt.rotation.z = 0;
        if (s.shadow) s.shadow.visible = false;
        s.bubble.position.set(s.bubbleX, s.height * 0.78, 0);
        const tex = open ? s.texB : s.texA;
        if (s.material.map !== tex) {
          s.material.map = tex;
          s.material.needsUpdate = true;
        }
      }
    }
  }

  for (const meta of CHARACTERS) {
    const L = LAYOUT[meta.id];
    const g = new THREE.Group();
    g.add(desk(1.9, 0.86, DESK_H, L.color, L.trim));
    deskItems[meta.id](g, DESK_H);
    g.position.set(L.x, 0, L.z);
    g.userData.pick = meta.id;
    scene.add(g);
    pickables.push(g);
    houses[meta.id] = g;

    const ch = chair(L.color);
    ch.position.set(L.x, 0, L.z - 0.78);
    scene.add(ch);

    const sh = shelf(L.color, 0xfff4e8, meta.id === "douhua" || meta.id === "tiesuan" || meta.id === "wenwen" ? "drawers" : "books");
    const shX = L.x + L.side * 1.65;
    const shZ = L.z + (L.shelfDZ ?? -0.95);
    sh.position.set(shX, 0, shZ);
    scene.add(sh);
    const shelfPlant = plant(0, 0, 0.55, L.color);
    scene.remove(shelfPlant);
    shelfPlant.position.set(0.25, 1.55, 0);
    sh.add(shelfPlant);

    // 看板：名字＋職稱＋完整任務（app.js 會填入）
    const tb = taskboard(hex(L.trim));
    const head = document.createElement("div");
    head.className = "board-head";
    const av = document.createElement("img");
    av.className = "board-avatar";
    av.alt = meta.name;
    av.width = 28;
    av.height = 28;
    av.src = new URL(`../assets/chars/${meta.art || (meta.id === "grok" ? "ceo" : meta.id)}_a.png?v=20261202w`, import.meta.url).href;
    const nm = document.createElement("strong");
    nm.textContent = meta.name;
    const sg = document.createElement("span");
    sg.className = "board-sign";
    sg.style.setProperty("--accent", hex(L.color));
    sg.textContent = meta.sign;
    head.append(av, nm, sg);
    const list = document.createElement("div");
    list.className = "board-list";
    tb.el.replaceChildren(head, list);
    const bo = L.board || [0, 2.15];
    tb.obj.position.set(L.x + bo[0], bo[1], L.z - 0.7);
    scene.add(tb.obj);
    g.userData.taskbar = list;
    g.userData.board = tb.el;

    // 2D 立牌（總裁核准的 new6 角色圖，1:1 原圖，只去背、腰部以下被桌子擋住）
    const actor = standee(meta.id, L.x, L.z - 0.62, DESK_H - 0.2, L.x < 0 ? 1 : -1);
    actor.id = meta.id;
    actor.name = meta.name;
    actor.sign = meta.sign;
    actor.home = new THREE.Vector3(L.x, 0, L.z - 0.62);
    actor.mode = "idle";
    actor.visitLeft = 0;
    // 被總裁叫過去時走的路（繞開桌子），最後站在總裁桌前的左前方或右前方（不會擋到總裁）
    actor.walkPath = (WALK[meta.id] || []).map(([x, z]) => new THREE.Vector3(x, 0, z));

    actor.handoffPaths = {};
    const hops = HANDOFF[meta.id] || {};
    for (const [to, pts] of Object.entries(hops)) {
      actor.handoffPaths[to] = pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
    }
    actor.group.userData.pick = meta.id;
    pickables.push(actor.group);
    actors[meta.id] = actor;
  }

  if (houses.wenwen?.userData.reviewTray) {
    const v = new THREE.Vector3();
    houses.wenwen.userData.reviewTray.getWorldPosition(v);
    shorts.trayCard.obj.position.set(v.x, v.y + 0.36, v.z + 0.06);
    scene.add(shorts.trayCard.obj);
  }

  // 左右側人數標示（地板立牌＋浮動字，總裁一眼能數）
  {
    const maleN = TEAM_MALE.length;
    const femaleN = TEAM_FEMALE.length;
    const makeZone = (text, accent, x, z) => {
      const g = new THREE.Group();
      const plate = mesh(rbox(1.35, 0.04, 0.48, 0.04), mat(accent), false);
      plate.position.y = 0.02;
      const paint = paintCanvas(512, 160, (ctx, w, h) => {
        ctx.fillStyle = "#fffaf6";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#5a3a3a";
        ctx.font = "800 72px " + CJK_FONT;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, w / 2, h / 2);
      });
      const face = mesh(
        new THREE.PlaneGeometry(1.22, 0.36),
        new THREE.MeshBasicMaterial({ map: paint.tex, transparent: true })
      );
      face.position.set(0, 0.22, 0.02);
      const post = mesh(rbox(1.28, 0.4, 0.08, 0.04), mat(accent), false);
      post.position.y = 0.22;
      g.add(plate, post, face);
      g.position.set(x, 0, z);
      scene.add(g);
      const sign = document.createElement("div");
      sign.className = "gender-zone-label";
      sign.textContent = text;
      const obj = new CSS2DObject(sign);
      obj.position.set(x, 0.7, z);
      scene.add(obj);
    };
    makeZone("男生 ×" + maleN, 0xa9cdf0, -5.4, 3.15);
    makeZone("女生 ×" + femaleN, 0xf6b6cb, 5.4, 3.15);
  }

  // ---------- 總裁本人（2026-11-27 核准概念圖：金色長捲髮、薰衣草紫洋裝、珍珠項鍊、拿筆簽文件） ----------
  const president = (() => {
    const p = standee("president", PRESIDENT.x, PRESIDENT.z - 0.92, 0.86 - 0.24, 1);
    p.group.userData.pick = "president";
    pickables.push(p.group);
    // 桌上的文件、筆筒、小蛋糕（放在總裁手邊）
    const h = 0.86;
    const desk = houses.president;
    [[-0.5, -0.35, 0.12], [0.02, -0.4, 0], [0.55, -0.35, -0.1]].forEach(([x, z, r]) => {
      const sheet = mesh(rbox(0.34, 0.012, 0.44, 0.005), mat(0xfffaf3), false);
      sheet.position.set(x, h + 0.008, z);
      sheet.rotation.y = r;
      desk.add(sheet);
      for (let i = 0; i < 4; i++) {
        const line = mesh(rbox(0.22, 0.003, 0.012, 0.002), mat(0xc9bcd0), false);
        line.position.set(x, h + 0.016, z - 0.13 + i * 0.07);
        line.rotation.y = r;
        desk.add(line);
      }
    });
    const cup = mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 14), mat(0xf6a9bd));
    cup.position.set(-1.35, h + 0.1, -0.35);
    desk.add(cup);
    [0xc9b3ec, 0xf2cf86, 0xa9cdf0].forEach((c, i) => {
      const pc = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 6), mat(c), false);
      pc.position.set(-1.38 + i * 0.03, h + 0.24, -0.35 + (i - 1) * 0.02);
      pc.rotation.z = (i - 1) * 0.15;
      desk.add(pc);
    });
    const cake = new THREE.Group();
    const cp = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16), mat(0xf2cf86));
    const c1 = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), mat(0xc9b3ec));
    c1.position.y = 0.055;
    const c2 = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), mat(0xfff8f0));
    c2.position.y = 0.125;
    const hrt = mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xf0606e), false);
    hrt.position.y = 0.18;
    cake.add(cp, c1, c2, hrt);
    cake.position.set(1.3, h, -0.3);
    desk.add(cake);
    return p;
  })();

  // ---------- 訪客小人（顏色由 tasks.json 決定） ----------
  function ribbonBow(color, inner = 0xfff6ea) {
    const g = new THREE.Group();
    const loopL = mesh(new THREE.SphereGeometry(0.055, 10, 8), mat(color), false);
    loopL.scale.set(1.15, 0.7, 0.45);
    loopL.position.set(-0.055, 0, 0);
    const loopR = loopL.clone();
    loopR.position.x = 0.055;
    const knot = mesh(new THREE.SphereGeometry(0.032, 8, 6), mat(inner), false);
    const tailL = mesh(rbox(0.035, 0.1, 0.02, 0.01), mat(color), false);
    tailL.position.set(-0.04, -0.07, 0);
    tailL.rotation.z = 0.4;
    const tailR = mesh(rbox(0.035, 0.1, 0.02, 0.01), mat(color), false);
    tailR.position.set(0.04, -0.07, 0);
    tailR.rotation.z = -0.4;
    g.add(loopL, loopR, knot, tailL, tailR);
    return g;
  }
  function styleGuestHair(head, color, ribbonColor) {
    const m = mat(color);
    hairVolume(head, color, { sy: 1.18, cy: 0.1, sx: 1.12, sz: 0.95, sideR: 0.16, sideY: -0.04 });
    scallopBangs(head, color, { y: 0.17, z: 0.27, spread: 0.22, r: 0.085, sy: 0.78, count: 6 });
    // 柔軟波浪髮：耳側與後頸幾綹捲髮
    const waves = [
      [-0.28, -0.12, 0.04, 0.11, 1.6, 0.7, 0.35],
      [0.28, -0.12, 0.04, 0.11, 1.6, 0.7, -0.35],
      [-0.22, -0.22, -0.08, 0.1, 1.85, 0.65, 0.2],
      [0.22, -0.22, -0.08, 0.1, 1.85, 0.65, -0.2],
      [0, -0.08, -0.2, 0.14, 1.15, 0.75, 0],
      [-0.16, 0.12, -0.16, 0.1, 0.9, 0.7, 0.5],
      [0.16, 0.12, -0.16, 0.1, 0.9, 0.7, -0.5],
    ];
    for (const [x, y, z, r, sy, sx, tilt] of waves) {
      const lock = mesh(new THREE.SphereGeometry(r, 10, 8), m, false);
      lock.scale.set(sx, sy, 0.7);
      lock.position.set(x, y, z);
      lock.rotation.z = tilt;
      head.add(lock);
    }
    const bow = ribbonBow(ribbonColor, 0xfff6ea);
    bow.scale.setScalar(0.95);
    bow.position.set(0.22, 0.2, 0.16);
    bow.rotation.y = -0.4;
    head.add(bow);
    const clip = flowerClip(0xf6a9bd, 0xfff4b0);
    clip.position.set(-0.22, 0.18, 0.2);
    head.add(clip);
  }
  function refineGuestFace(head) {
    // 稍大一點的眼睛、細睫毛、小小鼻子，讓訪客臉更接近夥伴立牌的可愛程度
    const eyes = head.children.filter((c) => c.isGroup && c.children.length >= 4 && Math.abs(c.position.x) > 0.05 && Math.abs(c.position.x) < 0.2);
    for (const eg of eyes) {
      eg.scale.set(1.12, 1.12, 1.05);
      const xSign = Math.sign(eg.position.x) || 1;
      for (const [dx, dy, rot] of [[-0.03, 0.055, 0.5], [0.01, 0.062, 0.15], [0.035, 0.05, -0.35]]) {
        const lash = mesh(rbox(0.028, 0.007, 0.008, 0.003), mat(0x3a2a28), false);
        lash.position.set(dx, dy, 0.055);
        lash.rotation.z = rot * xSign;
        eg.add(lash);
      }
    }
    const nose = mesh(new THREE.SphereGeometry(0.022, 8, 6), mat(0xf3c2b4), false);
    nose.scale.set(0.85, 0.7, 0.7);
    nose.position.set(0, -0.07, 0.32);
    head.add(nose);
  }
  function fluffGuestDress(root, dress, light) {
    const layer = mesh(new THREE.SphereGeometry(0.3, 16, 12), mat(dress), false);
    layer.scale.set(1.05, 0.55, 1.0);
    layer.position.y = 0.4;
    const underskirt = mesh(new THREE.SphereGeometry(0.26, 14, 10), mat(light), false);
    underskirt.scale.set(1.05, 0.45, 1.0);
    underskirt.position.y = 0.38;
    const sash = mesh(rbox(0.34, 0.055, 0.22, 0.025), mat(0xfde0ea), false);
    sash.position.y = 0.54;
    const rose = flowerClip(0xf6a9bd, 0xfff6ea);
    rose.scale.setScalar(0.85);
    rose.position.set(0.12, 0.56, 0.12);
    root.add(underskirt, layer, sash, rose);
  }
  function makeGuest(colorStr) {
    const c = new THREE.Color(colorStr || "#f2b48c");
    const dress = c.clone().lerp(new THREE.Color(0xf6b6c8), 0.4);
    const light = dress.clone().lerp(new THREE.Color(0xfff6ea), 0.45);
    const hair = new THREE.Color(0x6b4a3a).lerp(new THREE.Color(0xc4896a), 0.4).lerp(c, 0.12);
    const actor = chibi({
      skin: 0xffe1d0,
      headScale: 1.3,
      dress: dress.getHex(),
      shirt: 0xfff8f2,
      skirt: true,
      puffSleeves: light.getHex(),
      collar: 0xfffaf6,
      shoes: 0xe8a0b0,
      hair: (head) => styleGuestHair(head, hair.getHex(), 0xf6b6c8),
    });
    refineGuestFace(actor.parts.head);
    fluffGuestDress(actor.group, dress.getHex(), light.getHex());
    actor.group.userData.pick = "sofa";
    actor.phase = Math.random() * Math.PI * 2;
    actor.moving = false;
    actor.sit = 0;
    actor.seatY = 0.3;
    scene.add(actor.group);
    pickables.push(actor.group);
    return actor;
  }
  function removeGuest(actor) {
    scene.remove(actor.group);
    const i = pickables.indexOf(actor.group);
    if (i >= 0) pickables.splice(i, 1);
    actor.group.traverse((o) => {
      if (o.isCSS2DObject && o.element?.parentNode) o.element.parentNode.removeChild(o.element);
    });
  }

  let userMoved = false;
  controls.addEventListener("start", () => {
    userMoved = true;
  });
  // 點兩下回到原本的角度
  function resetView() {
    userMoved = false;
    controls.minDistance = 9;
    controls.maxPolarAngle = 1.12;
    // 先把拖曳剩下的慣性吃掉，再擺回原位
    controls.enableDamping = false;
    controls.update();
    frameCamera();
    controls.update();
    controls.enableDamping = true;
  }

  function frameCamera() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const portrait = aspect < 0.9;
    controls.maxDistance = portrait ? 46 : 30;
    if (!userMoved) {
      camera.fov = portrait ? 58 : 36;
      camera.updateProjectionMatrix();
      if (portrait) {
        camera.position.set(0, 30, 27);
        controls.target.set(0, 0.2, -2.0);
      } else {
        const far = aspect < 1.4 ? 1.18 : 1;
        camera.position.set(0, 15.0 * far, 14.6 * far);
        controls.target.set(0, 0.3, -3.0);
      }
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
    const obj = actors[id]?.group || houses[id];
    if (!obj) return null;
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.y += 0.9;
    v.project(camera);
    const rect = canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-v.y * 0.5 + 0.5) * rect.height + rect.top,
    };
  }

  let lastT = 0;
  // 總裁本人說話：sec 秒（打字送出用）；listening＝麥克風錄音中一直動
  function presidentTalk(sec) {
    president.talkUntil = Math.max(president.talkUntil, lastT + sec);
  }
  function setPresidentListening(on) {
    president.listening = !!on;
  }

  function updateWalls() {
    const c = camera.position;
    walls.back.visible = c.z > ROOM.z0 - 0.5;
    walls.left.visible = c.x > ROOM.x0 - 0.5;
    walls.right.visible = c.x < ROOM.x1 + 0.5;
  }

  function updateDecor(t) {
    updateWalls();
    const fabao = houses.fabao;
    if (fabao?.userData.scales) fabao.userData.scales.rotation.z = Math.sin(t * 0.8) * 0.08;
    // 遠看時隱藏牆上螢幕與日曆的浮動字卡，避免和流水線看板疊在一起；靠近就能看到。
    if (shorts.screenCard && shorts.calendarCard) {
      const wall = new THREE.Vector3(1.5, 2.25, ROOM.z0 + 0.2);
      const far = camera.position.distanceTo(wall) > 14;
      shorts.screenCard.obj.visible = !far;
      shorts.calendarCard.obj.visible = !far;
    }
    lastT = t;
    updateStandees(t);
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
    resetView,
    sofaBoard,
    guestSeats,
    doorIn,
    guestPath,
    makeGuest,
    removeGuest,
    president,
    presidentTalk,
    setPresidentListening,
    setShortsState,
    shorts,
  };
}

