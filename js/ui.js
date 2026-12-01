import { getState, subscribe } from "./store.js";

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

export function mountChrome() {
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
