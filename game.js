const state = {
  day: 1,
  servedToday: 0,
  money: 500,
  rep: 5,
  level: 1,
  totalQ: 0,
  correctQ: 0,
  showHint: true,
  muted: false,
  selectedSoup: null,
  selectedToppings: [],
  currentOrder: null,
  customerIdx: 0,
  wodIdx: 0,
  logs: []
};

let audioCtx = null;
let steamParticles = Array.from({ length: 14 }, () => ({
  x: 240 + Math.random() * 140,
  y: 150 + Math.random() * 50,
  r: 4 + Math.random() * 6,
  speed: 0.4 + Math.random() * 0.5
}));

// --- 音效與日語 TTS ---
function playBeep(freq = 523.25, duration = 0.12) {
  if (state.muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

function speakJP(text) {
  if (state.muted || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = 0.92;
  window.speechSynthesis.speak(u);
}

// --- 產生點餐題目 ---
function generateOrder() {
  const soups = VOCAB_DATA.filter(v => v[6] === "soup");
  const toppings = VOCAB_DATA.filter(v => v[6] === "topping");

  const soup = soups[Math.floor(Math.random() * soups.length)];
  const shuffledTop = [...toppings].sort(() => Math.random() - 0.5);
  const topCount = state.level >= 2 ? 2 : 1;
  const chosenTops = shuffledTop.slice(0, topCount);

  state.customerIdx = Math.floor(Math.random() * CUSTOMERS.length);
  const items = [soup, ...chosenTops];
  const jpPhrase = items.map(i => i[1]).join(" と ") + " を ください！";
  const zhPhrase = "中文提示：請給我「" + items.map(i => i[3]).join(" ＋ ") + "」！";

  state.currentOrder = {
    soupId: soup[0],
    toppingIds: chosenTops.map(t => t[0]),
    jpPhrase,
    zhPhrase
  };

  state.selectedSoup = null;
  state.selectedToppings = [];
  updateUI();
  speakJP(jpPhrase);
}

// --- 渲染食材櫃與畫面 ---
function renderShelves() {
  const soupGrid = document.getElementById("soupGrid");
  const toppingGrid = document.getElementById("toppingGrid");
  soupGrid.innerHTML = "";
  toppingGrid.innerHTML = "";

  VOCAB_DATA.forEach(item => {
    const [id, kana, kanji, zh, , , cat] = item;
    const card = document.createElement("div");
    card.className = "ing-card";
    card.innerHTML = `
      <div>
        <div class="ing-kana">${kana}</div>
        <div class="ing-sub">${state.showHint ? `${kanji}｜${zh}` : "（提示已隱藏）"}</div>
      </div>
      <button class="tts-btn" title="聽發音">🔊</button>
    `;

    card.querySelector(".tts-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      speakJP(kana);
    });

    card.addEventListener("click", () => {
      playBeep(cat === "soup" ? 440 : 587.33);
      speakJP(kana);
      if (cat === "soup") {
        state.selectedSoup = id;
      } else if (!state.selectedToppings.includes(id)) {
        state.selectedToppings.push(id);
      }
      updateUI();
    });

    (cat === "soup" ? soupGrid : toppingGrid).appendChild(card);
  });
}

function updateUI() {
  document.getElementById("statDay").textContent = state.day;
  document.getElementById("statMoney").textContent = state.money;
  document.getElementById("statRep").textContent = state.rep;
  const acc = state.totalQ === 0 ? 0 : Math.round((state.correctQ / state.totalQ) * 100);
  document.getElementById("statAcc").textContent = `${acc}%`;
  document.getElementById("statCount").textContent = `${state.correctQ}/${state.totalQ}`;
  document.getElementById("shopLevel").textContent = state.level;
  document.getElementById("upgradeCost").textContent = state.level * 600;

  const wod = VOCAB_DATA[state.wodIdx % VOCAB_DATA.length];
  document.getElementById("wodText").textContent = `${wod[1]}（${wod[2]}）－ ${wod[3]}`;

  const cust = CUSTOMERS[state.customerIdx];
  document.getElementById("customerTitle").textContent = `👤 ${cust.name} 點餐中：`;
  document.getElementById("orderJp").textContent = state.currentOrder.jpPhrase;
  const hintEl = document.getElementById("orderHint");
  hintEl.textContent = state.showHint ? state.currentOrder.zhPhrase : "🙈 新手提示已關閉（純聽力與假名挑戰）";

  const tagsEl = document.getElementById("bowlTags");
  tagsEl.innerHTML = "";
  const chosenIds = [state.selectedSoup, ...state.selectedToppings].filter(Boolean);
  if (chosenIds.length === 0) {
    tagsEl.innerHTML = `<span style="font-size:0.82rem; color:var(--muted);">（空碗，請先選湯底與配料）</span>`;
  } else {
    chosenIds.forEach(id => {
      const v = VOCAB_DATA.find(x => x[0] === id);
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = `${v[1]} (${v[2]})`;
      tagsEl.appendChild(span);
    });
  }
  renderShelves();
}

// --- 端出拉麵與判定 ---
function serveRamen() {
  const fb = document.getElementById("feedbackBox");
  if (!state.selectedSoup) {
    fb.className = "feedback bad";
    fb.textContent = "⚠️ 還沒加入湯底（スープ）喔！";
    playBeep(220, 0.2);
    return;
  }

  const reqTops = [...state.currentOrder.toppingIds].sort().join(",");
  const curTops = [...state.selectedToppings].sort().join(",");
  const isCorrect = state.selectedSoup === state.currentOrder.soupId && reqTops === curTops;

  state.totalQ += 1;
  const nowStr = new Date().toLocaleTimeString("zh-TW", { hour12: false });

  if (isCorrect) {
    state.correctQ += 1;
    const reward = 200 + state.level * 100;
    state.money += reward;
    fb.className = "feedback ok";
    fb.textContent = `🎉 正解（せいかい）！客人很滿意，獲得 +${reward} 円！`;
    playBeep(659.25, 0.12);
    setTimeout(() => playBeep(880, 0.18), 110);
    speakJP("おいしい！ありがとう！");
  } else {
    state.rep = Math.max(1, state.rep - 1);
    fb.className = "feedback bad";
    fb.textContent = `💦 残念（ざんねん）！送錯餐點了，評判下降 1 星。`;
    playBeep(196, 0.25);
    speakJP("あれ、ちがいますよ。");
  }

  state.logs.unshift({
    time: nowStr,
    question: state.currentOrder.jpPhrase,
    result: isCorrect ? "正解" : "錯誤"
  });

  // 回報不記名學習事件給後端（若部署於 Render/Flask 環境）
  if (window.location.protocol.startsWith("http")) {
  fetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: state.currentOrder.jpPhrase, correct: isCorrect })
  }).catch(() => {});
}

  state.servedToday += 1;
  if (state.servedToday >= 4) {
    state.day += 1;
    state.servedToday = 0;
    state.wodIdx += 1;
  }

  updateUI();
  setTimeout(() => {
    fb.style.display = "none";
    generateOrder();
  }, 1500);
}

// --- Canvas 程式繪製屋台與拉麵 ---
function drawCanvas() {
  const canvas = document.getElementById("ramenCanvas");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);

  // 深夜背景與暖簾
  ctx.fillStyle = "#18110d";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#7f1d1d";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(20 + i * 132, 0, 124, 42);
  }
  ctx.fillStyle = "#f7efe5";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("ら ー め ん   屋 台", 210, 26);

  // 繪製客人
  const cust = CUSTOMERS[state.customerIdx];
  const cx = 120;
  const cy = 125 + Math.sin(Date.now() / 400) * 3;
  ctx.fillStyle = cust.shirt;
  ctx.beginPath();
  ctx.arc(cx, cy + 55, 42, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = "#f1c27d";
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛與眼鏡
  ctx.fillStyle = "#1c1410";
  ctx.fillRect(cx - 10, cy - 3, 4, 4);
  ctx.fillRect(cx + 6, cy - 3, 4, 4);
  if (cust.glasses) {
    ctx.strokeStyle = "#1c1410";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 15, cy - 7, 12, 10);
    ctx.strokeRect(cx + 3, cy - 7, 12, 10);
  }
  if (cust.hat) {
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(cx - 24, cy - 28, 48, 10);
  }

  // 木頭吧台
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(0, 180, w, 90);
  ctx.fillStyle = "#7a4e2d";
  ctx.fillRect(0, 180, w, 10);

  // 拉麵碗
  const bx = 340;
  const by = 185;
  ctx.fillStyle = "#2b2b2b";
  ctx.beginPath();
  ctx.ellipse(bx, by, 95, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx, by, 95, 0, Math.PI);
  ctx.fillStyle = "#9e2a2b";
  ctx.fill();

  // 湯底與麵條
  if (state.selectedSoup) {
    const soupInfo = VOCAB_DATA.find(v => v[0] === state.selectedSoup);
    ctx.fillStyle = soupInfo[7];
    ctx.beginPath();
    ctx.ellipse(bx, by, 84, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // 麵條波浪
    ctx.strokeStyle = "#f4d35e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = bx - 50; x <= bx + 50; x += 10) {
      ctx.lineTo(x, by + Math.sin(x * 0.3) * 5);
    }
    ctx.stroke();
  }

  // 繪製已選配料
  state.selectedToppings.forEach((tid, idx) => {
    const info = VOCAB_DATA.find(v => v[0] === tid);
    const ox = bx - 45 + idx * 28;
    const oy = by - 4 + (idx % 2) * 8;
    ctx.fillStyle = info[7];
    ctx.beginPath();
    ctx.arc(ox, oy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // 蒸氣粒子
  if (state.selectedSoup) {
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    steamParticles.forEach(p => {
      p.y -= p.speed;
      if (p.y < 75) p.y = 165;
      ctx.beginPath();
      ctx.arc(p.x + Math.sin(p.y * 0.08) * 6, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  requestAnimationFrame(drawCanvas);
}

// --- Modal 與存檔、匯出功能 ---
function openModal(id) { document.getElementById(id).classList.add("open"); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }

function renderVocabTable() {
  const tbody = document.getElementById("vocabTableBody");
  tbody.innerHTML = VOCAB_DATA.map(v => `
    <tr>
      <td><strong>${v[1]}</strong></td>
      <td>${v[2]}</td>
      <td>${v[3]}</td>
      <td>${v[4]}<br><span style="color:var(--muted);font-size:0.78rem;">${v[5]}</span></td>
      <td><button class="tts-btn" onclick="speakJP('${v[1]}')">🔊</button></td>
    </tr>
  `).join("");
}

function renderSlots() {
  const list = document.getElementById("slotList");
  list.innerHTML = "";
  for (let i = 1; i <= 3; i++) {
    const raw = localStorage.getItem(`yatai_slot_${i}`);
    const data = raw ? JSON.parse(raw) : null;
    const row = document.createElement("div");
    row.className = "slot-row";
    row.innerHTML = `
      <div>
        <strong>槽位 ${i}</strong>：
        ${data ? `第 ${data.day} 日｜${data.money} 円｜Lv.${data.level}（${data.savedAt}）` : "（空き・空）"}
      </div>
      <div style="display:flex; gap:6px;">
        <button class="primary" onclick="saveSlot(${i})">儲存</button>
        ${data ? `<button onclick="loadSlot(${i})">讀取</button>` : ""}
      </div>
    `;
    list.appendChild(row);
  }
}

window.saveSlot = function(slot) {
  const payload = {
    ...state,
    savedAt: new Date().toLocaleString("zh-TW", { hour12: false })
  };
  localStorage.setItem(`yatai_slot_${slot}`, JSON.stringify(payload));
  renderSlots();
  playBeep(784, 0.15);
};

window.loadSlot = function(slot) {
  const raw = localStorage.getItem(`yatai_slot_${slot}`);
  if (!raw) return;
  Object.assign(state, JSON.parse(raw));
  updateUI();
  closeModal("saveModal");
  playBeep(659, 0.15);
};

function renderLogs() {
  const acc = state.totalQ === 0 ? 0 : Math.round((state.correctQ / state.totalQ) * 100);
  document.getElementById("statsSummary").textContent =
    `累計作答：${state.totalQ} 題｜答對：${state.correctQ} 題｜正確率：${acc}%`;
  document.getElementById("logTableBody").innerHTML = state.logs.slice(0, 20).map(l => `
    <tr><td>${l.time}</td><td>${l.question}</td><td>${l.result}</td></tr>
  `).join("");
}

function exportCSV() {
  let csv = "\uFEFF時間,題目,結果\n";
  state.logs.forEach(l => {
    csv += `"${l.time}","${l.question}","${l.result}"\n`;
  });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "yatai_ramen_practice.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// --- 事件綁定 ---
document.getElementById("btnToggleHint").addEventListener("click", (e) => {
  state.showHint = !state.showHint;
  e.target.textContent = state.showHint ? "👁️ 新手提示：開" : "🙈 新手提示：關";
  updateUI();
});

document.getElementById("btnMute").addEventListener("click", (e) => {
  state.muted = !state.muted;
  e.target.textContent = state.muted ? "🔇 語音音效：關" : "🔊 語音音效：開";
});

document.getElementById("btnReplayOrder").addEventListener("click", () => speakJP(state.currentOrder.jpPhrase));
document.getElementById("btnWodSpeak").addEventListener("click", () => {
  const wod = VOCAB_DATA[state.wodIdx % VOCAB_DATA.length];
  speakJP(`${wod[1]}。${wod[4]}`);
});

document.getElementById("btnClearBowl").addEventListener("click", () => {
  state.selectedSoup = null;
  state.selectedToppings = [];
  updateUI();
});

document.getElementById("btnServe").addEventListener("click", serveRamen);

document.getElementById("btnUpgrade").addEventListener("click", () => {
  const cost = state.level * 600;
  if (state.money < cost) {
    alert(`資金不足！需要 ${cost} 円。多接幾組客人賺錢吧！`);
    return;
  }
  state.money -= cost;
  state.level += 1;
  playBeep(880, 0.2);
  updateUI();
});

document.getElementById("btnVocab").addEventListener("click", () => { renderVocabTable(); openModal("vocabModal"); });
document.getElementById("btnSaveModal").addEventListener("click", () => { renderSlots(); openModal("saveModal"); });
document.getElementById("btnStatsModal").addEventListener("click", () => { renderLogs(); openModal("statsModal"); });
document.getElementById("btnExportCsv").addEventListener("click", exportCSV);

// 啟動遊戲
generateOrder();
requestAnimationFrame(drawCanvas);