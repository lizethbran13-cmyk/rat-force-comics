const KEY = "ratforce-redo-v1";

export const STARTING_POINTS = 40;
export const FINISH_REWARD = 15;
export const ARCADE_DAILY_CAP = 25;
export const DAILY_BONUS = 5;

function defaultState() {
  return {
    v: 1,
    points: STARTING_POINTS,
    ownedComics: [],
    items: {},
    finished: {},
    seen: {},
    resume: {},
    arcade: { date: "", earned: 0 },
    best: { cheese: 0, maze: 0, runner: 0, star: 0 },
    played: {},
    badges: {},
    streak: { last: "", count: 0 },
    login: "",
    suggestions: [],
  };
}

function sanitize(data) {
  const base = defaultState();
  if (!data || typeof data !== "object") return base;
  const points = Number(data.points);
  return {
    ...base,
    points: Number.isFinite(points) ? Math.max(0, Math.floor(points)) : base.points,
    ownedComics: Array.isArray(data.ownedComics) ? data.ownedComics.filter((id) => typeof id === "string") : [],
    items: data.items && typeof data.items === "object" ? data.items : {},
    finished: data.finished && typeof data.finished === "object" ? data.finished : {},
    seen: data.seen && typeof data.seen === "object" ? data.seen : {},
    resume: data.resume && typeof data.resume === "object" ? data.resume : {},
    arcade: data.arcade && typeof data.arcade === "object"
      ? {
          date: typeof data.arcade.date === "string" ? data.arcade.date : "",
          earned: Number.isFinite(Number(data.arcade.earned)) ? Math.max(0, Math.floor(Number(data.arcade.earned))) : 0,
        }
      : { date: "", earned: 0 },
    best: {
      cheese: num(data.best?.cheese),
      maze: num(data.best?.maze),
      runner: num(data.best?.runner),
      star: num(data.best?.star),
    },
    played: data.played && typeof data.played === "object" ? data.played : {},
    badges: data.badges && typeof data.badges === "object" ? data.badges : {},
    streak: data.streak && typeof data.streak === "object"
      ? { last: String(data.streak.last || ""), count: num(data.streak.count) }
      : { last: "", count: 0 },
    login: typeof data.login === "string" ? data.login : "",
    suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
  };
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return sanitize(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

let state = load();
const listeners = new Set();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or a full disk should not break reading */
  }
  for (const fn of listeners) fn(state);
}

export function todayStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function priceOf(comic) {
  if (!comic) return 0;
  if (Number(comic.issue) === 1) return 0;
  const n = Number(comic.price);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function canRead(comic) {
  if (!comic) return false;
  return priceOf(comic) === 0 || state.ownedComics.includes(comic.id);
}

export function ownsItem(id) {
  return Boolean(state.items[id]?.owned);
}

export function itemEquipped(id) {
  return Boolean(state.items[id]?.equipped);
}

export function buyComic(comic) {
  if (!comic) return { ok: false };
  if (canRead(comic)) return { ok: true, already: true };
  const price = priceOf(comic);
  if (state.points < price) return { ok: false, need: price - state.points };
  state.points -= price;
  state.ownedComics = [...state.ownedComics, comic.id];
  save();
  return { ok: true, price };
}

export function buyItem(id, price, siblingIds = []) {
  if (state.items[id]?.owned) return { ok: true, already: true };
  const cost = Math.max(0, Math.floor(Number(price) || 0));
  if (state.points < cost) return { ok: false, need: cost - state.points };
  state.points -= cost;
  for (const sib of siblingIds) {
    if (state.items[sib]) state.items[sib] = { ...state.items[sib], equipped: false };
  }
  state.items = { ...state.items, [id]: { owned: true, equipped: true } };
  grantBadge("collector", 5, "");
  save();
  return { ok: true, price: cost };
}

export function toggleEquip(id, siblingIds = []) {
  const current = state.items[id];
  if (!current?.owned) return;
  const next = !current.equipped;
  const items = { ...state.items };
  if (next) {
    for (const sib of siblingIds) {
      if (items[sib]) items[sib] = { ...items[sib], equipped: false };
    }
  }
  items[id] = { ...current, equipped: next };
  state.items = items;
  save();
}

function grantBadge(id, points, label) {
  if (state.badges[id]) return "";
  state.badges = { ...state.badges, [id]: true };
  state.points += points;
  return label;
}

function yesterdayStamp(date = new Date()) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return todayStamp(copy);
}

export function markPage(comicId, pageIndex, pageCount) {
  const seen = new Set(Array.isArray(state.seen[comicId]) ? state.seen[comicId] : []);
  seen.add(pageIndex);
  state.seen = { ...state.seen, [comicId]: [...seen] };
  state.resume = { ...state.resume, [comicId]: pageIndex };
  let reward = 0;
  const notes = [];
  const first = grantBadge("first-page", 5, "Badge: first page. +5 Redo Points.");
  if (first) notes.push(first);
  const today = todayStamp();
  if (state.streak.last !== today) {
    const count = state.streak.last === yesterdayStamp() ? state.streak.count + 1 : 1;
    state.streak = { last: today, count };
    const streak = count >= 3 ? grantBadge("streak-3", 10, "Badge: three-day reading streak. +10 Redo Points.") : "";
    if (streak) notes.push(streak);
  }
  if (seen.size >= pageCount && pageCount > 0 && !state.finished[comicId]) {
    state.finished = { ...state.finished, [comicId]: true };
    state.points += FINISH_REWARD;
    reward = FINISH_REWARD;
    const done = grantBadge("finisher", 0, "");
    if (done) notes.push(done);
  }
  save();
  return {
    reward,
    badge: notes.filter(Boolean).join(" "),
    streak: state.streak.count,
    finished: Boolean(state.finished[comicId]),
    seen: seen.size,
    total: pageCount,
  };
}

export function claimDaily() {
  const today = todayStamp();
  if (state.login === today) return 0;
  state.login = today;
  state.points += DAILY_BONUS;
  save();
  return DAILY_BONUS;
}

export function recordArcade(game, gameScore, redoPoints) {
  const date = todayStamp();
  if (state.arcade.date !== date) state.arcade = { date, earned: 0 };
  const requested = Math.max(0, Math.floor(Number(redoPoints) || 0));
  const room = Math.max(0, ARCADE_DAILY_CAP - state.arcade.earned);
  const gained = Math.min(room, requested);
  state.arcade = { date, earned: state.arcade.earned + gained };
  state.points += gained;
  const score = Math.max(0, Math.floor(Number(gameScore) || 0));
  if (score > (state.best[game] || 0)) {
    state.best = { ...state.best, [game]: score };
  }
  state.played = { ...state.played, [game]: true };
  const arcadeGames = ["cheese", "maze", "runner", "star"];
  if (arcadeGames.every((id) => state.played[id])) grantBadge("player", 10, "");
  save();
  return {
    gained,
    requested,
    earnedToday: state.arcade.earned,
    cap: ARCADE_DAILY_CAP,
  };
}

export function addSuggestion({ name, idea, category }) {
  const item = {
    id: `s${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`,
    name: String(name || "").trim().slice(0, 60),
    idea: String(idea || "").trim().slice(0, 1000),
    category: String(category || "Other").slice(0, 40),
    created: new Date().toISOString(),
  };
  state.suggestions = [item, ...state.suggestions].slice(0, 100);
  save();
  return item;
}

export function removeSuggestion(id) {
  state.suggestions = state.suggestions.filter((item) => item.id !== id);
  save();
}
