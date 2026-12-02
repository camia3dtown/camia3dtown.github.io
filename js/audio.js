const FILES = {
  grok: "soft_keyboard_notify.wav",
  grokLoud: "soft_keyboard_notify_loud.wav",
  tingyu: "tingyu_windchime.wav",
  fabao: "fabao_bell.wav",
  douhua: "douhua_marble.wav",
  tiesuan: "money_coin_drop_desk.wav",
  jianjian: "jianjian_clapper.wav",
  shanshan: "shanshan_sparkle.wav",
  wenwen: "wenwen_page.wav",
  doorbell: "doorbell_dingdong.wav",
};

const root = new URL("../", import.meta.url);

export function createAudio() {
  const state = {
    ctx: null,
    buffers: {},
    unlocked: false,
    muted: false,
    grokLoud: false,
    lastPlayed: [],
  };

  try {
    const saved = JSON.parse(localStorage.getItem("camia-audio") || "{}");
    state.muted = !!saved.muted;
    state.grokLoud = !!saved.grokLoud;
  } catch {
    /* private mode */
  }

  function persist() {
    try {
      localStorage.setItem(
        "camia-audio",
        JSON.stringify({ muted: state.muted, grokLoud: state.grokLoud })
      );
    } catch {
      /* ignore */
    }
  }

  async function loadAll() {
    await Promise.all(
      Object.entries(FILES).map(async ([key, file]) => {
        if (state.buffers[key]) return;
        const res = await fetch(new URL("assets/sounds/" + file + "?v=20261202p", root));
        if (!res.ok) throw new Error("無法讀取音效 " + file);
        const arr = await res.arrayBuffer();
        state.buffers[key] = await state.ctx.decodeAudioData(arr.slice(0));
      })
    );
  }

  async function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("這台裝置沒有音效功能");
    if (!state.ctx) state.ctx = new AC();
    const resume = state.ctx.resume();
    const silence = state.ctx.createBuffer(1, 8, state.ctx.sampleRate || 22050);
    const src = state.ctx.createBufferSource();
    src.buffer = silence;
    src.connect(state.ctx.destination);
    try {
      src.start();
    } catch {
      /* already started */
    }
    state.unlocked = true;
    await Promise.race([resume, new Promise((resolve) => setTimeout(resolve, 250))]);
    await Promise.race([
      loadAll(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("音效載入逾時")), 4000)),
    ]);
    state.ready = true;
  }

  function playKey(key) {
    if (!state.unlocked || state.muted) return;
    const buf = state.buffers[key];
    if (!buf || !state.ctx) return;
    const src = state.ctx.createBufferSource();
    src.buffer = buf;
    const gain = state.ctx.createGain();
    gain.gain.value = key === "grokLoud" ? 1 : 0.8;
    src.connect(gain);
    gain.connect(state.ctx.destination);
    src.start();
    state.lastPlayed.push(key);
  }

  function playCharacter(id) {
    const key = id === "grok" && state.grokLoud ? "grokLoud" : id;
    if (!FILES[key] && key !== "grokLoud") return;
    playKey(key);
  }

  return { state, unlock, playCharacter, playKey, persist };
}
