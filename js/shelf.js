import { loadCatalog, visibleComics } from "./catalog.js";
import { canRead, itemEquipped, priceOf } from "./store.js";
import { mountShelf } from "./shelf3d.js";
import { el, mountChrome, priceLabel, toast } from "./ui.js";

mountChrome();

const canvas = document.querySelector("#shelf-view");
const note = document.querySelector("#shelf-note");

async function boot() {
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    note.textContent = "The shelf could not be loaded.";
    return;
  }
  const readable = visibleComics(catalog);
  const upcoming = catalog.comics.filter((comic) => comic.status === "upcoming");
  const books = [
    ...readable.map((comic) => ({
      id: comic.id,
      title: comic.title,
      cover: comic.cover,
      locked: !canRead(comic),
      kicker: canRead(comic) ? "" : priceLabel(priceOf(comic)),
    })),
    ...upcoming.map((comic) => ({
      id: comic.id,
      title: comic.title,
      cover: comic.cover,
      locked: true,
      kicker: "Soon",
    })),
  ];
  if (!books.length) {
    note.textContent = "Nothing is standing on the shelf yet.";
    return;
  }
  if (catalog.realExists) note.textContent = "Swipe the shelf. Tap a book and it comes off the shelf into the reader. The sample stays filed away.";
  try {
    mountShelf(canvas, {
      books,
      decorated: itemEquipped("cheese-wheel"),
      onOpen(book) {
        window.location.href = `read.html?id=${encodeURIComponent(book.id)}`;
      },
      onLocked(book) {
        toast(book.kicker === "Soon" ? "That issue is still on the way." : `Locked. ${book.kicker}.`);
      },
    });
  } catch {
    canvas.replaceWith(el("p", {}, "The 3D shelf needs WebGL."));
  }
}

boot();
