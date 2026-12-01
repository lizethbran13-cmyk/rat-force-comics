import {
  featuredComic,
  formatShort,
  issueLabel,
  loadCatalog,
  parseYMD,
  seriesIssueCount,
  upcomingSchedule,
} from "./catalog.js";
import { canRead, priceOf } from "./store.js";
import { el, mountChrome, priceLabel } from "./ui.js";

mountChrome();

const featured = document.querySelector("#featured");
const upcoming = document.querySelector("#upcoming");
const series = document.querySelector("#series");

function comicCard(comic) {
  const date = parseYMD(comic.releaseDate);
  const price = priceOf(comic);
  return el("article", { class: "feature" },
    el("a", { class: "cover-frame", href: `issue.html?id=${encodeURIComponent(comic.id)}` },
      el("img", { src: comic.cover, alt: "" })
    ),
    el("div", {},
      el("p", { class: "kicker" }, comic.status === "sample" ? "Sample issue" : "Latest"),
      el("h2", {}, comic.title),
      el("div", { class: "meta-row" },
        el("span", {}, issueLabel(comic)),
        date ? el("span", {}, formatShort(date)) : null,
        el("span", {}, priceLabel(price))
      ),
      el("p", {}, comic.description || ""),
      el("div", { class: "actions" },
        canRead(comic)
          ? el("a", { class: "btn", href: `read.html?id=${encodeURIComponent(comic.id)}` }, "Read")
          : el("a", { class: "btn", href: `issue.html?id=${encodeURIComponent(comic.id)}` }, "Buy"),
        el("a", { class: "btn ghost", href: "shelf.html" }, "Shelf")
      )
    )
  );
}

function seriesCard(entry, catalog) {
  const count = seriesIssueCount(catalog, entry.id);
  const soon = count === 0;
  const body = [
    entry.cover
      ? el("img", { src: entry.cover, alt: "" })
      : el("div", { class: "soon-mark" }, "Coming soon"),
    el("div", {},
      el("h3", {}, entry.title),
      el("p", {}, entry.description || ""),
      el("p", {}, soon ? "Coming soon" : `${count} on the shelf`)
    ),
  ];
  if (soon) return el("article", { class: "series-card" }, ...body);
  return el("a", { class: "series-card", href: "shelf.html" }, ...body);
}

async function boot() {
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    featured.append(el("p", { class: "empty" }, "The shelf could not be loaded. Refresh to try again."));
    return;
  }
  const lead = featuredComic(catalog);
  featured.replaceChildren(lead ? comicCard(lead) : el("p", { class: "empty" }, "No issues are on the shelf yet."));
  const rows = upcomingSchedule(catalog, 4);
  upcoming.replaceChildren(el("ol", { class: "dates" }, ...rows.map((row) => el("li", {},
    el("strong", {}, formatShort(row.date)),
    el("span", {}, `${row.title}. ${row.detail}.`)
  ))));
  series.replaceChildren(...catalog.series.map((entry) => seriesCard(entry, catalog)));
}

boot();
