import * as THREE from "three";
import { createTown, CHARACTERS } from "./world.js?v=20261202w";
import { createAudio } from "./audio.js?v=20261202w";

const STATUS_LABEL = { ok: "順利", stuck: "卡住", overdue: "逾期" };
const NAME_RULES = [
  { id: "tiesuan", keys: ["鐵算盤", "铁算盘"] },
  { id: "tingyu", keys: ["聽語秘書", "聽語", "听语", "秘書", "秘书"] },
  { id: "fabao", keys: ["法寶", "法宝"] },
  { id: "douhua", keys: ["豆花"] },
  { id: "grok", keys: ["grok", "coo", "執行長", "执行长"] },
  { id: "jianjian", keys: ["剪剪", "jianjian", "剪片", "剪片師", "剪片师"] },
  { id: "shanshan", keys: ["閃閃", "闪闪", "shanshan", "動態字幕", "動態", "动态", "開頭鉤子", "钩子"] },
  { id: "wenwen", keys: ["文文", "wenwen", "文案", "排程"] },
];

const byId = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
const ART_FILE = { grok: "ceo" };
function portraitUrl(id) {
  const meta = byId[id];
  const file = (meta && meta.art) || ART_FILE[id] || id;
  return new URL(`../assets/chars/${file}_a.png?v=20261202w`, import.meta.url).href;
}
function portraitImg(id, className) {
  const meta = byId[id];
  if (!meta) return null;
  const img = document.createElement("img");
  img.className = className;
  img.src = portraitUrl(id);
  img.alt = meta.name;
  img.width = 86;
  img.height = 86;
  return img;
}
// 點開卡片或打招呼時用；沒寫簡介也絕不用「開發部經理」這類預設職稱，只報真實姓名與職掌。
function partnerLines(id) {
  const meta = byId[id];
  if (!meta) return { name: "", sign: "", intro: "", greet: "" };
  const name = meta.name;
  const sign = meta.sign;
  return {
    name,
    sign,
    intro: meta.intro || `我是${name}，負責${sign}。`,
    greet: meta.greet || `總裁好，我是${name}，負責${sign}。`,
  };
}

const rootUrl = new URL("../", import.meta.url);
const config = window.CAMIA_CONFIG || { sheetsCsvUrl: "", refreshMs: 60000 };

const audio = createAudio();
const canvas = document.getElementById("scene");
const town = createTown(canvas);
const actors = town.actors;

const ui = {
  overlay: document.getElementById("start-overlay"),
  startBtn: document.getElementById("start-btn"),
  hud: document.getElementById("hud"),
  card: document.getElementById("card"),
  cardTitle: document.getElementById("card-title"),
  cardRole: document.getElementById("card-role"),
  cardList: document.getElementById("card-list"),
  cardClose: document.getElementById("card-close"),
  bell: document.getElementById("bell"),
  badge: document.getElementById("badge"),
  notifyPanel: document.getElementById("notify-panel"),
  notifyList: document.getElementById("notify-list"),
  notifyClear: document.getElementById("notify-clear"),
  demo: document.getElementById("demo-notify"),
  settingsBtn: document.getElementById("settings-btn"),
  settings: document.getElementById("settings"),
  muteToggle: document.getElementById("mute-toggle"),
  grokLoud: document.getElementById("grok-loud"),
  mic: document.getElementById("mic"),
  heard: document.getElementById("heard"),
  sayForm: document.getElementById("say-form"),
  sayText: document.getElementById("say-text"),
  useText: document.getElementById("use-text"),
  speechNote: document.getElementById("speech-note"),
  toast: document.getElementById("toast"),
  skillsBody: document.getElementById("skills-body"),
  browserBody: document.getElementById("browser-body"),
  skillsPanel: document.getElementById("skills-panel"),
  browserPanel: document.getElementById("browser-panel"),
};

const tasks = {};
let notifications = [];
let seenBoot = false;
let soundBatch = [];
let soundTimer = 0;
let toastTimer = 0;
let openId = null;
let listening = false;
let recognizer = null;

function showToast(text) {
  ui.toast.textContent = text;
  ui.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast.hidden = true;
  }, 3200);
}

function clampProgress(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function normStatus(s) {
  const v = String(s || "ok").toLowerCase();
  return STATUS_LABEL[v] ? v : "ok";
}

function normTask(raw) {
  const character = String(raw.character || raw.id || "").trim().toLowerCase();
  return {
    character,
    text: String(raw.text || raw.task || "").trim() || "未命名的任務",
    progress: clampProgress(raw.progress),
    status: normStatus(raw.status),
  };
}

function sortTasks(list) {
  const rank = { overdue: 0, stuck: 1, ok: 2 };
  return [...list].sort((a, b) => rank[a.status] - rank[b.status] || a.progress - b.progress);
}

function primaryTask(list) {
  return sortTasks(list)[0] || null;
}

function isPending(status) {
  return status === "stuck" || status === "overdue";
}

function renderBars() {
  for (const meta of CHARACTERS) {
    const el = town.houses[meta.id]?.userData.taskbar;
    const board = town.houses[meta.id]?.userData.board;
    if (!el) continue;
    const list = sortTasks(tasks[meta.id] || []);
    const pending = list.filter((t) => isPending(t.status));
    const notes = notifications.filter((n) => n.characterId === meta.id);
    if (board) board.classList.toggle("is-pending", pending.length > 0);
    el.replaceChildren();
    if (!list.length) {
      const item = document.createElement("div");
      item.className = "taskbar-item";
      const text = document.createElement("div");
      text.className = "taskbar-text";
      text.textContent = "目前沒有任務";
      item.append(text);
      el.append(item);
    }
    for (const task of list) {
      const item = document.createElement("div");
      item.className = "taskbar-item" + (isPending(task.status) ? " is-pending" : "");
      const lamp = document.createElement("span");
      lamp.className = "lamp " + task.status;
      const body = document.createElement("div");
      body.className = "taskbar-body";
      const head = document.createElement("div");
      head.className = "taskbar-head";
      const st = document.createElement("span");
      st.className = "status-word " + task.status;
      st.textContent = STATUS_LABEL[task.status];
      head.append(st);
      if (isPending(task.status)) {
        const tag = document.createElement("span");
        tag.className = "need-ceo";
        tag.textContent = "需要總裁";
        head.append(tag);
      }
      const pct = document.createElement("span");
      pct.className = "board-pct";
      pct.textContent = task.progress + "%";
      head.append(pct);
      const text = document.createElement("div");
      text.className = "taskbar-text";
      text.textContent = task.text || "";
      const track = document.createElement("div");
      track.className = "taskbar-track";
      const fill = document.createElement("div");
      fill.className = "taskbar-fill";
      fill.style.width = task.progress + "%";
      fill.dataset.status = task.status;
      track.append(fill);
      body.append(head, text, track);
      item.append(lamp, body);
      el.append(item);
    }
    for (const note of notes) {
      const msg = document.createElement("div");
      msg.className = "board-note" + (meta.id === "tiesuan" ? " is-priority" : "");
      msg.textContent = "💬 " + (note.text || "");
      el.append(msg);
    }
  }
}

function renderCard() {
  if (!openId || ui.card.hidden) return;
  fillCard(openId);
}

function fillCard(id) {
  if (id === "president") {
    ui.cardTitle.textContent = "總裁的辦公桌";
    ui.cardRole.textContent = "最大的桌子";
    ui.cardList.innerHTML = "<p class='empty'>按「呼叫」或說出夥伴的名字，他會從座位走到這張桌子前；過幾秒會自己走回去。</p>";
    const row = document.createElement("div");
    row.className = "call-row";
    for (const c of CHARACTERS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "call-btn";
      const a = actors[c.id];
      const away = a && a.mode !== "idle" && a.mode !== "sit";
      b.textContent = away ? `請 ${c.name} 回座位` : `呼叫 ${c.name}`;
      b.addEventListener("click", () => (away ? dismiss(c.id) : callPartner(c.id), fillCard("president")));
      row.appendChild(b);
    }
    ui.cardList.appendChild(row);
    return;
  }
  if (id === "sofa") {
    fillSofaCard();
    return;
  }
  const meta = byId[id];
  if (!meta) {
    ui.cardTitle.textContent = "";
    ui.cardRole.textContent = "";
    ui.cardList.replaceChildren();
    return;
  }
  const lines = partnerLines(id);
  ui.cardTitle.textContent = lines.name;
  ui.cardRole.textContent = lines.sign;
  const list = sortTasks(tasks[id] || []);
  const notes = notifications.filter((n) => n.characterId === id);
  ui.cardList.replaceChildren();
  {
    const ident = document.createElement("div");
    ident.className = "card-ident";
    const img = portraitImg(id, "card-portrait");
    if (img) ident.appendChild(img);
    const who = document.createElement("div");
    who.className = "card-who";
    const intro = document.createElement("p");
    intro.className = "card-intro";
    intro.textContent = lines.intro;
    const greet = document.createElement("p");
    greet.className = "card-greet";
    greet.textContent = "💬 " + lines.greet;
    who.append(intro, greet);
    ident.appendChild(who);
    ui.cardList.appendChild(ident);
  }
  {
    const a = actors[id];
    const away = a && a.mode !== "idle" && a.mode !== "sit";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "call-btn";
    b.textContent = away ? "請他回座位" : "請他過來";
    b.addEventListener("click", () => {
      if (away) dismiss(id);
      else callPartner(id);
      fillCard(id);
    });
    ui.cardList.appendChild(b);
  }
  if (!list.length && !notes.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "目前沒有任務。";
    ui.cardList.appendChild(p);
    return;
  }
  for (const task of list) {
    const row = document.createElement("article");
    row.className = "task-row" + (isPending(task.status) ? " is-pending" : "");
    const head = document.createElement("div");
    head.className = "task-head";
    const lamp = document.createElement("span");
    lamp.className = "lamp " + task.status;
    const label = document.createElement("span");
    label.className = "status-label";
    label.textContent = STATUS_LABEL[task.status];
    head.append(lamp, label);
    if (isPending(task.status)) {
      const tag = document.createElement("span");
      tag.className = "need-ceo";
      tag.textContent = "需要總裁";
      head.append(tag);
    }
    const name = document.createElement("p");
    name.className = "task-text";
    name.textContent = task.text || "";
    const track = document.createElement("div");
    track.className = "card-track";
    const fill = document.createElement("div");
    fill.className = "card-fill";
    fill.dataset.status = task.status;
    fill.style.width = task.progress + "%";
    track.appendChild(fill);
    const pct = document.createElement("span");
    pct.className = "pct";
    pct.textContent = task.progress + "%";
    row.append(head, name, track, pct);
    ui.cardList.appendChild(row);
  }
  if (notes.length) {
    const wrap = document.createElement("section");
    wrap.className = "card-notes";
    const heading = document.createElement("h3");
    heading.textContent = "給總裁的訊息";
    wrap.append(heading);
    for (const note of notes) {
      const p = document.createElement("p");
      p.className = "card-note is-priority";
      p.textContent = note.text || "";
      wrap.append(p);
    }
    ui.cardList.appendChild(wrap);
  }
}

function openCard(id) {
  openId = id;
  fillCard(id);
  ui.card.hidden = false;
  cardCb.setName(ui.cardTitle.textContent);
  cardCb.set(true);
  if (byId[id]) {
    audio.playCharacter(id);
    const a = actors[id];
    const lines = partnerLines(id);
    if (a && lines.greet) {
      showBubble(a, lines.greet);
      talk(a, 3.4);
    }
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else if (c !== "\r") cur += c;
  }
  if (cur.length || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function csvToData(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { tasks: [], notifications: [] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name) => header.indexOf(name);
  const tasksOut = [];
  const notes = [];
  for (const cells of rows.slice(1)) {
    const get = (name) => {
      const i = idx(name);
      return i >= 0 ? cells[i] : "";
    };
    const kind = get("kind").trim().toLowerCase();
    if (kind === "notification" || kind === "notify") {
      notes.push({ character: get("character"), text: get("text") });
    } else {
      tasksOut.push({
        character: get("character"),
        text: get("text"),
        progress: get("progress"),
        status: get("status"),
      });
    }
  }
  return { tasks: tasksOut, notifications: notes };
}

function applyTasks(list) {
  for (const meta of CHARACTERS) tasks[meta.id] = [];
  for (const raw of list || []) {
    const task = normTask(raw);
    if (!tasks[task.character]) continue;
    tasks[task.character].push(task);
  }
  renderBars();
  renderCard();
}

function showNotesIfAny() {
  if (notifications.length && ui.overlay.hidden) {
    ui.notifyPanel.hidden = false;
  } else if (!notifications.length) {
    ui.notifyPanel.hidden = true;
  }
}

function renderNotes() {
  ui.notifyList.replaceChildren();
  if (!notifications.length) {
    const li = document.createElement("li");
    li.className = "note empty-note";
    li.textContent = "目前沒有新訊息。";
    ui.notifyList.appendChild(li);
  } else {
    for (const note of notifications) {
      const li = document.createElement("li");
      const meta = byId[note.characterId];
      const priority = note.characterId === "tiesuan";
      li.className = priority ? "note is-priority" : "note";
      const head = document.createElement("div");
      head.className = "note-head";
      const av = meta ? portraitImg(note.characterId, "note-avatar") : null;
      const who = document.createElement("strong");
      who.textContent = meta ? meta.name : note.characterId;
      if (av) head.append(av, who);
      else head.append(who);
      const body = document.createElement("p");
      body.textContent = note.text || "";
      if (priority) {
        const pill = document.createElement("span");
        pill.className = "pill";
        pill.textContent = "優先";
        li.append(pill, head, body);
      } else {
        li.append(head, body);
      }
      ui.notifyList.appendChild(li);
    }
  }
  const count = notifications.length;
  ui.badge.hidden = count === 0;
  ui.badge.textContent = count > 9 ? "9+" : String(count);
  showNotesIfAny();
  renderBars();
}

function ringBell(priority) {
  ui.bell.classList.remove("ringing");
  void ui.bell.offsetWidth;
  ui.bell.classList.add("ringing");
  ui.bell.classList.toggle("priority-flash", !!priority);
}

function flushSounds() {
  const batch = soundBatch;
  soundBatch = [];
  batch.sort((a, b) => (a === "tiesuan" ? 0 : 1) - (b === "tiesuan" ? 0 : 1));
  batch.forEach((id, i) => {
    setTimeout(() => audio.playCharacter(id), i * 480);
  });
}

function notify(characterId, text) {
  const id = byId[characterId] ? characterId : "grok";
  const item = {
    characterId: id,
    text: String(text || "").trim() || "有一則新訊息",
  };
  if (id === "tiesuan") notifications.unshift(item);
  else notifications.push(item);
  const hi = notifications.filter((n) => n.characterId === "tiesuan");
  const lo = notifications.filter((n) => n.characterId !== "tiesuan");
  notifications = hi.concat(lo);
  renderNotes();
  ringBell(id === "tiesuan");
  talk(actors[id], 3);
  if (audio.state.unlocked) {
    soundBatch.push(id);
    clearTimeout(soundTimer);
    soundTimer = setTimeout(flushSounds, 40);
  }
  return item;
}

async function loadTasks() {
  const sheet = String(config.sheetsCsvUrl || "").trim();
  try {
    if (sheet) {
      const res = await fetch(sheet, { cache: "no-store" });
      if (!res.ok) throw new Error("sheet");
      const data = csvToData(await res.text());
      applyTasks(data.tasks);
      fetch(new URL("tasks.json", rootUrl), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : {}))
        .then((d) => applyVisitors(d.visitors || []))
        .catch(() => {});
      if (!seenBoot) {
        for (const note of data.notifications || []) notify(note.character || note.characterId, note.text);
        seenBoot = true;
      }
      return;
    }
    const res = await fetch(new URL("tasks.json", rootUrl), { cache: "no-store" });
    if (!res.ok) throw new Error("tasks.json");
    const data = await res.json();
    applyTasks(data.tasks || []);
    applyVisitors(data.visitors || []);
    if (!seenBoot) {
      for (const note of data.notifications || []) notify(note.character || note.characterId, note.text);
      seenBoot = true;
    }
  } catch {
    showToast("任務讀取失敗，請檢查 tasks.json 或試算表網址。");
    if (sheet) {
      try {
        const res = await fetch(new URL("tasks.json", rootUrl), { cache: "no-store" });
        const data = await res.json();
        applyTasks(data.tasks || []);
      } catch {
        applyTasks([]);
      }
    }
  }
}

function dampAngle(current, target, dt, speed) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + d * Math.min(1, speed * dt);
}

function hideBubble(actor) {
  actor.bubble.visible = false;
}

function showBubble(actor, text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  const target = actor.bubbleEl.querySelector(".cb-body") || actor.bubbleEl;
  target.textContent = clean || "……";
  actor.bubble.visible = true;
}

function atDesk(actor) {
  return actor.group.position.distanceTo(new THREE.Vector3(actor.home.x, actor.group.position.y, actor.home.z)) < 0.6;
}

function routeTo(actor) {
  const start = actor.group.position.clone();
  start.y = 0;
  const exit = atDesk(actor) ? (actor.exitPath || []).map((v) => v.clone()) : [];
  return [start, ...exit, actor.visitSpot.clone()];
}

function routeHome(actor) {
  const start = actor.group.position.clone();
  start.y = 0;
  const exit = [...(actor.exitPath || [])].reverse().map((v) => v.clone());
  return [start, ...exit, actor.home.clone()];
}

function beginRoute(actor, route, mode) {
  actor.mode = mode;
  actor.route = route;
  actor.routeIndex = 0;
  actor.routeAlong = 0;
}

// 呼叫：夥伴從座位站起來（換全身原圖）→ 繞過桌子走到總裁桌前 → 說話 → 幾秒後（或被請回）走回座位坐下。
// 總裁本人不動。立牌是原圖，不變形：走路只有小跳步、左右輕晃和影子。
const VISIT_SECONDS = 7;
function clearHandoff(actor) {
  if (!actor) return;
  actor.handoff = false;
  actor.handoffTarget = null;
  actor.handoffPath = null;
}

function summon(id, text) {
  const actor = actors[id] || actors.grok;
  const wasHandoff = !!actor.handoff;
  clearHandoff(actor);
  for (const other of Object.values(actors)) {
    if (other !== actor && (other.mode === "rise" || other.mode === "to" || other.mode === "visit")) dismiss(other.id);
  }
  showBubble(actor, text);
  audio.playCharacter(actor.id);
  talk(actor, 3);
  if (actor.mode === "visit") {
    actor.visitLeft = VISIT_SECONDS;
    return;
  }
  if ((actor.mode === "rise" || actor.mode === "to") && !wasHandoff) return;
  if (wasHandoff && (actor.mode === "to" || actor.mode === "visit" || actor.mode === "back")) {
    const pos = actor.group.position.clone().setY(0);
    const dest = actor.walkPath[actor.walkPath.length - 1].clone();
    beginRoute(actor, [pos, dest], "to");
    actor.standing = true;
    return;
  }
  if (actor.mode === "rise" || actor.mode === "to") return;
  if (actor.mode === "back" || actor.mode === "sit") {
    // 正在回座位：直接轉身再走過去
    actor.route = [actor.group.position.clone().setY(0), actor.walkPath[actor.walkPath.length - 1].clone()];
    actor.routeIndex = 0;
    actor.routeAlong = 0;
    actor.mode = actor.mode === "sit" ? "rise" : "to";
    if (actor.mode === "rise") actor.route = actor.walkPath.map((v) => v.clone());
    return;
  }
  actor.mode = "rise";
  actor.standing = true;
  actor.route = actor.walkPath.map((v) => v.clone());
  actor.routeIndex = 0;
  actor.routeAlong = 0;
}

// 請回座位（點「請他回座位」或時間到）
function dismiss(id) {
  const actor = actors[id];
  if (!actor || actor.mode === "idle" || actor.mode === "sit") return;
  hideBubble(actor);
  const pos = actor.group.position.clone().setY(0);
  // 沿著原路走回去：從目前最近的路點開始倒著走
  const path = actor.walkPath;
  let k = path.length - 1;
  if (actor.mode === "to" || actor.mode === "rise") k = Math.min(path.length - 1, actor.routeIndex);
  const back = [pos];
  for (let i = k; i >= 0; i--) back.push(path[i].clone());
  if (actor.mode === "rise") {
    actor.mode = "sit";
    return;
  }
  actor.route = back;
  actor.routeIndex = 0;
  actor.routeAlong = 0;
  actor.mode = "back";
  if (openId === id) fillCard(id);
}

function callPartner(id) {
  const actor = actors[id];
  if (!actor) return;
  town.presidentTalk(1.4);
  summon(id, "來了！");
  if (openId) fillCard(openId);
}

// ---------- 訪客（AI 客人）----------
const guests = new Map();
let guestsStarted = false;
let pendingVisitors = [];

function taipeiToday() {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function normVisitor(raw) {
  return {
    name: String(raw.name || raw.who || "訪客").trim(),
    color: String(raw.color || "#9fc8f0").trim(),
    date: String(raw.date || "").trim(),
    time: String(raw.time || "").trim(),
    why: String(raw.why || raw.reason || "").trim(),
    status: String(raw.status || "here").toLowerCase() === "left" ? "left" : "here",
    sample: !!raw.sample,
  };
}

function visitorKey(v) {
  return v.name + "|" + v.date + "|" + v.time;
}

function applyVisitors(list) {
  const today = taipeiToday();
  const todays = (list || [])
    .map(normVisitor)
    .filter((v) => v.sample || !v.date || v.date === today);
  pendingVisitors = todays;
  if (guestsStarted) syncGuests();
  else renderSofa();
}

function freeSeat() {
  const used = new Set([...guests.values()].filter((g) => g.actor && g.phase !== "gone").map((g) => g.seat));
  for (let i = 0; i < town.guestSeats.length; i++) if (!used.has(i)) return i;
  return -1;
}

function syncGuests() {
  const keys = new Set();
  for (const v of pendingVisitors) {
    const key = visitorKey(v);
    keys.add(key);
    let g = guests.get(key);
    if (!g) {
      g = { key, info: v, actor: null, phase: "gone", seat: -1 };
      guests.set(key, g);
      if (v.status === "here") guestArrive(g);
    } else {
      g.info = v;
      if (v.status === "left" && g.actor && g.phase !== "leave") guestLeave(g);
      if (v.status === "here" && !g.actor) guestArrive(g);
    }
  }
  for (const [key, g] of guests) {
    if (!keys.has(key)) {
      if (g.actor) {
        town.removeGuest(g.actor);
        g.actor = null;
      }
      guests.delete(key);
    }
  }
  renderSofa();
}

function guestArrive(g) {
  const seat = freeSeat();
  if (seat < 0) {
    g.phase = "waiting";
    return;
  }
  g.seat = seat;
  g.actor = town.makeGuest(g.info.color);
  const s = town.guestSeats[seat];
  const a = g.actor;
  a.group.position.set(town.doorIn.x, 0.02, town.doorIn.z);
  a.group.rotation.y = Math.PI / 2;
  a.route = [town.doorIn.clone(), ...town.guestPath.map((v) => v.clone()), s.approach.clone()];
  a.routeIndex = 0;
  a.routeAlong = 0;
  g.phase = "enter";
  g.waveLeft = 0;
  audio.playKey("doorbell");
  renderSofa();
}

function guestLeave(g) {
  if (!g.actor) return;
  const a = g.actor;
  const here = a.group.position.clone();
  here.y = 0;
  a.route = [here, ...[...town.guestPath].reverse().map((v) => v.clone()), town.doorIn.clone()];
  a.routeIndex = 0;
  a.routeAlong = 0;
  g.phase = "leave";
  g.waveLeft = 1.2;
  renderSofa();
}

function updateGuests(dt, t) {
  for (const g of guests.values()) {
    const a = g.actor;
    if (!a) continue;
    let wave = false;
    if (g.phase === "enter") {
      a.sit = Math.max(0, a.sit - dt * 2);
      const done = stepRoute(a, dt, 1.25);
      wave = true;
      if (done) {
        g.phase = "settle";
        g.settleLeft = 1.4;
      }
    } else if (g.phase === "settle") {
      const s = town.guestSeats[g.seat];
      a.moving = false;
      stepTowards(a, new THREE.Vector3(s.x, 0, s.z), dt, 0.9);
      a.group.rotation.y = dampAngle(a.group.rotation.y, s.rot, dt, 6);
      g.settleLeft -= dt;
      wave = g.settleLeft > 0.6;
      if (g.settleLeft <= 0) {
        a.group.position.x = s.x;
        a.group.position.z = s.z;
        g.phase = "sit";
      }
    } else if (g.phase === "sit") {
      const s = town.guestSeats[g.seat];
      a.sit = Math.min(1, a.sit + dt * 2.5);
      a.moving = false;
      a.group.rotation.y = dampAngle(a.group.rotation.y, s.rot, dt, 6);
    } else if (g.phase === "leave") {
      if (g.waveLeft > 0) {
        g.waveLeft -= dt;
        a.sit = Math.max(0, a.sit - dt * 2);
        wave = true;
        a.moving = false;
      } else {
        a.sit = 0;
        const done = stepRoute(a, dt, 1.25);
        if (done) {
          town.removeGuest(a);
          g.actor = null;
          g.phase = "gone";
          const waiting = [...guests.values()].find((x) => x.phase === "waiting");
          if (waiting) guestArrive(waiting);
          renderSofa();
          continue;
        }
      }
    }
    poseActor(a, dt, t, a.sit, { wave });
  }
}

function renderSofa() {
  const el = town.sofaBoard;
  if (!el) return;
  const body = el.querySelector(".sofa-body");
  body.replaceChildren();
  const here = pendingVisitors.filter((v) => v.status === "here");
  const left = pendingVisitors.filter((v) => v.status === "left");
  if (!here.length && !left.length) {
    body.textContent = "今天還沒有訪客。";
    return;
  }
  for (const v of here) {
    const row = document.createElement("div");
    row.className = "guest-row";
    row.style.setProperty("--guest", v.color);
    const who = document.createElement("strong");
    who.textContent = "🔔 " + v.name + " 來訪中";
    const meta = document.createElement("div");
    meta.className = "guest-meta";
    meta.textContent = "🕘 " + (v.time || "--:--") + "（台灣時間）";
    const why = document.createElement("div");
    why.className = "guest-why";
    why.textContent = "來做什麼：" + (v.why || "（沒寫）");
    row.append(who, meta, why);
    if (v.sample) {
      const tag = document.createElement("span");
      tag.className = "sample-tag";
      tag.textContent = "範例";
      who.append(" ", tag);
    }
    body.append(row);
  }
  if (left.length) {
    const box = document.createElement("div");
    box.className = "visited";
    for (const v of left) {
      const line = document.createElement("div");
      line.className = "visited-line";
      line.style.setProperty("--guest", v.color);
      line.textContent = "今天來過：" + v.name + " " + (v.time || "") + (v.why ? "｜" + v.why : "") + (v.sample ? "（範例）" : "");
      box.append(line);
    }
    body.append(box);
  }
}

function fillSofaCard() {
  ui.cardTitle.textContent = "訪客沙發";
  ui.cardRole.textContent = "今天的 AI 客人（台灣時間）";
  ui.cardList.replaceChildren();
  if (!pendingVisitors.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "今天還沒有訪客。總裁跟執行長說一聲，就會登記在這裡。";
    ui.cardList.append(p);
    return;
  }
  for (const v of pendingVisitors) {
    const row = document.createElement("article");
    row.className = "task-row";
    const head = document.createElement("p");
    head.className = "task-text";
    head.textContent = (v.status === "here" ? "來訪中：" : "今天來過：") + v.name + "　" + (v.time || "") + (v.sample ? "（範例）" : "");
    const why = document.createElement("p");
    why.className = "pct";
    why.textContent = "來做什麼：" + (v.why || "（沒寫）");
    row.append(head, why);
    ui.cardList.append(row);
  }
}

function startGuests() {
  if (guestsStarted) return;
  guestsStarted = true;
  syncGuests();
}

function detectPartner(text) {
  const lower = text.toLowerCase();
  let best = null;
  for (const rule of NAME_RULES) {
    for (const key of rule.keys) {
      const at = lower.indexOf(key.toLowerCase());
      if (at >= 0 && (best === null || at < best.at)) best = { id: rule.id, at };
    }
  }
  return best ? best.id : "grok";
}

function handleTranscript(text) {
  const clean = String(text || "").trim();
  if (!clean) return;
  ui.heard.textContent = clean;
  town.presidentTalk(2.6);
  summon(detectPartner(clean), clean);
}

function stepRoute(actor, dt, speed) {
  const route = actor.route;
  if (!route || route.length < 2) return true;
  let left = speed * dt;
  let guard = 0;
  while (left > 0 && actor.routeIndex < route.length - 1 && guard++ < 6) {
    const from = route[actor.routeIndex];
    const to = route[actor.routeIndex + 1];
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz) || 0.0001;
    const remain = len - actor.routeAlong;
    if (left >= remain) {
      left -= remain;
      actor.routeAlong = 0;
      actor.routeIndex += 1;
      actor.group.position.x = to.x;
      actor.group.position.z = to.z;
      actor.group.rotation.y = dampAngle(actor.group.rotation.y, Math.atan2(dx, dz), dt, 10);
    } else {
      actor.routeAlong += left;
      const u = actor.routeAlong / len;
      actor.group.position.x = from.x + dx * u;
      actor.group.position.z = from.z + dz * u;
      actor.group.rotation.y = dampAngle(actor.group.rotation.y, Math.atan2(dx, dz), dt, 8);
      left = 0;
    }
  }
  actor.moving = true;
  return actor.routeIndex >= route.length - 1;
}

function stepTowards(actor, target, dt, speed) {
  const dx = target.x - actor.group.position.x;
  const dz = target.z - actor.group.position.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.03) {
    actor.moving = false;
    return;
  }
  const step = Math.min(len, speed * dt);
  actor.group.position.x += (dx / len) * step;
  actor.group.position.z += (dz / len) * step;
  actor.moving = step > 0.004;
}

// 姿勢：sit 0＝站著、1＝坐在椅子上。
function talk(actor, sec = 3) {
  if (!actor) return;
  actor.talkUntil = Math.max(actor.talkUntil || 0, performance.now() / 1000 + sec);
}

function poseActor(actor, dt, t, sit, opts = {}) {
  const walk = actor.moving;
  const swing = walk ? Math.sin(t * 8 + actor.phase) : Math.sin(t * 2 + actor.phase) * 0.12;
  const amp = walk ? 0.65 : 0.12;
  const legSit = -1.45;
  actor.parts.leftLeg.rotation.x = swing * amp * (1 - sit) + legSit * sit;
  actor.parts.rightLeg.rotation.x = -swing * amp * (1 - sit) + legSit * sit;
  let armL = -swing * amp * 0.7;
  let armR = swing * amp * 0.7;
  if (sit > 0.01) {
    const type = opts.typing ? Math.sin(t * 14 + actor.phase) * 0.08 : Math.sin(t * 1.5 + actor.phase) * 0.04;
    armL = armL * (1 - sit) + (-0.95 + type) * sit;
    armR = armR * (1 - sit) + (-0.95 - type) * sit;
  }
  if (opts.read) {
    armL = -1.25;
    armR = -1.25;
  }
  if (opts.reach !== undefined) armR = opts.reach;
  actor.parts.leftArm.rotation.x = armL;
  actor.parts.rightArm.rotation.x = armR;
  actor.parts.rightArm.rotation.z = 0;
  if (opts.wave) {
    actor.parts.rightArm.rotation.x = 0;
    actor.parts.rightArm.rotation.z = 2.5 + Math.sin(t * 9) * 0.35;
  }
  // 說話：嘴巴一開一合、雙手輪流舉起張開手掌
  const talking = !!actor.talkUntil && t < actor.talkUntil;
  actor.talking = talking;
  const P = actor.parts;
  if (P.mouth) {
    if (talking) {
      const open = Math.abs(Math.sin(t * 13 + actor.phase)) * (0.6 + 0.4 * Math.abs(Math.sin(t * 3.1)));
      P.mouth.visible = true;
      P.mouth.scale.set(0.9, 0.2 + open * 0.8, 0.35);
      if (P.smile) P.smile.visible = false;
    } else {
      P.mouth.visible = false;
      if (P.smile) P.smile.visible = true;
    }
  }
  if (talking && !opts.wave) {
    const a = Math.sin(t * 4.4 + actor.phase);
    actor.parts.leftArm.rotation.x = -0.9 - Math.max(0, a) * 1.0;
    actor.parts.rightArm.rotation.x = -0.9 - Math.max(0, -a) * 1.0;
    actor.parts.leftArm.rotation.z = -0.55 - Math.max(0, a) * 0.45;
    actor.parts.rightArm.rotation.z = 0.55 + Math.max(0, -a) * 0.45;
  } else if (!opts.wave) {
    actor.parts.leftArm.rotation.z = 0;
  }
  for (const h of [P.handL, P.handR]) {
    if (h) h.scale.set(talking ? 1.25 : 1, talking ? 1.15 : 1, talking ? 0.55 : 1);
  }
  actor.parts.head.rotation.z = Math.sin(t * 1.4 + actor.phase) * 0.04 + (talking ? Math.sin(t * 2.7) * 0.05 : 0);
  actor.parts.head.rotation.x = opts.read ? 0.18 : 0;
  const bob = Math.sin(t * (walk ? 8 : 2.5) + actor.phase) * (walk ? 0.045 : 0.02);
  actor.group.position.y = 0.02 + (actor.seatY - 0.02) * sit + bob * (1 - sit * 0.7);
  const blink = Math.sin(t * 0.65 + actor.phase * 2) > 0.97;
  for (const eye of actor.parts.eyes) eye.scale.y = blink ? 0.15 : 1;
}

function updateActors(dt, t) {
  // 立牌的面向鏡頭、浮動、換圖在 world.js 的 updateStandees 裡處理；這裡只管位置和狀態
  for (const actor of Object.values(actors)) {
    // 人離開座位時，自己的看板變淡，免得蓋到走路的立牌
    const board = town.houses[actor.id]?.userData.board;
    if (board) board.classList.toggle("is-away", actor.mode !== "idle");
    if (actor.mode === "rise") {
      actor.rise = Math.min(1, actor.rise + dt / 0.45);
      if (actor.rise >= 1) actor.mode = "to";
    } else if (actor.mode === "to" || actor.mode === "back") {
      actor.walking = true;
      const before = actor.group.position.clone();
      const done = stepRoute(actor, dt, 1.35);
      actor.stepT += before.distanceTo(actor.group.position) / 0.32; // 每 0.32 單位一步
      if (done) {
        actor.walking = false;
        actor.stepT = 0;
        if (actor.mode === "to") {
          actor.mode = "visit";
          actor.visitLeft = actor.handoff ? HANDOFF_VISIT : VISIT_SECONDS;
          talk(actor, 3);
          if (openId === actor.id) fillCard(actor.id);
        } else {
          actor.mode = "sit";
        }
      }
    } else if (actor.mode === "visit") {
      actor.visitLeft -= dt;
      if (actor.visitLeft <= 0) {
        if (actor.handoff) finishHandoffVisit(actor);
        else dismiss(actor.id);
      }
    } else if (actor.mode === "sit") {
      actor.walking = false;
      actor.rise = Math.max(0, actor.rise - dt / 0.45);
      if (actor.rise <= 0) {
        actor.mode = "idle";
        actor.standing = false;
        actor.group.position.x = actor.home.x;
        actor.group.position.z = actor.home.z;
        clearHandoff(actor);
        hideBubble(actor);
        if (openId === actor.id) fillCard(actor.id);
      }
    }
  }
  updateGuests(dt, t);
}


const HANDOFF_NEXT = { jianjian: "shanshan", shanshan: "wenwen" };
const HANDOFF_LINES = {
  jianjian: { say: "粗剪好了，交給你！", hear: "收到，我來加動態！" },
  shanshan: { say: "動態好了，交給你！", hear: "收到，我來寫文案！" },
};
const HANDOFF_VISIT = 3.6;
const HANDOFF_CYCLE = ["jianjian", "shanshan"];
let handoffAuto = true;
let handoffCool = 12;
let handoffTurn = 0;
let handoffStarted = false;

function officeBusy() {
  return Object.values(actors).some((a) => a.mode && a.mode !== "idle");
}

function finishHandoffVisit(actor) {
  hideBubble(actor);
  const target = actors[actor.handoffTarget];
  if (target) hideBubble(target);
  const pos = actor.group.position.clone().setY(0);
  const path = actor.handoffPath || [];
  const back = [pos];
  for (let i = path.length - 1; i >= 0; i--) back.push(path[i].clone());
  back.push(actor.home.clone());
  beginRoute(actor, back, "back");
}

function startHandoff(fromId) {
  const from = actors[fromId];
  const toId = HANDOFF_NEXT[fromId];
  const to = actors[toId];
  if (!from || !to) return false;
  if (from.mode !== "idle" || to.mode !== "idle") return false;
  if (Object.values(actors).some((a) => a !== from && a !== to && a.mode !== "idle")) return false;
  const path = (from.handoffPaths && from.handoffPaths[toId]) || [];
  if (path.length < 2) return false;
  const lines = HANDOFF_LINES[fromId] || { say: "做好了，交給你！", hear: "收到！" };
  from.handoff = true;
  from.handoffTarget = toId;
  from.handoffPath = path.map((v) => v.clone());
  from.standing = true;
  from.rise = 0;
  beginRoute(from, from.handoffPath.map((v) => v.clone()), "rise");
  showBubble(from, lines.say);
  talk(from, 3);
  from._handoffHear = lines.hear;
  return true;
}

function updateHandoff(dt) {
  for (const actor of Object.values(actors)) {
    if (actor.handoff && actor.mode === "visit" && actor._handoffHear && actor.visitLeft > HANDOFF_VISIT - 0.2) {
      const to = actors[actor.handoffTarget];
      if (to) {
        showBubble(to, actor._handoffHear);
        talk(to, 3);
      }
      actor._handoffHear = null;
    }
  }
  if (!handoffStarted || !handoffAuto) return;
  if (officeBusy()) return;
  handoffCool -= dt;
  if (handoffCool <= 0) {
    const id = HANDOFF_CYCLE[handoffTurn % HANDOFF_CYCLE.length];
    if (startHandoff(id)) {
      handoffTurn += 1;
      handoffCool = 16;
    } else {
      handoffCool = 4;
    }
  }
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let press = null;

function pickAt(ev) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, town.camera);
  const hits = raycaster.intersectObjects(town.pickables, true);
  for (const hit of hits) {
    if (!hit.object.visible) continue; // 藏起來的全身圖不算
    let o = hit.object;
    while (o) {
      if (o.userData && o.userData.pick) return o.userData.pick;
      o = o.parent;
    }
  }
  return null;
}

canvas.addEventListener(
  "pointerdown",
  (ev) => {
    press = { x: ev.clientX, y: ev.clientY };
  },
  true
);
canvas.addEventListener(
  "pointerup",
  (ev) => {
    if (!press || ui.overlay.hidden === false) {
      press = null;
      return;
    }
    const dx = ev.clientX - press.x;
    const dy = ev.clientY - press.y;
    press = null;
    if (dx * dx + dy * dy > 100) return;
    const id = pickAt(ev);
    if (id) openCard(id);
  },
  true
);
canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
// 點兩下（滑鼠、觸控板或手指）回到原本的角度
let lastTap = 0;
canvas.addEventListener("dblclick", () => town.resetView());
canvas.addEventListener("pointerup", (ev) => {
  if (ev.pointerType !== "touch") return;
  const now = performance.now();
  if (now - lastTap < 320) {
    town.resetView();
    lastTap = 0;
  } else lastTap = now;
});

function syncSettings() {
  ui.muteToggle.setAttribute("aria-pressed", audio.state.muted ? "true" : "false");
  ui.muteToggle.textContent = audio.state.muted ? "聲音：關" : "聲音：開";
  ui.grokLoud.setAttribute("aria-pressed", audio.state.grokLoud ? "true" : "false");
  ui.grokLoud.textContent = audio.state.grokLoud ? "執行長音效：大聲" : "執行長音效：一般";
}

ui.muteToggle.addEventListener("click", () => {
  audio.state.muted = !audio.state.muted;
  audio.persist();
  syncSettings();
});
ui.grokLoud.addEventListener("click", () => {
  audio.state.grokLoud = !audio.state.grokLoud;
  audio.persist();
  syncSettings();
  if (audio.state.unlocked) audio.playCharacter("grok");
});
ui.settingsBtn.addEventListener("click", () => {
  ui.settings.hidden = !ui.settings.hidden;
  if (!ui.settings.hidden) ui.notifyPanel.hidden = true;
});
ui.bell.addEventListener("click", () => {
  ui.notifyPanel.hidden = !ui.notifyPanel.hidden;
  if (!ui.notifyPanel.hidden) ui.settings.hidden = true;
});
ui.notifyClear.addEventListener("click", () => {
  notifications = [];
  renderNotes();
  ui.bell.classList.remove("priority-flash");
});
ui.demo.addEventListener("click", () => {
  notify("douhua", "豆花：小蛋糕出爐了，要不要帶到山上小屋？");
  notify("tiesuan", "鐵算盤：本月收支表整理好了，請總裁有空看一下。");
  ui.notifyPanel.hidden = false;
  ui.settings.hidden = true;
});
ui.cardClose.addEventListener("click", () => {
  ui.card.hidden = true;
  openId = null;
});

function setupSpeech() {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) return false;
  try {
    recognizer = new Ctor();
  } catch {
    recognizer = null;
    return false;
  }
  recognizer.lang = "zh-TW";
  recognizer.interimResults = true;
  recognizer.continuous = false;
  recognizer.maxAlternatives = 1;
  recognizer.onresult = (event) => {
    let finalText = "";
    let interim = "";
    for (const result of event.results) {
      const bit = result[0]?.transcript || "";
      if (result.isFinal) finalText += bit;
      else interim += bit;
    }
    if (interim) {
      ui.heard.textContent = interim;
      town.presidentTalk(1.2);
    }
    if (finalText.trim()) handleTranscript(finalText);
  };
  recognizer.onerror = (event) => {
    listening = false;
    town.setPresidentListening(false);
    ui.mic.classList.remove("is-live");
    ui.mic.setAttribute("aria-pressed", "false");
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      showToast("麥克風無法使用，改用文字。");
      revealText();
    }
  };
  recognizer.onend = () => {
    listening = false;
    town.setPresidentListening(false);
    ui.mic.classList.remove("is-live");
    ui.mic.setAttribute("aria-pressed", "false");
  };
  return true;
}

function revealText() {
  ui.sayForm.hidden = false;
  ui.speechNote.hidden = false;
}

const speechOk = setupSpeech();
if (!speechOk) {
  ui.mic.hidden = true;
  ui.useText.hidden = true;
  revealText();
  ui.speechNote.textContent = "這台裝置沒有語音辨識，改用文字告訴辦公室。";
} else {
  ui.useText.hidden = false;
  ui.useText.addEventListener("click", () => {
    ui.sayForm.hidden = !ui.sayForm.hidden;
    if (!ui.sayForm.hidden) ui.sayText.focus();
  });
}

ui.mic.addEventListener("click", () => {
  if (!recognizer) return;
  if (listening) {
    recognizer.stop();
    return;
  }
  try {
    ui.heard.textContent = "正在聽……";
    recognizer.start();
    listening = true;
    town.setPresidentListening(true);
    ui.mic.classList.add("is-live");
    ui.mic.setAttribute("aria-pressed", "true");
  } catch {
    showToast("語音暫時無法啟動，改用文字。");
    revealText();
  }
});

ui.sayForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const text = ui.sayText.value.trim();
  if (!text) return;
  handleTranscript(text);
  ui.sayText.value = "";
});

ui.startBtn.addEventListener("click", async () => {
  ui.startBtn.disabled = true;
  try {
    await audio.unlock();
  } catch {
    showToast("聲音沒有準備好，辦公室仍可參觀。");
  }
  ui.overlay.hidden = true;
  ui.hud.hidden = false;
  document.getElementById("dock").hidden = false;
  ui.startBtn.disabled = false;
  showNotesIfAny();
  startGuests();
  handoffStarted = true;
  handoffCool = 10;
});

syncSettings();
renderNotes();

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  town.controls.update();
  updateActors(dt, t);
  updateHandoff(dt);
  town.updateDecor(t);
  town.renderer.render(town.scene, town.camera);
  town.labelLayer.render(town.scene, town.camera);
}
town.renderer.setAnimationLoop(loop);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    town.renderer.setAnimationLoop(null);
  } else {
    last = performance.now();
    town.renderer.setAnimationLoop(loop);
  }
});
window.addEventListener("resize", () => town.resize());

window.notify = notify;
window.CAMIA = {
  get ready() {
    return ready;
  },
  notify,
  mode: (id) => actors[id]?.mode || null,
  project: (id) => town.project(id),
  lastPlayed: audio.state.lastPlayed,
  summon: handleTranscript,
  characters: CHARACTERS.map((c) => c.id),
  guests: () => [...guests.values()].map((g) => ({ name: g.info.name, phase: g.phase, seat: g.seat })),
  visitors: () => pendingVisitors.slice(),
  setVisitors: (list) => applyVisitors(list),
  presidentTalking: () => !!town.president.talking,
  talking: (id) => !!actors[id]?.talking,
  call: (id) => callPartner(id),
  dismiss: (id) => dismiss(id),
  openCard: (id) => openCard(id),
  handoff: (fromId) => startHandoff(fromId || "jianjian"),
  setHandoffAuto: (on) => {
    handoffAuto = !!on;
  },
  shorts: () => town.shorts?.state || null,
  // 示範：依序呼叫各位夥伴，每位在總裁桌前停幾秒再回去
  async demoSummon(gapMs = 9000) {
    for (const c of CHARACTERS) {
      callPartner(c.id);
      await new Promise((r) => setTimeout(r, gapMs));
    }
  },
  pos: (id) => {
    const a = actors[id];
    return a ? { x: +a.group.position.x.toFixed(2), y: +a.group.position.y.toFixed(2), z: +a.group.position.z.toFixed(2), full: !!a.fullPlane?.visible, rise: +a.rise.toFixed(2) } : null;
  },
  // 只給檢查用：現在顯示哪一張圖（a＝原圖、b＝只改嘴巴的那張）
  frame(id) {
    const s = id === "president" ? town.president : actors[id];
    if (!s) return null;
    return s.material.map === s.texB ? "b" : "a";
  },
  // 只給截圖用：把某人固定在 a 或 b 圖（null＝恢復正常）
  holdFrame(id, f) {
    const s = id === "president" ? town.president : actors[id];
    if (s) s.force = f || null;
  },
  resetView: () => town.resetView(),
  // 只給檢查截圖用：把鏡頭靠近某個位置
  focus(x, y, z, cx, cy, cz) {
    town.controls.minDistance = 1;
    town.controls.maxPolarAngle = 1.5;
    town.camera.position.set(cx, cy, cz);
    town.controls.target.set(x, y, z);
    town.controls.update();
  },
  debugPick(x, y) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((x - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((y - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, town.camera);
    const hits = raycaster.intersectObjects(town.pickables, true).filter((h) => h.object.visible);
    let id = null;
    if (hits[0]) {
      let o = hits[0].object;
      while (o) {
        if (o.userData && o.userData.pick) id = o.userData.pick;
        o = o.parent;
      }
    }
    return { ndc: { x: pointer.x, y: pointer.y }, hits: hits.length, id };
  },
};

// ---------- 可收合的對話框／看板（預設縮成小膠囊，點一下展開，再點一下或點別處收起） ----------
function makeCollapsible(el, name, opts = {}) {
  el.classList.add("cb", "is-collapsed");
  if (opts.kind) el.classList.add("cb-" + opts.kind);
  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "cb-pill";
  pill.setAttribute("aria-expanded", "false");
  const nm = document.createElement("span");
  nm.className = "cb-name";
  const ic = document.createElement("span");
  ic.className = "cb-icon";
  ic.setAttribute("aria-hidden", "true");
  ic.textContent = "💬";
  pill.append(nm, ic);
  el.prepend(pill);
  const front = el.parentElement && el.parentElement.classList.contains("board-anchor") ? el.parentElement : el;
  const api = {
    el,
    keepOthers: !!opts.keepOthers,
    setName(t) {
      nm.textContent = t || "";
      pill.setAttribute("aria-label", (t || "") + "：展開訊息");
    },
    set(open) {
      el.classList.toggle("is-collapsed", !open);
      pill.setAttribute("aria-expanded", open ? "true" : "false");
      front.classList.toggle("cb-front", !!open);
    },
    isOpen: () => !el.classList.contains("is-collapsed"),
  };
  api.setName(name);
  pill.addEventListener("click", (ev) => {
    ev.stopPropagation();
    for (const c of collapsibles) if (c !== api && !c.keepOthers) c.set(false);
    api.set(true);
  });
  // 展開時再點一下（不是點按鈕）就收起
  el.addEventListener("click", (ev) => {
    if (!api.isOpen() || ev.target.closest(".cb-pill")) return;
    if (ev.target.closest("button, a, input, select, textarea, [role=button]")) return;
    api.set(false);
  });
  collapsibles.push(api);
  return api;
}
const collapsibles = [];
// 文字放到 .cb-body 裡，膠囊才不會被 textContent 洗掉
function wrapBody(el) {
  const body = document.createElement("div");
  body.className = "cb-body";
  while (el.firstChild) body.appendChild(el.firstChild);
  el.appendChild(body);
}
for (const meta of CHARACTERS) {
  const board = town.houses[meta.id]?.userData.board;
  if (board) makeCollapsible(board, meta.name, { kind: "board" });
  const a = actors[meta.id];
  if (a?.bubbleEl) {
    wrapBody(a.bubbleEl);
    makeCollapsible(a.bubbleEl, meta.name, { kind: "speech" });
  }
}
if (town.president?.bubbleEl) {
  wrapBody(town.president.bubbleEl);
  makeCollapsible(town.president.bubbleEl, "總裁", { kind: "speech" });
}
if (town.sofaBoard) makeCollapsible(town.sofaBoard, "訪客沙發", { kind: "board" });
if (ui.skillsPanel) {
  const skillsCb = makeCollapsible(ui.skillsPanel, "每日小技能進度表", { kind: "live", keepOthers: true });
  const icon = skillsCb.el.querySelector(".cb-icon");
  if (icon) icon.textContent = "📒";
}
if (ui.browserPanel) {
  const browserCb = makeCollapsible(ui.browserPanel, "瀏覽器任務即時進度", { kind: "live", keepOthers: true });
  const icon = browserCb.el.querySelector(".cb-icon");
  if (icon) icon.textContent = "🖥";
}
const cardCb = makeCollapsible(ui.card, "", { kind: "card" });
// 點畫面其他地方（輕點，不是拖曳）就把展開的都收起來
let cbPress = null;
document.addEventListener("pointerdown", (ev) => (cbPress = { x: ev.clientX, y: ev.clientY }), true);
document.addEventListener(
  "pointerup",
  (ev) => {
    const p = cbPress;
    cbPress = null;
    if (!p) return;
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    if (dx * dx + dy * dy > 100) return;
    const inside = ev.target.closest && ev.target.closest(".cb");
    for (const c of collapsibles) if (c.isOpen() && c.el !== inside) c.set(false);
  },
  true
);
window.CAMIA.bubbles = {
  expand(i) {
    const c = typeof i === "number" ? collapsibles[i] : collapsibles.find((x) => x.el === i);
    if (c) c.set(true);
  },
  expandBoards() {
    for (const c of collapsibles) if (c.el.classList.contains("cb-board")) c.set(true);
  },
  collapseAll() {
    for (const c of collapsibles) c.set(false);
  },
  state: () => collapsibles.map((c) => ({ kind: [...c.el.classList].find((k) => k.startsWith("cb-")), name: c.el.querySelector(".cb-name")?.textContent, open: c.isOpen() })),
};

let ready = false;
loadTasks().finally(() => {
  ready = true;
  ui.startBtn.disabled = false;
  ui.startBtn.textContent = "點一下開始";
});

const STAGE_CLASS = {
  已完成: "is-done",
  等打碼: "is-wait",
  等定價: "is-wait",
  製作中: "is-work",
  未確認: "is-unknown",
};

function showLiveLoading(el) {
  if (!el) return;
  el.replaceChildren();
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = "資料讀取中";
  el.append(p);
}

function stageClass(stage) {
  return STAGE_CLASS[String(stage || "").trim()] || "is-unknown";
}

function renderSkills(data) {
  const el = ui.skillsBody;
  if (!el) return;
  el.replaceChildren();
  const updated = document.createElement("p");
  updated.className = "live-meta";
  updated.textContent = data.updated ? "更新 " + data.updated : "";
  const next = document.createElement("p");
  next.className = "live-next";
  next.textContent = "下一個最接近能賣的：" + (data.next_to_sell || "……");
  el.append(updated, next);
  const skills = Array.isArray(data.skills) ? data.skills : [];
  for (const skill of skills) {
    const row = document.createElement("article");
    row.className = "skill-row";
    const head = document.createElement("div");
    head.className = "skill-head";
    const day = document.createElement("span");
    day.className = "skill-day";
    day.textContent = "第" + (skill.day ?? "?") + "天";
    const title = document.createElement("strong");
    title.className = "skill-title";
    title.textContent = skill.title || "";
    const chip = document.createElement("span");
    chip.className = "stage-chip " + stageClass(skill.stage);
    chip.textContent = skill.stage || "未確認";
    head.append(day, title, chip);
    if (skill.ready_to_sell) {
      const badge = document.createElement("span");
      badge.className = "sell-badge";
      badge.textContent = "可以賣了";
      head.append(badge);
    }
    const note = document.createElement("p");
    note.className = "skill-note";
    note.textContent = skill.note || "";
    row.append(head, note);
    el.append(row);
  }
}

function renderBrowser(data) {
  const el = ui.browserBody;
  if (!el) return;
  el.replaceChildren();
  if (data.needs_approval) {
    const banner = document.createElement("p");
    banner.className = "approval-banner";
    banner.textContent = "需要總裁按允許：" + (data.approval_note || "");
    el.append(banner);
  }
  const title = document.createElement("p");
  title.className = "browser-title";
  title.textContent = data.title || "";
  el.append(title);
  if (data.active) {
    const list = document.createElement("ol");
    list.className = "step-list";
    for (const step of data.steps || []) {
      const state = step.state === "done" || step.state === "doing" ? step.state : "todo";
      const li = document.createElement("li");
      li.className = "step step-" + state;
      const mark = document.createElement("span");
      mark.className = "step-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = state === "done" ? "✓" : state === "doing" ? "▶" : "○";
      const text = document.createElement("span");
      text.textContent = step.text || "";
      li.append(mark, text);
      list.append(li);
    }
    el.append(list);
  } else {
    const done = data.last_done || {};
    const doneTitle = document.createElement("p");
    doneTitle.className = "last-done-title";
    doneTitle.textContent = done.title || "";
    const result = document.createElement("p");
    result.className = "last-done-result";
    result.textContent = done.result || "";
    el.append(doneTitle, result);
  }
  if (data.updated) {
    const updated = document.createElement("p");
    updated.className = "live-meta";
    updated.textContent = "更新 " + data.updated;
    el.append(updated);
  }
}

async function loadLiveJson(file) {
  const url = new URL(file, rootUrl);
  url.searchParams.set("v", String(Date.now()));
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(file);
  return res.json();
}

function applyShorts(data) {
  if (town.setShortsState) town.setShortsState(data);
}

function loadLiveBoards() {
  loadLiveJson("skills_progress.json").then(renderSkills).catch(() => showLiveLoading(ui.skillsBody));
  loadLiveJson("browser_task.json").then(renderBrowser).catch(() => showLiveLoading(ui.browserBody));
  loadLiveJson("shorts_today.json").then(applyShorts).catch(() => {});
}

const refreshMs = Number(config.refreshMs) || 60000;
setInterval(loadTasks, refreshMs);
loadLiveBoards();
setInterval(loadLiveBoards, refreshMs);
