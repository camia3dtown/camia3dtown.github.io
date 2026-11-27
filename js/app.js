import * as THREE from "three";
import { createTown, CHARACTERS } from "./world.js";
import { createAudio } from "./audio.js";

const STATUS_LABEL = { ok: "順利", stuck: "卡住", overdue: "逾期" };
const NAME_RULES = [
  { id: "tiesuan", keys: ["鐵算盤", "铁算盘"] },
  { id: "tingyu", keys: ["聽語秘書", "聽語", "听语", "秘書", "秘书"] },
  { id: "fabao", keys: ["法寶", "法宝"] },
  { id: "douhua", keys: ["豆花"] },
  { id: "grok", keys: ["grok", "coo", "執行長", "执行长"] },
];

const byId = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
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
    if (!el) continue;
    const list = sortTasks(tasks[meta.id] || []);
    const pending = list.filter((t) => isPending(t.status));
    const shown = pending.length ? pending : list[0] ? [list[0]] : [];
    el.classList.toggle("is-pending", pending.length > 0);
    el.replaceChildren();
    if (!shown.length) {
      const item = document.createElement("div");
      item.className = "taskbar-item";
      const lamp = document.createElement("span");
      lamp.className = "lamp";
      const body = document.createElement("div");
      body.className = "taskbar-body";
      const text = document.createElement("div");
      text.className = "taskbar-text";
      text.textContent = "目前沒有任務";
      body.append(text);
      item.append(lamp, body);
      el.append(item);
      continue;
    }
    for (const task of shown) {
      const item = document.createElement("div");
      item.className = "taskbar-item";
      const lamp = document.createElement("span");
      lamp.className = "lamp " + task.status;
      const body = document.createElement("div");
      body.className = "taskbar-body";
      if (isPending(task.status)) {
        const tag = document.createElement("span");
        tag.className = "need-ceo";
        tag.textContent = "需要總裁";
        body.append(tag);
      }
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
      body.append(text, track);
      item.append(lamp, body);
      el.append(item);
    }
  }
}

function renderCard() {
  if (!openId || ui.card.hidden) return;
  fillCard(openId);
}

function fillCard(id) {
  if (id === "president") {
    ui.cardTitle.textContent = "總裁的山上小屋";
    ui.cardRole.textContent = "靠山";
    ui.cardList.innerHTML = "<p class='empty'>夥伴被叫到名字時，會沿著小路走到這裡。</p>";
    return;
  }
  const meta = byId[id];
  ui.cardTitle.textContent = meta.name;
  ui.cardRole.textContent = meta.sign;
  const list = sortTasks(tasks[id] || []);
  const notes = notifications.filter((n) => n.characterId === id);
  ui.cardList.replaceChildren();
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
  if (id !== "president") audio.playCharacter(id);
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
      const who = document.createElement("strong");
      who.textContent = meta ? meta.name : note.characterId;
      const body = document.createElement("p");
      body.textContent = note.text || "";
      if (priority) {
        const pill = document.createElement("span");
        pill.className = "pill";
        pill.textContent = "優先";
        li.append(pill, who, body);
      } else {
        li.append(who, body);
      }
      ui.notifyList.appendChild(li);
    }
  }
  const count = notifications.length;
  ui.badge.hidden = count === 0;
  ui.badge.textContent = count > 9 ? "9+" : String(count);
  showNotesIfAny();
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
  actor.bubbleEl.textContent = clean || "……";
  actor.bubble.visible = true;
}

function routeTo(actor) {
  const start = actor.group.position.clone();
  start.y = 0;
  return [start, ...actor.waypoints.map((v) => v.clone())];
}

function routeHome(actor) {
  const start = actor.group.position.clone();
  start.y = 0;
  const back = [...actor.waypoints].reverse().map((v) => v.clone());
  return [start, ...back, actor.home.clone()];
}

function beginRoute(actor, route, mode) {
  actor.mode = mode;
  actor.route = route;
  actor.routeIndex = 0;
  actor.routeAlong = 0;
}

function summon(id, text) {
  const actor = actors[id] || actors.grok;
  for (const other of Object.values(actors)) {
    if (other !== actor && (other.mode === "to" || other.mode === "visit")) {
      hideBubble(other);
      beginRoute(other, routeHome(other), "back");
    }
  }
  showBubble(actor, text);
  audio.playCharacter(actor.id);
  if (actor.mode === "visit") {
    actor.visitLeft = 5.6;
    return;
  }
  beginRoute(actor, routeTo(actor), "to");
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

function updateActors(dt, t) {
  for (const actor of Object.values(actors)) {
    if (actor.mode === "idle") {
      actor.wanderLeft -= dt;
      if (actor.wanderLeft <= 0) {
        actor.wanderLeft = 2.4 + Math.random() * 2.6;
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.08 + Math.random() * 0.28;
        actor.wanderTarget.set(actor.home.x + Math.cos(ang) * rad, 0, actor.home.z + Math.sin(ang) * rad);
      }
      stepTowards(actor, actor.wanderTarget, dt, 0.32);
      actor.group.rotation.y = dampAngle(actor.group.rotation.y, 0, dt, 3);
    } else if (actor.mode === "to" || actor.mode === "back") {
      const done = stepRoute(actor, dt, 1.45);
      if (done) {
        if (actor.mode === "to") {
          actor.mode = "visit";
          actor.visitLeft = 5.6;
          actor.moving = false;
        } else {
          actor.mode = "idle";
          actor.group.position.x = actor.home.x;
          actor.group.position.z = actor.home.z;
          actor.moving = false;
          hideBubble(actor);
        }
      }
    } else if (actor.mode === "visit") {
      actor.visitLeft -= dt;
      actor.moving = false;
      actor.group.rotation.y = dampAngle(actor.group.rotation.y, Math.PI, dt, 4);
      if (actor.visitLeft <= 0) beginRoute(actor, routeHome(actor), "back");
    }

    const walk = actor.moving;
    const swing = walk ? Math.sin(t * 8 + actor.phase) : Math.sin(t * 2 + actor.phase) * 0.12;
    const amp = walk ? 0.65 : 0.12;
    actor.parts.leftLeg.rotation.x = swing * amp;
    actor.parts.rightLeg.rotation.x = -swing * amp;
    actor.parts.leftArm.rotation.x = -swing * amp * 0.7;
    actor.parts.rightArm.rotation.x = swing * amp * 0.7;
    actor.parts.head.rotation.z = Math.sin(t * 1.4 + actor.phase) * 0.04;
    const bob = Math.sin(t * (walk ? 8 : 2.5) + actor.phase) * (walk ? 0.045 : 0.03);
    actor.group.position.y = 0.02 + bob;
    const blink = Math.sin(t * 0.65 + actor.phase * 2) > 0.97;
    for (const eye of actor.parts.eyes) eye.scale.y = blink ? 0.15 : 1;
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

function syncSettings() {
  ui.muteToggle.setAttribute("aria-pressed", audio.state.muted ? "true" : "false");
  ui.muteToggle.textContent = audio.state.muted ? "聲音：關" : "聲音：開";
  ui.grokLoud.setAttribute("aria-pressed", audio.state.grokLoud ? "true" : "false");
  ui.grokLoud.textContent = audio.state.grokLoud ? "Grok Bot 音效：大聲" : "Grok Bot 音效：一般";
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
  notify("tiesuan", "鐵算盤：camia2 帳戶有一筆款項，待總裁裁示。");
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
    if (interim) ui.heard.textContent = interim;
    if (finalText.trim()) handleTranscript(finalText);
  };
  recognizer.onerror = (event) => {
    listening = false;
    ui.mic.classList.remove("is-live");
    ui.mic.setAttribute("aria-pressed", "false");
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      showToast("麥克風無法使用，改用文字。");
      revealText();
    }
  };
  recognizer.onend = () => {
    listening = false;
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
  ui.speechNote.textContent = "這台裝置沒有語音辨識，改用文字告訴小鎮。";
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
    showToast("聲音沒有準備好，小鎮仍可參觀。");
  }
  ui.overlay.hidden = true;
  ui.hud.hidden = false;
  document.getElementById("dock").hidden = false;
  ui.startBtn.disabled = false;
  showNotesIfAny();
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
  debugPick(x, y) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((x - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((y - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, town.camera);
    const hits = raycaster.intersectObjects(town.pickables, true);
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

let ready = false;
loadTasks().finally(() => {
  ready = true;
  ui.startBtn.disabled = false;
  ui.startBtn.textContent = "點一下開始";
});

const refreshMs = Number(config.refreshMs) || 60000;
setInterval(loadTasks, refreshMs);
