import { mountCheese, mountMaze, mountRunner, mountStar } from "./games.js";
import { ARCADE_DAILY_CAP, getState, recordArcade, subscribe } from "./store.js";
import { el, mountChrome, toast } from "./ui.js";

mountChrome();

const GAMES = [
  {
    id: "cheese",
    title: "Cheese Catch",
    every: 20,
    how: "Drag along the bottom. Catch the cheese. Dodge the red traps.",
    mount: mountCheese,
  },
  {
    id: "maze",
    title: "Maze Run",
    every: 15,
    how: "Swipe, or use the arrows. Reach the big cheese. Stay away from the cat.",
    mount: mountMaze,
  },
  {
    id: "runner",
    title: "Roof Runner",
    every: 25,
    how: "Tap to jump. You get a second jump in the air. Grab cheese and hop the crates.",
    mount: mountRunner,
  },
  {
    id: "star",
    title: "Star Swing",
    every: 20,
    how: "Pi-rat swings on his own. Tap when he lines up with a star.",
    mount: mountStar,
  },
];

const list = document.querySelector("#games");
const play = document.querySelector("#play");
const cap = document.querySelector("#cap");
let active = null;

function paintCap() {
  const arcade = getState().arcade;
  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const earned = arcade.date === stamp ? arcade.earned : 0;
  cap.textContent = `Arcade Redo Points today: ${earned} / ${ARCADE_DAILY_CAP}. The cap resets tomorrow.`;
}

function showList() {
  if (active) {
    active.destroy();
    active = null;
  }
  list.hidden = false;
  play.hidden = true;
  play.replaceChildren();
}

function finish(game, score) {
  if (active?.awarded) return;
  active.awarded = true;
  const redo = Math.floor(score / game.every);
  const result = recordArcade(game.id, score, redo);
  const note = result.gained
    ? `+${result.gained} Redo Points.`
    : result.requested
      ? "Daily arcade cap reached. Come back tomorrow."
      : "Score a little higher to earn Redo Points.";
  if (result.gained) toast(`${note} You have ${getState().points} Redo Points.`);
  const box = el("div", { class: "result" },
    el("strong", {}, `Score ${score}`),
    el("p", {}, note),
    el("p", {}, `${result.earnedToday} / ${result.cap} arcade Redo Points today.`),
    el("div", { class: "actions" },
      el("button", { class: "btn", type: "button", onclick: () => start(game) }, "Play again"),
      el("button", { class: "btn ghost", type: "button", onclick: showList }, "All games")
    )
  );
  play.append(box);
}

function start(game) {
  if (active) active.destroy();
  list.hidden = true;
  play.hidden = false;
  const canvas = el("canvas", { class: "play-canvas", "aria-label": game.title });
  const tools = el("div", { class: "play-tools" });
  play.replaceChildren(
    el("p", { class: "kicker" }, game.title),
    el("p", {}, game.how),
    canvas,
    tools,
    el("p", { class: "hint" }, `1 Redo Point for every ${game.every} score, until the daily cap.`)
  );
  const back = el("button", { class: "btn ghost", type: "button" }, "All games");
  back.addEventListener("click", showList);
  tools.append(back);
  const handle = { destroy() {}, awarded: false };
  active = handle;
  if (game.id === "maze") {
    const pad = el("div", { class: "dpad" });
    const make = (label, dx, dy, area) => {
      const button = el("button", { class: area, type: "button", "aria-label": label }, label === "Up" ? "↑" : label === "Down" ? "↓" : label === "Left" ? "←" : "→");
      button.addEventListener("click", () => handle.move?.(dx, dy));
      return button;
    };
    pad.append(make("Up", 0, -1, "up"), make("Left", -1, 0, "left"), make("Down", 0, 1, "down"), make("Right", 1, 0, "right"));
    tools.prepend(pad);
  }
  if (game.id === "runner") {
    const jump = el("button", { class: "btn", type: "button" }, "Jump");
    jump.addEventListener("click", () => handle.jump?.());
    tools.prepend(jump);
  }
  const mounted = game.mount(canvas, {
    onEnd: (score) => finish(game, score),
    onMove: (fn) => { handle.move = fn; },
  });
  if (game.id === "runner") {
    handle.destroy = mounted.destroy;
    handle.jump = mounted.jump;
  } else {
    handle.destroy = mounted;
  }
}

list.replaceChildren(...GAMES.map((game) => {
  const best = getState().best[game.id] || 0;
  const card = el("article", { class: "card game-card" },
    el("h3", {}, game.title),
    el("p", {}, game.how),
    el("p", { "data-best": game.id }, best ? `Best score ${best}` : "No score yet"),
    el("button", { class: "btn", type: "button" }, "Play")
  );
  card.querySelector("button").addEventListener("click", () => start(game));
  return card;
}));

subscribe(() => {
  paintCap();
  for (const node of list.querySelectorAll("[data-best]")) {
    const best = getState().best[node.dataset.best] || 0;
    node.textContent = best ? `Best score ${best}` : "No score yet";
  }
});
paintCap();
window.addEventListener("pagehide", () => active?.destroy());
