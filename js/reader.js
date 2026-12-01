import { loadCatalog } from "./catalog.js";
import { mountBook } from "./book3d.js";
import { equippedTheme } from "./items.js";
import { FINISH_REWARD, canRead, getState, itemEquipped, markPage, priceOf } from "./store.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

mountChrome();

const params = new URLSearchParams(location.search);
const comicId = params.get("id");
const stage = document.querySelector(".reader-stage");
const canvas = document.querySelector("#view");
const count = document.querySelector("[data-count]");
const live = document.querySelector("[data-live]");
const flag = document.querySelector("[data-sample]");
let book = null;
let band = -1;

function fail(message, extra) {
  const box = el("div", { class: "empty" }, el("p", {}, message));
  if (extra) box.append(extra);
  stage.replaceChildren(box);
  document.querySelector(".controls").hidden = true;
}

async function boot() {
  if (!comicId) {
    fail("Choose a comic from the shelf.");
    return;
  }
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    fail("The shelf could not be loaded.");
    return;
  }
  const comic = catalog.comics.find((entry) => entry.id === comicId && entry.readable);
  if (!comic) {
    fail("That issue is not on the shelf yet.");
    return;
  }
  if (!canRead(comic)) {
    fail(
      `This issue costs ${priceLabel(priceOf(comic))}. Buy it from the issue page first.`,
      el("a", { class: "btn", href: `issue.html?id=${encodeURIComponent(comic.id)}` }, "Open issue")
    );
    return;
  }
  const pages = comic.detail.pages;
  const saved = getState().resume[comic.id];
  const start = Number.isInteger(saved) ? Math.min(Math.max(0, saved), pages.length - 1) : 0;
  document.title = `${comic.title} · Rat Force Comics`;
  if (comic.status === "sample") flag.hidden = false;
  try {
    book = await mountBook(canvas, {
      pages,
      cover: comic.cover,
      title: comic.title,
      issue: comic.status === "sample" ? "Sample" : `Issue ${comic.issue}`,
      start,
      theme: equippedTheme(itemEquipped),
      onPage(index, total) {
        count.textContent = `${index + 1} / ${total}`;
        document.querySelector("[data-prev]").disabled = index <= 0;
        document.querySelector("[data-next]").disabled = index >= total - 1;
        const result = markPage(comic.id, index, total);
        const bits = (pages[index].bubbles || []).map((bubble) => `${bubble.speaker ? `${bubble.speaker}: ` : ""}${bubble.text}`);
        if (live) live.textContent = `Page ${index + 1}. ${bits.join(" ")}`;
        if (result.reward) toast(`You finished this comic. +${FINISH_REWARD} Redo Points.`);
        if (result.badge) toast(result.badge);
      },
      onStatus() {},
    });
  } catch {
    fail("The 3D reader needs WebGL. Try another browser.");
  }
}

document.querySelector("[data-prev]").addEventListener("click", () => book?.prev());
document.querySelector("[data-next]").addEventListener("click", () => book?.next());
document.querySelector("[data-straight]").addEventListener("click", () => book?.snap());
document.querySelector("[data-zoom]").addEventListener("click", () => {
  band = (band + 1) % 4;
  if (band === 3) {
    band = -1;
    book?.snap();
    document.querySelector("[data-zoom]").textContent = "Panels";
    return;
  }
  book?.band(band);
  document.querySelector("[data-zoom]").textContent = `Panel ${band + 1}`;
});
document.querySelector("[data-full]").addEventListener("click", async () => {
  const root = document.querySelector(".reader");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    toast("Full screen is not available in this browser.");
  }
});
document.addEventListener("fullscreenchange", () => {
  document.querySelector("[data-full]").textContent = document.fullscreenElement ? "Exit" : "Full screen";
});
window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") book?.next();
  if (event.key === "ArrowLeft") book?.prev();
  if (event.key === "o" || event.key === "O") book?.open();
  if (event.key === "r" || event.key === "R") book?.snap();
});
window.addEventListener("pagehide", () => book?.destroy());
boot();
