export function parseYMD(value) {
  const [y, m, d] = String(value || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function ymd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatLong(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatShort(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);
}

/** First Rat Force Friday, then every 14 days. */
export const RELEASE_ANCHOR = new Date(2026, 11, 4);

export function nextReleaseDates(count = 4, from = new Date()) {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const cursor = new Date(RELEASE_ANCHOR);
  if (cursor < start) {
    const days = Math.ceil((start - cursor) / 86400000);
    const steps = Math.ceil(days / 14);
    cursor.setDate(cursor.getDate() + steps * 14);
  }
  const dates = [];
  for (let i = 0; i < count; i += 1) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 14);
  }
  return dates;
}

export async function loadCatalog() {
  const response = await fetch("comics/index.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("catalog");
  const index = await response.json();
  const comics = [];
  for (const entry of index.comics || []) {
    if (!entry || !entry.id) continue;
    if (entry.status === "upcoming") {
      comics.push({ ...entry, detail: null, readable: false });
      continue;
    }
    let detail = null;
    let readable = false;
    try {
      const file = await fetch(`comics/${encodeURIComponent(entry.id)}/comic.json`, { cache: "no-cache" });
      if (file.ok) {
        detail = await file.json();
        readable = Array.isArray(detail?.pages) && detail.pages.length > 0;
      }
    } catch {
      readable = false;
    }
    if (!readable) continue;
    comics.push({ ...entry, detail, readable });
  }
  const realExists = comics.some((comic) => comic.readable && comic.status !== "sample" && comic.status !== "upcoming");
  return {
    series: Array.isArray(index.series) ? index.series : [],
    comics,
    realExists,
  };
}

export function visibleComics(catalog) {
  return (catalog?.comics || []).filter((comic) => {
    if (!comic.readable) return false;
    if (comic.status === "upcoming") return false;
    if (comic.status === "sample" && catalog.realExists) return false;
    return true;
  });
}

export function featuredComic(catalog) {
  const list = visibleComics(catalog).slice().sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)));
  const released = list.find((comic) => comic.status === "released");
  return released || list[0] || null;
}

export function upcomingSchedule(catalog, count = 4) {
  const planned = (catalog?.comics || []).filter((comic) => comic.releaseDate && comic.status !== "sample");
  const rows = [];
  const used = new Set();
  for (const date of nextReleaseDates(count + planned.length)) {
    if (rows.length >= count) break;
    const key = ymd(date);
    const match = planned.find((comic) => comic.releaseDate === key && !used.has(comic.id));
    if (match) used.add(match.id);
    rows.push({
      date,
      title: match ? match.title : "New Rat Force issue",
      detail: match ? `Issue ${match.issue}` : "Every other Friday",
    });
  }
  for (const comic of planned) {
    if (used.has(comic.id) || comic.status !== "upcoming") continue;
    const date = parseYMD(comic.releaseDate);
    if (!date) continue;
    rows.push({
      date,
      title: comic.title,
      detail: `Issue ${comic.issue}`,
    });
    used.add(comic.id);
  }
  return rows.sort((a, b) => a.date - b.date).slice(0, count);
}

export function seriesIssueCount(catalog, seriesId) {
  return visibleComics(catalog).filter((comic) => comic.series === seriesId).length;
}

export function issueLabel(comic) {
  if (!comic) return "";
  if (comic.status === "sample") return "Sample";
  return `Issue ${comic.issue}`;
}
