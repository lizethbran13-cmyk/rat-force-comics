import { loadCatalog } from "./catalog.js";
import { equippedTheme } from "./items.js";
import { FINISH_REWARD, getState, itemEquipped, markPage, priceOf, canRead } from "./store.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

mountChrome();

const params = new URLSearchParams(location.search);
const comicId = params.get("id");
const stage = document.querySelector(".reader-stage");
const book = document.querySelector(".book");
const zoomLayer = document.querySelector(".zoom-layer");
const leaf = document.querySelector(".leaf");
const front = document.querySelector("#front");
const under = document.querySelector("#under");
const shade = document.querySelector(".shade");
const count = document.querySelector("[data-count]");
const live = document.querySelector("[data-live]");
const prevBtn = document.querySelector("[data-prev]");
const nextBtn = document.querySelector("[data-next]");
const zoomBtn = document.querySelector("[data-zoom]");
const fullBtn = document.querySelector("[data-full]");
const flag = document.querySelector("[data-sample]");

let pages = [];
let index = 0;
let leafAngle = 0;
let busy = false;
let zoom = -1;
let rx = 4;
let ry = -8;
let comic = null;
let aspect = 3 / 4;
const aspects = new Map();

function defaultPanels() {
  return [
    { x: 0, y: 0, w: 100, h: 34 },
    { x: 0, y: 33, w: 100, h: 34 },
    { x: 0, y: 66, w: 100, h: 34 },
  ];
}

function panelsFor(page) {
  return page?.panels?.length ? page.panels : defaultPanels();
}

function makeBubble(bubble) {
  const node = el("div", { class: `bubble ${bubble.type || "speech"}` });
  node.style.left = `${bubble.x}%`;
  node.style.top = `${bubble.y}%`;
  node.style.width = `${bubble.w}%`;
  node.dataset.kind = bubble.type || "speech";
  if (bubble.tail) {
    node.dataset.tailx = String(bubble.tail.x);
    node.dataset.taily = String(bubble.tail.y);
  }
  const text = el("p");
  if (bubble.speaker) text.append(el("span", { class: "sr-only" }, `${bubble.speaker} says: `));
  text.append(document.createTextNode(bubble.text || ""));
  node.append(text);
  return node;
}

function fillSheet(sheet, page) {
  sheet.replaceChildren();
  if (!page) {
    sheet.classList.add("blank");
    return;
  }
  sheet.classList.remove("blank");
  const image = el("img", { alt: "" });
  const applySize = () => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    aspects.set(page.image, ratio);
    layoutTails(sheet);
    if (pages[index]?.image === page.image && Math.abs(aspect - ratio) > 0.008) {
      aspect = ratio;
      fit();
    }
  };
  image.addEventListener("load", applySize);
  image.src = page.image;
  if (image.complete) applySize();
  const tails = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tails.setAttribute("class", "tails");
  const overlays = el("div", { class: "overlays" });
  for (const bubble of page.bubbles || []) overlays.append(makeBubble(bubble));
  sheet.append(image, tails, overlays);
}

function layoutTails(sheet) {
  const svg = sheet.querySelector(".tails");
  if (!svg) return;
  const width = sheet.clientWidth;
  const height = sheet.clientHeight;
  if (!width || !height) return;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.replaceChildren();
  const ns = "http://www.w3.org/2000/svg";
  for (const bubble of sheet.querySelectorAll(".bubble")) {
    if (!bubble.dataset.tailx) continue;
    const kind = bubble.dataset.kind;
    if (kind !== "speech" && kind !== "thought") continue;
    const left = bubble.offsetLeft;
    const top = bubble.offsetTop;
    const boxW = bubble.offsetWidth;
    const boxH = bubble.offsetHeight;
    const cx = left + boxW / 2;
    const cy = top + boxH / 2;
    const tx = (Number(bubble.dataset.tailx) / 100) * width;
    const ty = (Number(bubble.dataset.taily) / 100) * height;
    const dx = tx - cx;
    const dy = ty - cy;
    const scales = [];
    if (dx !== 0) scales.push((dx > 0 ? left + boxW - cx : left - cx) / dx);
    if (dy !== 0) scales.push((dy > 0 ? top + boxH - cy : top - cy) / dy);
    const positive = scales.filter((value) => value > 0);
    const scale = positive.length ? Math.min(...positive) : 1;
    const ex = cx + dx * scale;
    const ey = cy + dy * scale;
    const length = Math.hypot(dx, dy) || 1;
    const px = -dy / length;
    const py = dx / length;
    if (kind === "thought") {
      for (let step = 1; step <= 3; step += 1) {
        const t = scale + (1 - scale) * (step / 4);
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", String(cx + dx * t));
        circle.setAttribute("cy", String(cy + dy * t));
        circle.setAttribute("r", String(8 - step * 1.7));
        circle.setAttribute("fill", "#fff");
        circle.setAttribute("stroke", "#000");
        circle.setAttribute("stroke-width", "2");
        svg.append(circle);
      }
      continue;
    }
    const base = Math.min(18, boxW * 0.16);
    const ix = ex - (dx / length) * 8;
    const iy = ey - (dy / length) * 8;
    const poly = document.createElementNS(ns, "polygon");
    poly.setAttribute("points", [
      [ix + px * base, iy + py * base],
      [ix - px * base, iy - py * base],
      [tx, ty],
    ].map((pair) => pair.join(",")).join(" "));
    poly.setAttribute("fill", "#fff");
    poly.setAttribute("stroke", "#000");
    poly.setAttribute("stroke-width", "3");
    poly.setAttribute("stroke-linejoin", "round");
    svg.append(poly);
  }
}

function layoutAll() {
  layoutTails(front);
  layoutTails(under);
}

function scriptOf(page) {
  if (!page) return "";
  return (page.bubbles || []).map((bubble) => `${bubble.speaker ? `${bubble.speaker}: ` : ""}${bubble.text}`).join(" ");
}

function paintBook() {
  if (zoom >= 0) return;
  book.style.transformOrigin = "50% 50%";
  book.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
}

function showSpreads(frontPage, underPage) {
  fillSheet(front, frontPage);
  fillSheet(under, underPage);
  requestAnimationFrame(layoutAll);
}

function updateChrome() {
  count.textContent = pages.length ? `${index + 1} / ${pages.length}` : "0 / 0";
  prevBtn.disabled = index <= 0;
  nextBtn.disabled = index >= pages.length - 1;
  const panels = panelsFor(pages[index]);
  zoomBtn.textContent = zoom < 0 ? "Panels" : zoom >= panels.length - 1 ? "Full page" : `Panel ${zoom + 1}`;
  if (live) live.textContent = `Page ${index + 1}. ${scriptOf(pages[index])}`;
}

function remember() {
  if (!comic) return { reward: 0 };
  return markPage(comic.id, index, pages.length);
}

function renderCurrent() {
  const known = aspects.get(pages[index]?.image);
  if (known) aspect = known;
  showSpreads(pages[index], pages[index + 1]);
  setLeaf(0);
  updateChrome();
  fit();
  const result = remember();
  if (result.reward) toast(`You finished this comic. +${FINISH_REWARD} Redo Points.`);
}

function preload(page) {
  if (!page?.image) return Promise.resolve(aspect);
  if (aspects.has(page.image)) return Promise.resolve(aspects.get(page.image));
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 3 / 4;
      aspects.set(page.image, ratio);
      resolve(ratio);
    };
    image.onerror = () => resolve(3 / 4);
    image.src = page.image;
  });
}

function setLeaf(angle) {
  leafAngle = angle;
  leaf.style.transform = `rotateY(${angle}deg)`;
  shade.style.opacity = String(Math.sin((Math.abs(angle) / 180) * Math.PI) * 0.4);
  under.style.visibility = Math.abs(angle) > 2 ? "visible" : "hidden";
}

function animateLeaf(from, to, done) {
  busy = true;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    setLeaf(to);
    busy = false;
    done?.();
    return;
  }
  const start = performance.now();
  const duration = 420;
  const frame = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - progress) ** 3;
    setLeaf(from + (to - from) * eased);
    if (progress < 1) requestAnimationFrame(frame);
    else {
      busy = false;
      done?.();
    }
  };
  requestAnimationFrame(frame);
}

function commit(nextIndex) {
  index = nextIndex;
  zoom = -1;
  applyZoom();
  renderCurrent();
}

function goNext() {
  if (busy || index >= pages.length - 1) return;
  zoom = -1;
  applyZoom();
  showSpreads(pages[index], pages[index + 1]);
  animateLeaf(leafAngle, -180, () => commit(index + 1));
}

function goPrev() {
  if (busy || index <= 0) return;
  zoom = -1;
  applyZoom();
  showSpreads(pages[index - 1], pages[index]);
  setLeaf(-180);
  animateLeaf(-180, 0, () => commit(index - 1));
}

function applyZoom() {
  const page = pages[index];
  if (!page || zoom < 0) {
    zoom = -1;
    paintBook();
    updateChrome();
    return;
  }
  const panels = panelsFor(page);
  const panel = panels[Math.min(zoom, panels.length - 1)];
  const scale = Math.min(100 / panel.w, 100 / panel.h) * 0.94;
  const cx = panel.x + panel.w / 2;
  const cy = panel.y + panel.h / 2;
  const tx = (50 - cx) * scale;
  const ty = (50 - cy) * scale;
  book.style.transformOrigin = "50% 50%";
  book.style.transform = `translate(${tx}%, ${ty}%) scale(${scale})`;
  updateChrome();
  requestAnimationFrame(layoutAll);
}

function cycleZoom() {
  const panels = panelsFor(pages[index]);
  zoom = zoom < 0 ? 0 : zoom + 1;
  if (zoom >= panels.length) zoom = -1;
  applyZoom();
}

function fit() {
  const maxW = Math.max(40, stage.clientWidth - 28);
  const maxH = Math.max(60, stage.clientHeight - 12);
  const ratio = aspect > 0.2 ? aspect : 3 / 4;
  let height = maxH;
  let width = height * ratio;
  if (width > maxW) {
    width = maxW;
    height = width / ratio;
  }
  book.style.width = `${width}px`;
  book.style.height = `${height}px`;
  book.style.setProperty("--page-w", `${width}px`);
  if (zoom >= 0) applyZoom();
  else paintBook();
  layoutAll();
}

let pointer = null;

stage.addEventListener("pointerdown", (event) => {
  if (busy || event.button > 0) return;
  if (event.target.closest("button, a")) return;
  stage.setPointerCapture?.(event.pointerId);
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastT: performance.now(),
    vx: 0,
    mode: null,
    dir: null,
  };
});

stage.addEventListener("pointermove", (event) => {
  if (!pointer || event.pointerId !== pointer.id) {
    if (!pointer && event.pointerType === "mouse" && zoom < 0) {
      const rect = book.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      rx = Math.max(-10, Math.min(10, py * -8));
      ry = Math.max(-16, Math.min(12, px * 12 - 4));
      paintBook();
    }
    return;
  }
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  const now = performance.now();
  const dt = now - pointer.lastT;
  if (dt > 0) pointer.vx = (event.clientX - pointer.lastX) / dt;
  pointer.lastX = event.clientX;
  pointer.lastT = now;
  if (!pointer.mode) {
    if (Math.hypot(dx, dy) < 12) return;
    pointer.mode = Math.abs(dx) > Math.abs(dy) * 1.15 ? "flip" : "tilt";
  }
  if (pointer.mode === "tilt" || zoom >= 0) {
    if (zoom >= 0) return;
    rx = Math.max(-12, Math.min(12, 4 + dy / 18));
    ry = Math.max(-18, Math.min(14, -8 + dx / 22));
    paintBook();
    return;
  }
  const width = book.clientWidth || 1;
  if (!pointer.dir) pointer.dir = dx < 0 ? "next" : "prev";
  if (pointer.dir === "next") {
    if (index >= pages.length - 1) setLeaf(Math.max(-16, (dx / width) * 30));
    else setLeaf(Math.max(-180, Math.min(0, (dx / width) * 180)));
  } else if (index <= 0) {
    setLeaf(Math.min(16, (dx / width) * 30));
  } else {
    if (leafAngle > -20 && pointer.dir === "prev" && !pointer.prepped) {
      showSpreads(pages[index - 1], pages[index]);
      setLeaf(-180);
      pointer.prepped = true;
      pointer.x = event.clientX;
    }
    const drag = event.clientX - pointer.x;
    const progress = Math.max(0, Math.min(1, drag / width));
    setLeaf(-180 + progress * 180);
  }
});

function settleTilt() {
  const fromX = rx;
  const fromY = ry;
  const start = performance.now();
  const frame = (now) => {
    const p = Math.min(1, (now - start) / 280);
    const e = 1 - (1 - p) ** 3;
    rx = fromX + (4 - fromX) * e;
    ry = fromY + (-8 - fromY) * e;
    paintBook();
    if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

stage.addEventListener("pointerup", (event) => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const dx = event.clientX - pointer.x;
  const info = pointer;
  pointer = null;
  if (!info.mode) {
    const rect = book.getBoundingClientRect();
    const place = (event.clientX - rect.left) / rect.width;
    if (place < 0.28) goPrev();
    else if (place > 0.72) goNext();
    return;
  }
  if (info.mode === "tilt" || zoom >= 0) {
    if (zoom < 0) settleTilt();
    return;
  }
  const width = book.clientWidth || 1;
  if (info.dir === "next") {
    const progress = Math.min(1, Math.max(0, -dx / width));
    const go = index < pages.length - 1 && (progress > 0.28 || info.vx < -0.45);
    if (go) animateLeaf(leafAngle, -180, () => commit(index + 1));
    else animateLeaf(leafAngle, 0, () => showSpreads(pages[index], pages[index + 1]));
  } else if (info.prepped) {
    const progress = Math.min(1, Math.max(0, dx / width));
    const go = progress > 0.28 || info.vx > 0.45;
    if (go) animateLeaf(leafAngle, 0, () => commit(index - 1));
    else animateLeaf(leafAngle, -180, () => {
      showSpreads(pages[index], pages[index + 1]);
      setLeaf(0);
    });
  } else {
    animateLeaf(leafAngle, 0);
  }
});

stage.addEventListener("pointercancel", () => {
  pointer = null;
  if (!busy) {
    showSpreads(pages[index], pages[index + 1]);
    setLeaf(0);
    settleTilt();
  }
});

prevBtn.addEventListener("click", goPrev);
nextBtn.addEventListener("click", goNext);
zoomBtn.addEventListener("click", cycleZoom);
fullBtn.addEventListener("click", async () => {
  const root = document.querySelector(".reader");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    toast("Full screen is not available in this browser.");
  }
});
document.addEventListener("fullscreenchange", () => {
  fullBtn.textContent = document.fullscreenElement ? "Exit" : "Full screen";
  requestAnimationFrame(fit);
});

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") goNext();
  if (event.key === "ArrowLeft") goPrev();
  if (event.key === "z" || event.key === "Z") cycleZoom();
  if (event.key === "f" || event.key === "F") fullBtn.click();
});

new ResizeObserver(() => fit()).observe(stage);
document.fonts?.ready?.then(() => layoutAll()).catch(() => {});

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
  const saved = getState().resume[comic.id];
  index = Number.isInteger(saved) ? Math.min(Math.max(0, saved), pages.length - 1) : 0;
  document.title = `${comic.title} · Rat Force Comics`;
  if (comic.status === "sample") flag.hidden = false;
  const theme = equippedTheme(itemEquipped);
  if (theme) book.dataset.theme = theme;
  aspect = await preload(pages[index]);
  renderCurrent();
}

boot();
