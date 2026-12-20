const STORAGE_KEY = "trytolife_state_v3";

const ZONES = {
  village: { name: "Forest Village", x: 0, y: 0, sellMult: 1.0 },
  caves: { name: "Mining Caves", x: -480, y: 220, sellMult: 1.2 },
  city: { name: "US Metro City", x: 420, y: 320, sellMult: 1.65 }
};

const DEFAULT_STATE = {
  lang: "ar",
  hp: 100,
  thirst: 100,
  oxygen: 100,
  energy: 100,
  xp: 0,
  level: 1,
  maxLevel: 999,
  weight: 0,
  cash: 150,
  job: "Courier",
  hiredNpc: 0,
  zone: "Forest Village",
  weather: "Clear",
  timeMinutes: 8 * 60,
  x: 0,
  y: 0,
  resources: { wood: 3, ore: 2, kits: 1, filters: 1 },
  net: { ip: "", port: "7777", room: "RASAKU-1", status: "Offline" }
};

function cloneState(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneState(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const base = cloneState(DEFAULT_STATE);
    return {
      ...base,
      ...parsed,
      resources: { ...base.resources, ...(parsed.resources || {}) },
      net: { ...base.net, ...(parsed.net || {}) }
    };
  } catch {
    return cloneState(DEFAULT_STATE);
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function resetState() {
  const fresh = cloneState(DEFAULT_STATE);
  saveState(fresh);
  return fresh;
}

function xpNeededForLevel(level) {
  return Math.round(100 + (level - 1) * 25);
}

function detectZone(state) {
  const dVillage = Math.hypot(state.x - ZONES.village.x, state.y - ZONES.village.y);
  const dCaves = Math.hypot(state.x - ZONES.caves.x, state.y - ZONES.caves.y);
  const dCity = Math.hypot(state.x - ZONES.city.x, state.y - ZONES.city.y);

  if (dCity < 260 && state.level >= 15) return ZONES.city;
  if (dCaves < 260 && state.level >= 5) return ZONES.caves;
  if (state.level >= 25 && dCity < 380) return ZONES.city;
  if (state.level >= 8 && dCaves < 340) return ZONES.caves;
  return ZONES.village;
}

function gainXp(state, amount, weightDelta = 0) {
  state.xp += Math.max(0, amount);
  state.weight = Number(clamp(state.weight + weightDelta, 0, 260).toFixed(1));

  while (state.level < state.maxLevel) {
    const need = xpNeededForLevel(state.level);
    if (state.xp < need) break;
    state.xp -= need;
    state.level += 1;
    state.hp = Math.min(100, state.hp + 10);
  }

  state.zone = detectZone(state).name;
  return state;
}

function tickSurvival(state, minutes = 5) {
  state.timeMinutes = (state.timeMinutes + minutes) % (24 * 60);

  if (Math.random() < 0.08) {
    const roll = Math.random();
    state.weather = roll < 0.62 ? "Clear" : roll < 0.86 ? "Fog" : "Rain";
  }

  const npcBonus = (state.hiredNpc || 0) * 0.14;
  const weatherMult = state.weather === "Rain" ? 1.2 : 1.0;

  state.thirst = Number(clamp(state.thirst - 0.55 * weatherMult * (minutes / 5), 0, 100).toFixed(1));
  state.oxygen = Number(clamp(state.oxygen - 0.25 * (minutes / 5), 0, 100).toFixed(1));
  state.energy = Number(clamp(state.energy - Math.max(0.1, 0.45 - npcBonus) * (minutes / 5), 0, 100).toFixed(1));

  if (state.thirst <= 0 || state.oxygen <= 0) {
    state.hp = Number(clamp(state.hp - 3.5, 0, 100).toFixed(1));
  } else if (state.energy > 65 && state.hp < 100) {
    state.hp = Number(clamp(state.hp + 0.5, 0, 100).toFixed(1));
  }

  if (state.hp <= 0) {
    state.hp = 100;
    state.thirst = 80;
    state.oxygen = 90;
    state.energy = 75;
    state.x = 0;
    state.y = 0;
    state.zone = ZONES.village.name;
    state.cash = Math.max(0, state.cash - 25);
    state.respawned = true;
  } else {
    state.respawned = false;
  }
  return state;
}
