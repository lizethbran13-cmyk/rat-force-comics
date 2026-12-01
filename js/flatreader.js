function bubbleNode(bubble) {
  const node = document.createElement("div");
  node.className = `bubble ${bubble.type || "speech"}`;
  node.style.left = `${bubble.x}%`;
  node.style.top = `${bubble.y}%`;
  node.style.width = `${bubble.w}%`;
  node.dataset.kind = bubble.type || "speech";
  if (bubble.tail && (bubble.type === "speech" || bubble.type === "thought")) {
    node.dataset.tailx = String(bubble.tail.x);
    node.dataset.taily = String(bubble.tail.y);
  }
  const text = document.createElement("p");
  if (bubble.speaker) {
    const who = document.createElement("span");
    who.className = "sr-only";
    who.textContent = `${bubble.speaker} says: `;
    text.append(who);
  }
  text.append(document.createTextNode(bubble.text || ""));
  node.append(text);
  return node;
}

function layoutTails(page) {
  const svg = page.querySelector(".tails");
  if (!svg) return;
  const width = page.clientWidth;
  const height = page.clientHeight;
  if (!width || !height) return;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.replaceChildren();
  const ns = "http://www.w3.org/2000/svg";
  for (const bubble of page.querySelectorAll(".bubble")) {
    if (!bubble.dataset.tailx) continue;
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
    if (bubble.dataset.kind === "thought") {
      for (let step = 1; step <= 3; step += 1) {
        const t = scale + (1 - scale) * (step / 4);
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", String(cx + dx * t));
        circle.setAttribute("cy", String(cy + dy * t));
        circle.setAttribute("r", String(8 - step * 1.6));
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
    const px = -dy / length;
    const py = dx / length;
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

export function mountFlat(root, { pages, start = 0, onPage }) {
  let index = Math.max(0, Math.min(start, pages.length - 1));
  const frame = document.createElement("div");
  frame.className = "flat-page";
  root.replaceChildren(frame);

  function fit() {
    const maxW = Math.max(40, root.clientWidth - 16);
    const maxH = Math.max(60, root.clientHeight - 12);
    const image = frame.querySelector("img");
    const aspect = image && image.naturalWidth ? image.naturalWidth / image.naturalHeight : 0.75;
    let height = maxH;
    let width = height * aspect;
    if (width > maxW) {
      width = maxW;
      height = width / aspect;
    }
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.setProperty("--page-w", `${width}px`);
    layoutTails(frame);
  }

  function show(next) {
    index = next;
    const page = pages[index];
    frame.replaceChildren();
    const image = document.createElement("img");
    image.alt = "";
    image.src = page?.image || "";
    const tails = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    tails.setAttribute("class", "tails");
    const overlays = document.createElement("div");
    overlays.className = "overlays";
    for (const bubble of page?.bubbles || []) overlays.append(bubbleNode(bubble));
    frame.append(image, tails, overlays);
    if (image.complete) fit();
    else image.addEventListener("load", fit, { once: true });
    onPage?.(index, pages.length);
  }

  function turn(dir) {
    const next = index + dir;
    if (next < 0 || next >= pages.length) return;
    show(next);
  }

  let pointer = null;
  root.addEventListener("pointerdown", (event) => {
    if (event.button > 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  root.addEventListener("pointerup", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      turn(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.hypot(dx, dy) > 12) return;
    const rect = frame.getBoundingClientRect();
    const place = (event.clientX - rect.left) / rect.width;
    if (place < 0.28) turn(-1);
    else if (place > 0.72) turn(1);
  });
  root.addEventListener("pointercancel", () => { pointer = null; });

  const observer = new ResizeObserver(fit);
  observer.observe(root);
  show(index);
  document.fonts?.ready?.then(() => layoutTails(frame)).catch(() => {});

  return {
    next: () => turn(1),
    prev: () => turn(-1),
    destroy() {
      observer.disconnect();
      root.replaceChildren();
    },
  };
}
