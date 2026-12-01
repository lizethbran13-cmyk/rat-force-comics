import { issueLabel, loadCatalog, visibleComics } from "./catalog.js";
import { ITEMS, siblingIds } from "./items.js";
import { mountView, showFallback } from "./preview3d.js";
import { buyComic, buyItem, canRead, getState, ownsItem, priceOf, subscribe, toggleEquip } from "./store.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

mountChrome();

const gear = document.querySelector("#gear");
const comics = document.querySelector("#comics");
const stops = [];

function gearCard(item) {
  const canvas = el("canvas", { "aria-hidden": "true" });
  const viewer = el("div", { class: "viewer" }, canvas);
  const actions = el("div", { class: "actions" });
  const card = el("article", { class: "card" },
    viewer,
    el("h3", {}, item.name),
    el("p", {}, item.blurb),
    el("p", { class: "price-line", "data-price": item.id }, ""),
    actions
  );
  card.dataset.id = item.id;
  const stop = mountView(canvas, { item: item.id });
  if (!stop) showFallback(canvas, item.name);
  else stops.push(stop);
  return card;
}

function paintGear() {
  for (const card of gear.querySelectorAll(".card")) {
    const item = ITEMS.find((entry) => entry.id === card.dataset.id);
    const price = card.querySelector("[data-price]");
    const actions = card.querySelector(".actions");
    const owned = ownsItem(item.id);
    price.textContent = owned ? "Owned" : priceLabel(item.price);
    actions.replaceChildren();
    if (!owned) {
      const button = el("button", { class: "btn", type: "button" }, `Buy for ${item.price} Redo Points`);
      if (getState().points < item.price) {
        button.disabled = true;
        button.textContent = `Need ${item.price} Redo Points`;
      }
      button.addEventListener("click", () => {
        const result = buyItem(item.id, item.price, siblingIds(item.id));
        if (!result.ok) {
          toast(`You need ${result.need} more Redo Points.`);
          return;
        }
        toast(`${item.name} is yours. −${result.price} Redo Points.`);
      });
      actions.append(button);
    } else {
      const on = Boolean(getState().items[item.id]?.equipped);
      const button = el("button", { class: on ? "btn" : "btn ghost", type: "button" }, on ? "Wearing it" : "Wear it");
      button.addEventListener("click", () => toggleEquip(item.id, siblingIds(item.id)));
      actions.append(button, el("a", { class: "btn ghost", href: "profile.html" }, "Your stuff"));
    }
  }
}

function paintComics(list) {
  if (!list.length) {
    comics.replaceChildren(el("p", { class: "empty" }, "Paid issues will show up here. Issue 1 is always free."));
    return;
  }
  comics.replaceChildren(...list.map((comic) => {
    const price = priceOf(comic);
    const owned = canRead(comic);
    const button = owned
      ? el("a", { class: "btn", href: `read.html?id=${encodeURIComponent(comic.id)}` }, "Read")
      : el("button", { class: "btn", type: "button" }, `Buy for ${priceLabel(price)}`);
    if (!owned) {
      if (getState().points < price) {
        button.disabled = true;
        button.textContent = `Need ${priceLabel(price)}`;
      }
      button.addEventListener("click", () => {
        const result = buyComic(comic);
        if (!result.ok) {
          toast(`You need ${result.need} more Redo Points.`);
          return;
        }
        toast(`Issue added. −${result.price} Redo Points.`);
        paintComics(list);
      });
    }
    return el("article", { class: "card" },
      el("a", { class: "cover-frame", href: `issue.html?id=${encodeURIComponent(comic.id)}` },
        el("img", { src: comic.cover, alt: "" })
      ),
      el("h3", {}, comic.title),
      el("p", {}, `${issueLabel(comic)} · ${priceLabel(price)}`),
      el("div", { class: "actions" }, button)
    );
  }));
}

async function boot() {
  gear.replaceChildren(...ITEMS.map(gearCard));
  paintGear();
  subscribe(paintGear);
  try {
    const catalog = await loadCatalog();
    paintComics(visibleComics(catalog));
  } catch {
    comics.replaceChildren(el("p", {}, "Comics could not be loaded."));
  }
}

window.addEventListener("pagehide", () => stops.forEach((stop) => stop()));
boot();
