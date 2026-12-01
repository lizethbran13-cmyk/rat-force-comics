import { issueLabel, loadCatalog, visibleComics } from "./catalog.js";
import { itemEquipped, priceOf } from "./store.js";
import { el, mountChrome, priceLabel } from "./ui.js";

mountChrome();

const root = document.querySelector("#bays");
const note = document.querySelector("#shelf-note");

function columns() {
  const width = document.querySelector(".wrap").clientWidth;
  if (width >= 980) return 5;
  if (width >= 720) return 4;
  return 3;
}

function chunk(list, size) {
  const rows = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

function book(comic) {
  const price = priceOf(comic);
  return el("a", { class: "tome", href: `issue.html?id=${encodeURIComponent(comic.id)}` },
    el("span", { class: "tome-book" }, el("img", { src: comic.cover, alt: "" })),
    el("span", { class: "tome-name" }, comic.title),
    el("span", { class: "tome-meta" }, `${issueLabel(comic)} · ${priceLabel(price)}`)
  );
}

let comics = [];
let ready = false;

function paint() {
  if (!ready) return;
  if (!comics.length) {
    root.replaceChildren(el("p", { class: "empty" }, "Nothing is standing on the shelf yet."));
    return;
  }
  const cheese = itemEquipped("cheese-wheel");
  root.replaceChildren(...chunk(comics, columns()).map((row) => el("div", { class: "bay" },
    el("div", { class: "bay-row" }, ...row.map(book)),
    el("div", { class: "plank" }, cheese ? el("span", { class: "cheese", role: "img", "aria-label": "Cheese wheel" }) : null)
  )));
}

async function boot() {
  try {
    const catalog = await loadCatalog();
    comics = visibleComics(catalog);
    ready = true;
    if (catalog.realExists) {
      note.textContent = "Real issues are on the shelf. The sample stays in the files, out of the way.";
    }
  } catch {
    root.replaceChildren(el("p", { class: "empty" }, "The shelf could not be loaded."));
    return;
  }
  paint();
}

window.addEventListener("resize", paint);
boot();
