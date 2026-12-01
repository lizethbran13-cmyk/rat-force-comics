import { DAILY_BONUS, claimDaily, getState, subscribe } from "./store.js";

const NEWS_KEY = "ratforce-news";
const NEWS_ID = "grok-comics-2";

const NEWS = [
  ["3D comic viewer", "Orbit a real book, open it, and curl the pages around the spine."],
  ["Read Only", "A flat reader with crisp pages and speech bubbles. Switch it with 3D in the reader."],
  ["3D bookshelf", "Swipe the shelf and pull a book toward you."],
  ["3D accessories", "Drag the cape, eyepatch, goggles, and the rest to spin them."],
  ["Beta", "The site is marked beta while new pieces are still landing."],
  ["Star Swing", "A fourth arcade game. Tap when the swing lines up with a star."],
  ["Streaks and badges", "Read on a streak and earn badges that pay Redo Points."],
  ["Daily login", `Open the site once a day for ${DAILY_BONUS} Redo Points.`],
];

export function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

export function openNews() {
  let panel = document.querySelector(".news");
  if (!panel) {
    panel = el("div", { class: "news", role: "dialog", "aria-label": "What's new" },
      el("p", { class: "kicker" }, "Grok Comics update"),
      el("h2", {}, "What's new"),
      el("ul", { class: "news-list" }, ...NEWS.map(([title, copy]) => el("li", {},
        el("strong", {}, title),
        el("span", {}, copy)
      ))),
      el("button", { class: "btn", type: "button" }, "Let's read")
    );
    panel.querySelector("button").addEventListener("click", () => {
      panel.setAttribute("hidden", "");
      try { localStorage.setItem(NEWS_KEY, NEWS_ID); } catch { /* ignore */ }
    });
    document.body.append(panel);
  }
  panel.removeAttribute("hidden");
}

export function mountChrome() {
  const brand = document.querySelector(".brand");
  if (brand && !brand.querySelector(".beta")) {
    brand.append(el("span", { class: "beta" }, "Beta"));
  }
  const foot = document.querySelector(".foot");
  if (foot && !foot.dataset.beta) {
    foot.dataset.beta = "1";
    foot.append(" This site is in beta. New features are still being added.");
  }
  const pointsLink = document.querySelector(".points");
  if (pointsLink && !document.querySelector("[data-news]")) {
    const news = el("button", { class: "news-btn", type: "button", "data-news": "1" }, "New");
    news.addEventListener("click", () => openNews());
    pointsLink.before(news);
  }
  const bonus = claimDaily();
  const showBonus = () => {
    if (bonus) toast(`Daily login. +${bonus} Redo Points.`);
  };
  let newsOpen = false;
  try {
    newsOpen = localStorage.getItem(NEWS_KEY) !== NEWS_ID;
  } catch { /* ignore */ }
  if (newsOpen) {
    openNews();
    document.querySelector(".news button")?.addEventListener("click", showBonus, { once: true });
  } else showBonus();

  const slot = document.querySelector("[data-points]");
  const link = document.querySelector(".points");
  const paint = () => {
    const points = getState().points;
    if (slot) slot.textContent = String(points);
    if (link) link.setAttribute("aria-label", `${points} Redo Points`);
  };
  paint();
  subscribe(paint);

  const button = document.querySelector("[data-menu]");
  const panel = document.querySelector("[data-panel]");
  if (!button || !panel) return;

  const close = () => {
    panel.setAttribute("hidden", "");
    button.setAttribute("aria-expanded", "false");
    button.textContent = "Menu";
    document.body.classList.remove("menu-open");
  };

  button.addEventListener("click", () => {
    const willOpen = panel.hasAttribute("hidden");
    if (willOpen) {
      panel.removeAttribute("hidden");
      button.setAttribute("aria-expanded", "true");
      button.textContent = "Close";
      document.body.classList.add("menu-open");
    } else close();
  });

  panel.addEventListener("click", (event) => {
    if (event.target.closest("a")) close();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}

let toastTimer = 0;

export function toast(message) {
  let node = document.querySelector(".toast");
  if (!node) {
    node = el("div", { class: "toast", role: "status" });
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.add("is-on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove("is-on"), 3200);
}

export function priceLabel(amount) {
  if (!amount) return "Free";
  return `${amount} Redo Points`;
}
