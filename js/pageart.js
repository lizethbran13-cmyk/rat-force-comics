const FONT_AT = 1152;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image"));
    image.src = src;
  });
}

function wrap(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function roundBox(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBubbles(ctx, bubbles, width, height) {
  const font = (16 * width) / FONT_AT;
  for (const bubble of bubbles || []) {
    const type = bubble.type || "speech";
    const x = (Number(bubble.x) / 100) * width;
    const y = (Number(bubble.y) / 100) * height;
    const boxW = Math.max(24, (Number(bubble.w) / 100) * width);
    if (type === "sfx") {
      const size = font * 1.75;
      ctx.save();
      ctx.font = `${size}px Bangers, Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(2, size * 0.08);
      ctx.strokeStyle = "#000";
      ctx.fillStyle = "#ffe14a";
      ctx.translate(x + boxW / 2, y + size * 0.55);
      ctx.rotate(-0.12);
      const text = bubble.text || "";
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
      continue;
    }
    const family = '"Comic Neue", "Comic Sans MS", cursive';
    ctx.font = `${type === "caption" ? "italic " : ""}700 ${font}px ${family}`;
    const lines = wrap(ctx, bubble.text, boxW * 0.86);
    const lineH = font * 1.16;
    const padX = font * 0.42;
    const padY = font * 0.32;
    const boxH = lines.length * lineH + padY * 2;
    ctx.fillStyle = type === "caption" ? "#fffef4" : "#ffffff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = Math.max(2, font * 0.12);
    ctx.lineJoin = "round";
    if (type === "thought") {
      ctx.beginPath();
      ctx.ellipse(x + boxW / 2, y + boxH / 2, boxW / 2, boxH / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (type === "caption") {
      roundBox(ctx, x, y, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      roundBox(ctx, x, y, boxW, boxH, Math.min(boxW, boxH) * 0.45);
      ctx.fill();
      ctx.stroke();
    }
    if (bubble.tail && (type === "speech" || type === "thought")) {
      const tx = (Number(bubble.tail.x) / 100) * width;
      const ty = (Number(bubble.tail.y) / 100) * height;
      const cx = x + boxW / 2;
      const cy = y + boxH / 2;
      const dx = tx - cx;
      const dy = ty - cy;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      const base = Math.min(boxW * 0.16, font * 1.3);
      const ix = cx + (dx / len) * (Math.min(boxW, boxH) * 0.28);
      const iy = cy + (dy / len) * (Math.min(boxW, boxH) * 0.28);
      ctx.beginPath();
      if (type === "thought") {
        for (let step = 1; step <= 3; step += 1) {
          const t = 0.35 + step * 0.16;
          ctx.moveTo(cx + dx * t, cy + dy * t);
          ctx.arc(cx + dx * t, cy + dy * t, Math.max(3, font * (0.28 - step * 0.05)), 0, Math.PI * 2);
        }
      } else {
        ctx.moveTo(ix + px * base, iy + py * base);
        ctx.lineTo(ix - px * base, iy - py * base);
        ctx.lineTo(tx, ty);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#000";
    ctx.textAlign = type === "caption" ? "left" : "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      const ly = y + padY + lineH * i + lineH / 2;
      const lx = type === "caption" ? x + padX : x + boxW / 2;
      ctx.fillText(line, lx, ly);
    });
  }
}

export async function paintPage(page, width = 1152) {
  const image = page?.image ? await loadImage(page.image) : null;
  const aspect = image && image.naturalWidth ? image.naturalWidth / image.naturalHeight : 0.75;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.max(1, Math.round(width / aspect));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f7f2ea";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (image) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  try {
    await document.fonts.load(`700 ${Math.round((16 * width) / FONT_AT)}px "Comic Neue"`);
    await document.fonts.load(`${Math.round((28 * width) / FONT_AT)}px Bangers`);
  } catch {
    /* canvas falls back to the next available face */
  }
  drawBubbles(ctx, page?.bubbles, canvas.width, canvas.height);
  return { canvas, aspect };
}

export function coverLabel(title, kicker) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 682;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#14203f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffc400";
  ctx.fillRect(0, 0, canvas.width, 18);
  ctx.fillStyle = "#fff";
  ctx.font = "700 42px Outfit, sans-serif";
  ctx.textAlign = "center";
  wrap(ctx, kicker || "Soon", 440).forEach((line, i) => ctx.fillText(line, 256, 180 + i * 52));
  ctx.font = "64px Bangers, Impact, sans-serif";
  wrap(ctx, title || "Rat Force", 460).forEach((line, i) => ctx.fillText(line, 256, 340 + i * 70));
  return canvas;
}
