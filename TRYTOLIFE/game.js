const I18N = {
  ar: {
    mine: "تعدين",
    work: "عمل",
    craft: "صناعة",
    drink: "ماء/هواء",
    hire: "توظيف NPC",
    sell: "بيع موارد",
    mp: "أونلاين",
    langBtn: "EN",
    resetBtn: "إعادة",
    respawn: "تم إنعاشك في القرية (-25$)"
  },
  en: {
    mine: "Mine",
    work: "Work",
    craft: "Craft",
    drink: "Hydrate",
    hire: "Hire NPC",
    sell: "Sell Loot",
    mp: "MP",
    langBtn: "AR",
    resetBtn: "Reset",
    respawn: "Respawned at village (-$25)"
  }
};

const mountEl = document.getElementById("threeMount");
const statsEl = document.getElementById("stats");
const worldMetaEl = document.getElementById("worldMeta");
const toastEl = document.getElementById("toast");

const mpPanel = document.getElementById("mpPanel");
const mpIp = document.getElementById("mpIp");
const mpPort = document.getElementById("mpPort");
const mpRoom = document.getElementById("mpRoom");
const jobSelect = document.getElementById("jobSelect");

let state = loadState();
let toastTimer = null;
let camYaw = 0;
let camDist = 22;
let pointerDown = false;
let lastPointerX = 0;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

function formatClock(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(Math.floor(mins % 60)).padStart(2, "0");
  return `${h}:${m}`;
}

function applyLangUI() {
  const t = I18N[state.lang] || I18N.ar;
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  document.getElementById("btnMine").textContent = t.mine;
  document.getElementById("btnWork").textContent = t.work;
  document.getElementById("btnCraft").textContent = t.craft;
  document.getElementById("btnDrink").textContent = t.drink;
  document.getElementById("btnHire").textContent = t.hire;
  document.getElementById("btnSell").textContent = t.sell;
  document.getElementById("btnMp").textContent = t.mp;
  document.getElementById("btnLang").textContent = t.langBtn;
  document.getElementById("btnReset").textContent = t.resetBtn;
  jobSelect.value = state.job || "Courier";
}

const hasThree = typeof THREE !== "undefined";
let scene, camera, renderer, playerMesh, peerMesh, sunLight, ambientLight, npcGroup;

function addMarker(x, z, color) {
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 18, 10),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25 })
  );
  beacon.position.set(x, 9, z);
  scene.add(beacon);
}

function init3D() {
  if (!hasThree) {
    mountEl.innerHTML = "<div style='padding:16px;color:#94a3b8'>Three.js CDN unavailable — check internet for 3D render.</div>";
    return;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1626);
  scene.fog = new THREE.FogExp2(0x0b1626, 0.012);

  const w = mountEl.clientWidth || window.innerWidth;
  const h = mountEl.clientHeight || 360;

  camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 320);
  camera.position.set(0, 14, 22);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h);
  mountEl.innerHTML = "";
  mountEl.appendChild(renderer.domElement);

  ambientLight = new THREE.AmbientLight(0x94a3b8, 0.85);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  sunLight.position.set(25, 45, 20);
  scene.add(sunLight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ color: 0x1e3a2f, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new THREE.GridHelper(260, 65, 0x38bdf8, 0x1f2937);
  grid.position.y = 0.02;
  scene.add(grid);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x166534 });
  const hutMat = new THREE.MeshStandardMaterial({ color: 0xb45309 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155 });

  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2;
    const dist = 24 + (i % 4) * 11;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 3, 6), trunkMat);
    trunk.position.set(tx, 1.5, tz);
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6, 7), leafMat);
    crown.position.set(tx, 5.5, tz);
    scene.add(crown);
  }

  for (let i = 0; i < 6; i++) {
    const hut = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.2), hutMat);
    hut.position.set(-18 + i * 7, 1.6, -18);
    scene.add(hut);
  }

  for (let i = 0; i < 9; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
    rock.position.set(-38 + i * 4.5, 1.8, 18 + (i % 2) * 5);
    scene.add(rock);
  }

  for (let i = 0; i < 7; i++) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6.8, 18 + i * 4, 6.8), towerMat);
    tower.position.set(34 + (i % 2) * 10, 9 + i * 2, 26 - i * 5);
    scene.add(tower);
  }

  addMarker(0, 0, 0x22c55e);
  addMarker(-38.4, 17.6, 0xf59e0b);
  addMarker(33.6, 25.6, 0x38bdf8);

  playerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.8, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  playerMesh.position.set(0, 1.4, 0);
  scene.add(playerMesh);

  peerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 2.6, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x22c55e })
  );
  peerMesh.visible = false;
  scene.add(peerMesh);

  npcGroup = new THREE.Group();
  scene.add(npcGroup);

  renderer.domElement.addEventListener("pointerdown", (e) => {
    pointerDown = true;
    lastPointerX = e.clientX;
  });
  window.addEventListener("pointerup", () => { pointerDown = false; });
  window.addEventListener("pointermove", (e) => {
    if (!pointerDown) return;
    camYaw -= (e.clientX - lastPointerX) * 0.012;
    lastPointerX = e.clientX;
  });
}

function rebuildNpcs3D() {
  if (!hasThree || !npcGroup) return;
  while (npcGroup.children.length) npcGroup.remove(npcGroup.children[0]);
  const count = Math.min(state.hiredNpc || 0, 8);
  const npcMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), npcMat);
    npcGroup.add(mesh);
  }
}

function updateHud() {
  const need = xpNeededForLevel(state.level);
  const distCity = Math.round(Math.hypot(state.x - ZONES.city.x, state.y - ZONES.city.y));
  statsEl.textContent =
    `HP ${Math.round(state.hp)} | H2O ${Math.round(state.thirst)} | O2 ${Math.round(state.oxygen)} | LVL ${state.level}/${state.maxLevel} | XP ${state.xp}/${need} | W ${state.weight}kg | $${state.cash}`;
  worldMetaEl.textContent =
    `${state.zone} • ${state.job} • ${state.weather} • ${formatClock(state.timeMinutes)} • City:${distCity}m • NPC:${state.hiredNpc} • W:${state.resources.wood} O:${state.resources.ore} K:${state.resources.kits} F:${state.resources.filters} • ${state.net.status}`;
}

function sync3DState() {
  updateHud();
  if (!hasThree || !playerMesh) return;

  const px = (state.x || 0) * 0.08;
  const pz = (state.y || 0) * 0.08;
  playerMesh.position.set(px, 1.4, pz);

  const cx = px + Math.sin(camYaw) * camDist;
  const cz = pz + Math.cos(camYaw) * camDist;
  camera.position.lerp(new THREE.Vector3(cx, 13, cz), 0.16);
  camera.lookAt(px, 1.5, pz);

  const isNight = state.timeMinutes < 360 || state.timeMinutes > 1170;
  const fogHex = isNight ? 0x050912 : state.weather === "Fog" ? 0x334155 : 0x1b3652;
  scene.background.setHex(fogHex);
  scene.fog.color.setHex(fogHex);
  sunLight.intensity = isNight ? 0.25 : 1.35;
  ambientLight.intensity = isNight ? 0.35 : 0.85;

  const t = performance.now() * 0.002;
  npcGroup.children.forEach((m, idx) => {
    const a = t + (idx * Math.PI * 2) / Math.max(1, npcGroup.children.length);
    m.position.set(px + Math.cos(a) * 3.5, 1.2, pz + Math.sin(a) * 3.5);
  });
}

function animate3D() {
  if (!hasThree || !renderer) return;
  requestAnimationFrame(animate3D);
  sync3DState();
  renderer.render(scene, camera);
}

function move(dx, dy) {
  const heavyPenalty = state.weight > 120 ? 0.65 : 1.0;
  const jobSpeed = state.job === "Courier" ? 1.2 : 1.0;
  const step = 24 * heavyPenalty * jobSpeed;

  state.x = Math.max(-900, Math.min(900, state.x + dx * step));
  state.y = Math.max(-900, Math.min(900, state.y + dy * step));
  state.zone = detectZone(state).name;

  tickSurvival(state, 2);
  if (state.respawned) showToast((I18N[state.lang] || I18N.ar).respawn);
  AudioEngine.play(300, 0.04, "triangle");
  NetClient.sendPos(state);
  saveState(state);
  updateHud();
}

function doMine() {
  const bonusOre = state.job === "Miner" ? 1 : 0;
  state.resources.wood += 1;
  state.resources.ore += (Math.random() > 0.4 ? 1 : 0) + bonusOre;
  gainXp(state, 22, 0.7);
  tickSurvival(state, 8);
  AudioEngine.play(520, 0.09, "square");
  showToast("+XP / +Loot");
  saveState(state);
  updateHud();
}

function doWork() {
  const jobPay = state.job === "Courier" ? 45 : state.job === "Miner" ? 38 : 35;
  const pay = jobPay + state.hiredNpc * 10;
  state.cash += pay;
  gainXp(state, 32, 0.2);
  tickSurvival(state, 12);
  AudioEngine.play(660, 0.09, "sine");
  showToast(`+$${pay}`);
  saveState(state);
  updateHud();
}

function doCraft() {
  const woodCost = state.job === "Builder" ? 1 : 2;
  if (state.resources.wood >= woodCost && state.resources.ore >= 1) {
    state.resources.wood -= woodCost;
    state.resources.ore -= 1;
    state.resources.kits += 1;
    state.resources.filters += 1;
    gainXp(state, 38, 0.3);
    AudioEngine.play(740, 0.09, "triangle");
    showToast("Crafted Kit + Filter");
  } else {
    showToast(`Need ${woodCost} Wood + 1 Ore`);
    AudioEngine.play(190, 0.12, "sawtooth");
  }
  saveState(state);
  updateHud();
}

function doDrink() {
  if (state.resources.kits > 0) {
    state.resources.kits -= 1;
    state.hp = Math.min(100, state.hp + 25);
  }
  if (state.resources.filters > 0) {
    state.resources.filters -= 1;
    state.oxygen = Math.min(100, state.oxygen + 35);
  }
  state.thirst = Math.min(100, state.thirst + 40);
  state.energy = Math.min(100, state.energy + 20);
  AudioEngine.play(780, 0.07, "sine");
  saveState(state);
  updateHud();
}

function doSell() {
  const z = detectZone(state);
  const total = Math.round((state.resources.wood * 8 + state.resources.ore * 18) * z.sellMult);
  if (total <= 0) {
    showToast("No loot to sell");
    return;
  }
  state.resources.wood = 0;
  state.resources.ore = 0;
  state.weight = Math.max(0, Number((state.weight - 3.5).toFixed(1)));
  state.cash += total;
  gainXp(state, 20, 0);
  AudioEngine.play(840, 0.1, "sine");
  showToast(`Sold +$${total} (${z.name})`);
  saveState(state);
  updateHud();
}

function doHire() {
  const cost = 100;
  if (state.cash < cost) {
    showToast("Need $100");
    AudioEngine.play(180, 0.14, "sawtooth");
    return;
  }
  state.cash -= cost;
  state.hiredNpc += 1;
  rebuildNpcs3D();
  gainXp(state, 40, 0);
  AudioEngine.play(880, 0.12, "triangle");
  showToast("NPC Hired!");
  saveState(state);
  updateHud();
}

function bindUI() {
  document.querySelectorAll("[data-move]").forEach((btn) => {
    const [dx, dy] = btn.dataset.move.split(",").map(Number);
    btn.addEventListener("click", () => move(dx, dy));
  });
  document.getElementById("btnMine").addEventListener("click", doMine);
  document.getElementById("btnWork").addEventListener("click", doWork);
  document.getElementById("btnCraft").addEventListener("click", doCraft);
  document.getElementById("btnDrink").addEventListener("click", doDrink);
  document.getElementById("btnHire").addEventListener("click", doHire);
  document.getElementById("btnSell").addEventListener("click", doSell);

  jobSelect.addEventListener("change", () => {
    state.job = jobSelect.value;
    saveState(state);
    showToast(`Job: ${state.job}`);
    updateHud();
  });

  document.getElementById("btnMp").addEventListener("click", () => {
    mpIp.value = state.net.ip || "";
    mpPort.value = state.net.port || "7777";
    mpRoom.value = state.net.room || "RASAKU-1";
    mpPanel.hidden = false;
  });

  document.getElementById("mpCloseBtn").addEventListener("click", () => {
    mpPanel.hidden = true;
  });

  document.getElementById("mpConnectBtn").addEventListener("click", () => {
    state.net.ip = mpIp.value.trim();
    state.net.port = mpPort.value.trim() || "7777";
    state.net.room = mpRoom.value.trim() || "RASAKU-1";
    saveState(state);
    NetClient.connect(
      state.net.ip,
      state.net.port,
      state.net.room,
      (status) => {
        state.net.status = status;
        showToast(`MP: ${status}`);
        updateHud();
      },
      (peer) => {
        if (!peerMesh) return;
        peerMesh.position.set((peer.x || 0) * 0.08, 1.4, (peer.y || 0) * 0.08);
        peerMesh.visible = true;
      }
    );
    mpPanel.hidden = true;
  });

  document.getElementById("btnMute").addEventListener("click", (e) => {
    const muted = AudioEngine.toggleMute();
    e.currentTarget.textContent = muted ? "🔇" : "🔊";
  });

  document.getElementById("btnLang").addEventListener("click", () => {
    state.lang = state.lang === "ar" ? "en" : "ar";
    applyLangUI();
    saveState(state);
    updateHud();
  });

  document.getElementById("btnReset").addEventListener("click", () => {
    state = resetState();
    rebuildNpcs3D();
    applyLangUI();
    showToast("Reset v3");
    updateHud();
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

window.addEventListener("resize", () => {
  if (!hasThree || !renderer || !camera) return;
  const w = mountEl.clientWidth || window.innerWidth;
  const h = mountEl.clientHeight || 360;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

setInterval(() => {
  tickSurvival(state, 2);
  if (state.respawned) showToast((I18N[state.lang] || I18N.ar).respawn);
  saveState(state);
  updateHud();
}, 5000);

applyLangUI();
bindUI();
init3D();
rebuildNpcs3D();
updateHud();
animate3D();
