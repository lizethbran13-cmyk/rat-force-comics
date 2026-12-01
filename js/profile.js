import { ITEMS, siblingIds } from "./items.js";
import { FINISH_REWARD, STARTING_POINTS, getState, itemEquipped, subscribe, toggleEquip } from "./store.js";
import { mountView, showFallback } from "./preview3d.js";
import { el, mountChrome } from "./ui.js";

mountChrome();

const root = document.querySelector("#profile");
let stop = null;

function paint() {
  if (stop) {
    stop();
    stop = null;
  }
  const state = getState();
  const owned = ITEMS.filter((item) => state.items[item.id]?.owned);
  const equipped = owned.find((item) => itemEquipped(item.id)) || owned[0];
  const viewer = equipped ? el("div", { class: "viewer" }, el("canvas", { "aria-label": equipped.name })) : null;
  root.replaceChildren(
    el("p", { class: "kicker" }, "Your stuff"),
    el("h1", {}, "Redo Points"),
    el("p", { class: "profile-points" }, String(state.points)),
    el("p", {}, `New readers start with ${STARTING_POINTS} Redo Points. Issue 1 is always free. Finish a comic for ${FINISH_REWARD} Redo Points, once each. A daily visit and reading badges add a little more. Arcade scores turn into Redo Points until the daily cap.`),
    el("p", {}, `Reading streak: ${state.streak?.count || 0} day${state.streak?.count === 1 ? "" : "s"}.`),
    el("p", {}, `Badges: ${Object.keys(state.badges || {}).length ? Object.keys(state.badges).join(", ") : "none yet"}.`),
    el("h2", {}, "Accessories"),
    owned.length
      ? el("div", { class: "card-grid" }, ...owned.map((item) => {
          const on = itemEquipped(item.id);
          return el("article", { class: "card" },
            el("h3", {}, item.name),
            el("p", {}, item.blurb),
            el("button", {
              class: on ? "btn" : "btn ghost",
              type: "button",
              onclick: () => toggleEquip(item.id, siblingIds(item.id)),
            }, on ? "Wearing it" : "Wear it")
          );
        }))
      : el("p", { class: "empty" }, "You do not own an accessory yet. ", el("a", { href: "shop.html" }, "Visit the shop")),
    viewer ? el("div", {}, el("h2", {}, equipped.name), viewer) : null,
    el("h2", {}, "Comics you bought"),
    state.ownedComics.length
      ? el("ul", { class: "dates" }, ...state.ownedComics.map((id) => el("li", {}, el("a", { href: `read.html?id=${encodeURIComponent(id)}` }, id))))
      : el("p", { class: "empty" }, "Free issues stay readable without a purchase. Bought issues are listed here.")
  );
  if (viewer) {
    const canvas = viewer.querySelector("canvas");
    stop = mountView(canvas, { item: equipped.id });
    if (!stop) showFallback(canvas, equipped.name);
  }
}

subscribe(paint);
paint();
window.addEventListener("pagehide", () => stop?.());
