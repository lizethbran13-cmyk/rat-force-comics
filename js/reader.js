import { loadCatalog } from "./catalog.js";
import { mountBook } from "./book3d.js";
import { mountFlat } from "./flatreader.js";
import { equippedTheme } from "./items.js";
import { FINISH_REWARD, canRead, getState, itemEquipped, markPage, priceOf } from "./store.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

const MODE_KEY = "ratforce-reader-mode";

mountChrome();

const params = new URLSearchParams(location.search);
const comicId = params.get("id");
const stage = document.querySelector(".reader-stage");
const canvas = document.querySelector("#view");
const flatRoot = document.querySelector("#flat");
const reader = document.querySelector(".reader");
const count = document.querySelector("[data-count]");
const live = document.querySelector("[data-live]");
const flag = document.querySelector("[data-sample]");
const hint = document.querySelector(".hint");
let comic = null;
let pages = [];
let view = null;
let mode = "3d";
let band = -1;
let webgl = false;
let mountToken = 0;

function hasWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function savedMode() {
  try {
    const value = localStorage.getItem(MODE_KEY);
    if (value === "flat" || value === "3d") return value;
  } catch {
    /* keep the default */
  }
  return "3d";
}

function rememberMode(next) {
  try {
    localStorage.setItem(MODE_KEY, next);
  } catch {
    /* the choice still applies for this visit */
  }
}

function paintToggle() {
  for (const button of document.querySelectorAll("[data-pick]")) {
    const on = button.dataset.pick === mode;
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.disabled = button.dataset.pick === "3d" && !webgl;
  }
  reader.dataset.view = mode;
  hint.textContent = mode === "flat"
    ? "Tap either side or swipe to turn the page."
    : "Drag to orbit. Tap the book to open it. Swipe or tap a side to curl the page.";
}

function fail(message, extra) {
  const box = el("div", { class: "empty" }, el("p", {}, message));
  if (extra) box.append(extra);
  stage.replaceChildren(box);
  document.querySelector(".controls").hidden = true;
}

function onPage(index, total) {
  count.textContent = `${index + 1} / ${total}`;
  document.querySelector("[data-prev]").disabled = index <= 0;
  document.querySelector("[data-next]").disabled = index >= total - 1;
  const result = markPage(comic.id, index, total);
  const bits = (pages[index].bubbles || []).map((bubble) => `${bubble.speaker ? `${bubble.speaker}: ` : ""}${bubble.text}`);
  if (live) live.textContent = `Page ${index + 1}. ${bits.join(" ")}`;
  if (result.reward) toast(`You finished this comic. +${FINISH_REWARD} Redo Points.`);
  if (result.badge) toast(result.badge);
}

function startIndex() {
  const saved = getState().resume[comic.id];
  return Number.isInteger(saved) ? Math.min(Math.max(0, saved), pages.length - 1) : 0;
}

async function mount(nextMode) {
  const token = ++mountToken;
  view?.destroy();
  view = null;
  mode = nextMode === "flat" || !webgl ? "flat" : "3d";
  paintToggle();
  canvas.hidden = mode !== "3d";
  flatRoot.hidden = mode !== "flat";
  const report = (index, total) => {
    if (token !== mountToken) return;
    onPage(index, total);
  };
  if (mode === "3d") {
    try {
      const book = await mountBook(canvas, {
        pages,
        cover: comic.cover,
        title: comic.title,
        issue: comic.status === "sample" ? "Sample" : `Issue ${comic.issue}`,
        start: startIndex(),
        theme: equippedTheme(itemEquipped),
        onPage: report,
        onStatus() {},
      });
      if (token !== mountToken) {
        book.destroy();
        return;
      }
      view = book;
      return;
    } catch {
      if (token !== mountToken) return;
      toast("3D isn't available in this browser. Switched to Read Only.");
      mode = "flat";
      canvas.hidden = true;
      flatRoot.hidden = false;
      paintToggle();
    }
  }
  if (token !== mountToken) return;
  view = mountFlat(flatRoot, { pages, start: startIndex(), onPage: report });
}

async function boot() {
  webgl = hasWebGL();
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
  comic = catalog.comics.find((entry) => entry.id === comicId && entry.readable);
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
  pages = comic.detail.pages;
  document.title = `${comic.title} · Rat Force Comics`;
  if (comic.status === "sample") flag.hidden = false;
  const wanted = savedMode();
  if (!webgl && wanted === "3d") toast("This phone can't run 3D. Read Only is on.");
  await mount(webgl ? wanted : "flat");
}

document.querySelector("[data-prev]").addEventListener("click", () => view?.prev());
document.querySelector("[data-next]").addEventListener("click", () => view?.next());
document.querySelector("[data-straight]").addEventListener("click", () => view?.snap?.());
document.querySelector("[data-zoom]").addEventListener("click", () => {
  if (!view?.band) return;
  band = (band + 1) % 4;
  if (band === 3) {
    band = -1;
    view.snap?.();
    document.querySelector("[data-zoom]").textContent = "Panels";
    return;
  }
  view.band(band);
  document.querySelector("[data-zoom]").textContent = `Panel ${band + 1}`;
});
for (const button of document.querySelectorAll("[data-pick]")) {
  button.addEventListener("click", async () => {
    const pick = button.dataset.pick;
    if (pick === "3d" && !webgl) {
      toast("3D needs WebGL, so Read Only stays on.");
      return;
    }
    if (pick === mode) return;
    rememberMode(pick);
    await mount(pick);
  });
}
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
  if (event.key === "ArrowRight") view?.next();
  if (event.key === "ArrowLeft") view?.prev();
  if (mode === "3d" && (event.key === "o" || event.key === "O")) view?.open?.();
  if (mode === "3d" && (event.key === "r" || event.key === "R")) view?.snap?.();
});
window.addEventListener("pagehide", () => view?.destroy());
boot();
