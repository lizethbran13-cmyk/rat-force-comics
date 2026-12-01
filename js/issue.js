import { formatLong, issueLabel, loadCatalog, parseYMD } from "./catalog.js";
import { FINISH_REWARD, buyComic, canRead, getState, priceOf } from "./store.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

mountChrome();

const root = document.querySelector("#issue");
const params = new URLSearchParams(location.search);

function view(comic) {
  const date = parseYMD(comic.releaseDate);
  const price = priceOf(comic);
  const owned = canRead(comic);
  const finished = Boolean(getState().finished[comic.id]);
  const read = el("a", { class: "btn", href: `read.html?id=${encodeURIComponent(comic.id)}` }, "Read");
  let action = read;
  if (!comic.readable) {
    action = el("button", { class: "btn", disabled: true }, "Coming soon");
  } else if (!owned) {
    action = el("button", { class: "btn", type: "button" }, `Buy for ${priceLabel(price)}`);
    action.addEventListener("click", () => {
      const result = buyComic(comic);
      if (!result.ok) {
        toast(`You need ${result.need} more Redo Points.`);
        return;
      }
      toast(`Yours. −${result.price} Redo Points.`);
      view(comic);
    });
  }
  const frame = el("a", { class: "cover-frame", href: comic.readable ? `read.html?id=${encodeURIComponent(comic.id)}` : "shelf.html" });
  if (comic.cover) frame.append(el("img", { src: comic.cover, alt: "" }));
  else frame.append(el("div", { class: "soon-mark" }, "Soon"));
  root.replaceChildren(
    frame,
    el("div", {},
      comic.status === "sample" ? el("p", { class: "banner" }, "Sample issue. The real Rat Force pages are on the way.") : null,
      el("p", { class: "kicker" }, issueLabel(comic)),
      el("h1", {}, comic.title),
      el("div", { class: "stack" },
        el("div", {}, el("span", {}, "Issue"), el("span", {}, comic.status === "sample" ? "Sample" : String(comic.issue))),
        el("div", {}, el("span", {}, "Release"), el("span", {}, date ? formatLong(date) : "Soon")),
        el("div", {}, el("span", {}, "Price"), el("span", {}, priceLabel(price)))
      ),
      el("p", {}, comic.description || ""),
      el("p", {}, finished
        ? "You already earned Redo Points for finishing this one."
        : comic.readable ? `Read every page once to earn ${FINISH_REWARD} Redo Points.` : "This one is not ready to read yet."),
      el("div", { class: "actions" }, action, el("a", { class: "btn ghost", href: "shelf.html" }, "Shelf"))
    )
  );
  document.title = `${comic.title} · Rat Force Comics`;
}

async function boot() {
  const id = params.get("id");
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    root.append(el("p", {}, "The shelf could not be loaded."));
    return;
  }
  const comic = catalog.comics.find((entry) => entry.id === id);
  if (!comic) {
    root.append(el("p", {}, "That issue is not on the shelf yet. "), el("a", { href: "shelf.html" }, "Back to the shelf"));
    return;
  }
  view(comic);
}

boot();
