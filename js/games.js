function prep(canvas) {
  const ctx = canvas.getContext("2d");
  let width = 1;
  let height = 1;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    ctx,
    size: () => ({ width, height }),
    destroy() { observer.disconnect(); },
  };
}

function loop(step) {
  let frame = 0;
  let last = performance.now();
  let alive = true;
  const tick = (now) => {
    if (!alive) return;
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    step(dt);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
  };
}

function tone(freq) {
  try {
    const ctx = tone.audio || new AudioContext();
    tone.audio = ctx;
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    /* sound is optional */
  }
}

export function mountCheese(canvas, { onEnd }) {
  const view = prep(canvas);
  const state = {
    x: 0.5,
    target: 0.5,
    items: [],
    score: 0,
    lives: 3,
    time: 40,
    spawn: 0,
    over: false,
    started: false,
  };

  const pointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    state.target = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    state.started = true;
  };
  canvas.addEventListener("pointerdown", pointer);
  canvas.addEventListener("pointermove", (event) => {
    if (event.buttons || event.pointerType === "touch") pointer(event);
  });

  function drawRat(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#d7b89a";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.7, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.55, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4a6b8";
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.92, s * 0.16, 0, Math.PI * 2);
    ctx.arc(s * 0.42, -s * 0.92, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e23b3b";
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.1);
    ctx.lineTo(-s * 0.85, s * 0.35);
    ctx.lineTo(-s * 0.1, s * 0.2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillRect(-s * 0.85, -s * 0.15, s * 1.7, s * 0.16);
    ctx.strokeStyle = "#5b3b22";
    ctx.lineWidth = 3;
    ctx.strokeRect(-s * 0.85, -s * 0.15, s * 1.7, s * 0.16);
    ctx.restore();
  }

  const stop = loop((dt) => {
    const { width, height } = view.size();
    const ctx = view.ctx;
    if (state.started && !state.over) {
      state.time -= dt;
      state.spawn -= dt;
      state.x += (state.target - state.x) * Math.min(1, dt * 10);
      if (state.spawn <= 0) {
        state.spawn = Math.max(0.32, 0.85 - (40 - state.time) * 0.012);
        const roll = Math.random();
        const kind = roll > 0.86 ? "gold" : roll > 0.72 ? "trap" : "cheese";
        state.items.push({
          kind,
          x: 0.08 + Math.random() * 0.84,
          y: -0.08,
          vy: 0.22 + Math.random() * 0.18 + (40 - state.time) * 0.004,
        });
      }
      for (const item of state.items) item.y += item.vy * dt;
      const basket = state.x;
      state.items = state.items.filter((item) => {
        if (item.y < 0.78) return true;
        if (Math.abs(item.x - basket) < 0.09) {
          if (item.kind === "trap") {
            state.lives -= 1;
            tone(140);
          } else {
            state.score += item.kind === "gold" ? 25 : 10;
            tone(item.kind === "gold" ? 880 : 620);
          }
        }
        return false;
      });
      if (state.lives <= 0 || state.time <= 0) {
        state.over = true;
        onEnd(state.score);
      }
    }

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#3ec5ff");
    sky.addColorStop(0.55, "#8f7bff");
    sky.addColorStop(1, "#ffb15a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#2a2150";
    for (let i = 0; i < 8; i += 1) {
      const bw = width * 0.1;
      const bh = 40 + ((i * 37) % 80);
      ctx.fillRect(i * bw, height * 0.72 - bh, bw - 4, bh);
      ctx.fillStyle = i % 2 ? "#ffe14a" : "#ff5d8f";
      ctx.fillRect(i * bw + 8, height * 0.72 - bh + 10, 8, 8);
      ctx.fillStyle = "#2a2150";
    }
    ctx.fillStyle = "#2f9e57";
    ctx.fillRect(0, height * 0.78, width, height * 0.22);

    for (const item of state.items) {
      const px = item.x * width;
      const py = item.y * height;
      if (item.kind === "trap") {
        ctx.fillStyle = "#ff3b30";
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - 7, py - 7);
        ctx.lineTo(px + 7, py + 7);
        ctx.moveTo(px + 7, py - 7);
        ctx.lineTo(px - 7, py + 7);
        ctx.stroke();
      } else {
        ctx.fillStyle = item.kind === "gold" ? "#fff1a8" : "#ffc933";
        ctx.beginPath();
        ctx.moveTo(px, py - 16);
        ctx.lineTo(px + 16, py + 10);
        ctx.lineTo(px - 16, py + 10);
        ctx.fill();
        ctx.fillStyle = "#e08600";
        ctx.beginPath();
        ctx.arc(px - 2, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawRat(ctx, state.x * width, height * 0.8, Math.max(28, width * 0.08));

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "700 16px Outfit, sans-serif";
    ctx.fillText(`Score ${state.score}`, 12, 24);
    ctx.fillText(`Lives ${state.lives}`, width * 0.4, 24);
    ctx.fillText(`${Math.max(0, Math.ceil(state.time))}s`, width - 48, 24);
    if (!state.started) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, height * 0.4, width, 70);
      ctx.fillStyle = "#fff";
      ctx.font = "700 20px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Drag to catch the cheese", width / 2, height * 0.4 + 42);
      ctx.textAlign = "left";
    }
  });

  return () => {
    stop();
    view.destroy();
  };
}

export function mountMaze(canvas, { onEnd, onMove }) {
  const view = prep(canvas);
  const cols = 11;
  const rows = 13;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  function carve(x, y) {
    grid[y][x] = 0;
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (ny > 0 && ny < rows - 1 && nx > 0 && nx < cols - 1 && grid[ny][nx] === 1) {
        grid[y + dy / 2][x + dx / 2] = 0;
        carve(nx, ny);
      }
    }
  }
  carve(1, 1);
  grid[1][1] = 0;
  grid[rows - 2][cols - 2] = 0;
  const pickups = [];
  for (let n = 0; n < 4; n += 1) {
    for (let tries = 0; tries < 30; tries += 1) {
      const x = 1 + Math.floor(Math.random() * (cols - 2));
      const y = 1 + Math.floor(Math.random() * (rows - 2));
      if (grid[y][x] === 0 && !(x === 1 && y === 1) && !(x === cols - 2 && y === rows - 2)) {
        pickups.push({ x, y, got: false });
        break;
      }
    }
  }

  let catX = 1;
  let catY = rows - 2;
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = cols - 2; x >= 1; x -= 1) {
      if (grid[y][x] === 0 && !(x === 1 && y === 1) && !(x === cols - 2 && y === rows - 2)) {
        catX = x;
        catY = y;
      }
    }
  }
  const state = {
    px: 1,
    py: 1,
    cx: catX,
    cy: catY,
    score: 0,
    lives: 3,
    time: 70,
    over: false,
    started: false,
    catWait: 0.6,
    hurt: 0,
  };

  function open(x, y) {
    return y >= 0 && y < rows && x >= 0 && x < cols && grid[y][x] === 0;
  }

  function move(dx, dy) {
    if (state.over) return;
    state.started = true;
    const nx = state.px + dx;
    const ny = state.py + dy;
    if (open(nx, ny)) {
      state.px = nx;
      state.py = ny;
      tone(480);
      const bite = pickups.find((item) => !item.got && item.x === nx && item.y === ny);
      if (bite) {
        bite.got = true;
        state.score += 30;
        tone(760);
      }
      if (nx === cols - 2 && ny === rows - 2) {
        state.score += 100 + Math.ceil(state.time);
        state.over = true;
        onEnd(state.score);
      }
    }
  }

  let swipe = null;
  canvas.addEventListener("pointerdown", (event) => {
    swipe = { x: event.clientX, y: event.clientY };
    state.started = true;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
    else move(0, dy > 0 ? 1 : -1);
  });

  const keys = (event) => {
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!map[event.key]) return;
    event.preventDefault();
    move(...map[event.key]);
  };
  window.addEventListener("keydown", keys);
  if (onMove) onMove(move);

  function stepToward(ax, ay, bx, by) {
    const queue = [[ax, ay]];
    const prev = new Map();
    const seen = new Set([`${ax},${ay}`]);
    while (queue.length) {
      const [x, y] = queue.shift();
      if (x === bx && y === by) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (!open(nx, ny) || seen.has(key)) continue;
        seen.add(key);
        prev.set(key, [x, y]);
        queue.push([nx, ny]);
      }
    }
    let cursor = [bx, by];
    let guard = 0;
    while (guard < 200) {
      const before = prev.get(`${cursor[0]},${cursor[1]}`);
      if (!before) return null;
      if (before[0] === ax && before[1] === ay) return cursor;
      cursor = before;
      guard += 1;
    }
    return null;
  }

  const stop = loop((dt) => {
    const { width, height } = view.size();
    const ctx = view.ctx;
    if (state.started && !state.over) {
      state.time -= dt;
      state.hurt = Math.max(0, state.hurt - dt);
      state.catWait -= dt;
      if (state.catWait <= 0) {
        state.catWait = 0.48;
        if (Math.random() > 0.25) {
          const next = stepToward(state.cx, state.cy, state.px, state.py);
          if (next) {
            state.cx = next[0];
            state.cy = next[1];
          }
        }
      }
      if (state.hurt <= 0 && state.cx === state.px && state.cy === state.py) {
        state.lives -= 1;
        state.hurt = 1.1;
        state.px = 1;
        state.py = 1;
        tone(160);
        if (state.lives <= 0) {
          state.over = true;
          onEnd(state.score);
        }
      }
      if (state.time <= 0 && !state.over) {
        state.over = true;
        onEnd(state.score);
      }
    }

    const pad = 16;
    const cell = Math.min((width - pad * 2) / cols, (height - 52) / rows);
    const ox = (width - cell * cols) / 2;
    const oy = 44;
    ctx.fillStyle = "#16324f";
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const px = ox + x * cell;
        const py = oy + y * cell;
        if (grid[y][x] === 1) {
          ctx.fillStyle = "#1f9d55";
          ctx.fillRect(px, py, cell + 1, cell + 1);
          ctx.fillStyle = "#8dffc1";
          ctx.fillRect(px, py, cell + 1, 4);
        } else {
          ctx.fillStyle = "#f6e2b5";
          ctx.fillRect(px, py, cell + 1, cell + 1);
        }
      }
    }
    for (const item of pickups) {
      if (item.got) continue;
      ctx.fillStyle = "#ffc933";
      ctx.beginPath();
      ctx.arc(ox + (item.x + 0.5) * cell, oy + (item.y + 0.5) * cell, cell * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffe14a";
    ctx.beginPath();
    ctx.arc(ox + (cols - 2 + 0.5) * cell, oy + (rows - 2 + 0.5) * cell, cell * 0.28, 0.2, Math.PI * 1.7);
    ctx.lineTo(ox + (cols - 2 + 0.5) * cell, oy + (rows - 2 + 0.5) * cell);
    ctx.fill();

    ctx.fillStyle = state.hurt > 0 ? "#ffd0d0" : "#7a5a48";
    ctx.beginPath();
    ctx.arc(ox + (state.px + 0.5) * cell, oy + (state.py + 0.5) * cell, cell * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(ox + (state.px + 0.34) * cell, oy + (state.py + 0.42) * cell, cell * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff8a3d";
    ctx.beginPath();
    ctx.arc(ox + (state.cx + 0.5) * cell, oy + (state.cy + 0.5) * cell, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillRect(ox + (state.cx + 0.28) * cell, oy + (state.cy + 0.32) * cell, cell * 0.16, cell * 0.08);

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "700 16px Outfit, sans-serif";
    ctx.fillText(`Score ${state.score}`, 12, 24);
    ctx.fillText(`Lives ${Math.max(0, state.lives)}`, width * 0.42, 24);
    ctx.fillText(`${Math.max(0, Math.ceil(state.time))}s`, width - 52, 24);
  });

  return () => {
    stop();
    view.destroy();
    window.removeEventListener("keydown", keys);
  };
}

export function mountRunner(canvas, { onEnd }) {
  const view = prep(canvas);
  const state = {
    started: false,
    over: false,
    y: 0,
    vy: 0,
    jumps: 0,
    speed: 280,
    dist: 0,
    score: 0,
    time: 45,
    obstacles: [],
    spawn: 1.2,
    ground: 0,
  };

  const jump = () => {
    if (state.over) return;
    state.started = true;
    if (state.jumps < 2) {
      state.vy = state.jumps === 0 ? -760 : -680;
      state.jumps += 1;
      tone(540);
    }
  };
  canvas.addEventListener("pointerdown", jump);

  const stop = loop((dt) => {
    const { width, height } = view.size();
    const ctx = view.ctx;
    state.ground = height * 0.78;
    const px = width * 0.24;
    if (state.started && !state.over) {
      state.time -= dt;
      state.speed = Math.min(560, state.speed + dt * 8);
      state.dist += state.speed * dt;
      state.vy += 2100 * dt;
      state.y += state.vy * dt;
      if (state.y >= 0) {
        state.y = 0;
        state.vy = 0;
        state.jumps = 0;
      }
      state.spawn -= dt;
      if (state.spawn <= 0) {
        state.spawn = 0.85 + Math.random() * 0.7;
        if (Math.random() > 0.35) {
          state.obstacles.push({ x: width + 40, kind: "crate", w: 36, h: 36 });
        } else {
          state.obstacles.push({ x: width + 40, kind: "cheese", w: 22, h: 18, lift: 70 + Math.random() * 40 });
        }
      }
      for (const item of state.obstacles) item.x -= state.speed * dt;
      const ratTop = state.ground + state.y - 46;
      const ratBox = { l: px - 16, r: px + 18, t: ratTop, b: state.ground + state.y - 4 };
      state.obstacles = state.obstacles.filter((item) => {
        const top = state.ground - (item.kind === "cheese" ? item.lift : item.h);
        const box = { l: item.x, r: item.x + item.w, t: top, b: top + item.h };
        const hit = ratBox.r > box.l && ratBox.l < box.r && ratBox.b > box.t && ratBox.t < box.b;
        if (hit && item.kind === "cheese") {
          state.score += 15;
          tone(800);
          return false;
        }
        if (hit && item.kind === "crate") {
          state.over = true;
          state.score += Math.floor(state.dist / 20);
          onEnd(state.score);
          return false;
        }
        return item.x > -80;
      });
      if (state.time <= 0 && !state.over) {
        state.over = true;
        state.score += Math.floor(state.dist / 20) + 40;
        onEnd(state.score);
      }
    }

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#79e4ff");
    sky.addColorStop(1, "#fff1b8");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ff7ab6";
    ctx.beginPath();
    ctx.arc(width * 0.8, height * 0.22, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7d5cff";
    ctx.beginPath();
    ctx.moveTo(0, state.ground - 20);
    ctx.quadraticCurveTo(width * 0.3, state.ground - 90, width * 0.55, state.ground - 20);
    ctx.lineTo(0, state.ground);
    ctx.fill();
    ctx.fillStyle = "#ffd15c";
    ctx.fillRect(0, state.ground, width, height - state.ground);
    ctx.fillStyle = "#f0a400";
    for (let x = -((state.dist / 2) % 40); x < width; x += 40) {
      ctx.fillRect(x, state.ground, 20, 6);
    }

    for (const item of state.obstacles) {
      if (item.kind === "crate") {
        ctx.fillStyle = "#ff5a36";
        ctx.fillRect(item.x, state.ground - item.h, item.w, item.h);
        ctx.strokeStyle = "#fff";
        ctx.strokeRect(item.x + 4, state.ground - item.h + 4, item.w - 8, item.h - 8);
      } else {
        ctx.fillStyle = "#ffc933";
        const cy = state.ground - item.lift;
        ctx.beginPath();
        ctx.moveTo(item.x + 11, cy);
        ctx.lineTo(item.x + 22, cy + 16);
        ctx.lineTo(item.x, cy + 16);
        ctx.fill();
      }
    }

    const ry = state.ground + state.y;
    ctx.fillStyle = "#f7f7fb";
    ctx.beginPath();
    ctx.ellipse(px, ry - 24, 20, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 16, ry - 42, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff8a2a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px + 12, ry - 44, 5, 0, Math.PI * 2);
    ctx.arc(px + 22, ry - 44, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#7a5cff";
    ctx.fillRect(px - 8, ry - 20, 14, 10);

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "700 16px Outfit, sans-serif";
    const shown = state.score + (state.over ? 0 : Math.floor(state.dist / 20));
    ctx.fillText(`Score ${shown}`, 12, 24);
    ctx.fillText(`${Math.max(0, Math.ceil(state.time))}s`, width - 48, 24);
    if (!state.started) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, height * 0.38, width, 64);
      ctx.fillStyle = "#fff";
      ctx.font = "700 20px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Tap to jump", width / 2, height * 0.38 + 40);
      ctx.textAlign = "left";
    }
  });

  return { destroy: () => { stop(); view.destroy(); }, jump };
}

export function mountStar(canvas, { onEnd }) {
  const view = prep(canvas);
  const state = {
    started: false,
    over: false,
    time: 40,
    score: 0,
    stars: [],
    spawn: 0.4,
  };
  const tap = () => {
    if (state.over) return;
    state.started = true;
    const { width, height } = view.size();
    const angle = Math.sin(performance.now() / 420) * 0.9;
    const rx = width * 0.5 + Math.sin(angle) * width * 0.34;
    const ry = height * 0.42 + Math.cos(angle) * 20;
    const hit = state.stars.find((star) => !star.got && Math.hypot(star.x - rx, star.y - ry) < 46);
    if (hit) {
      hit.got = true;
      state.score += hit.gold ? 25 : 10;
      tone(hit.gold ? 880 : 640);
    } else tone(180);
  };
  canvas.addEventListener("pointerdown", tap);
  const stop = loop((dt) => {
    const { width, height } = view.size();
    const ctx = view.ctx;
    if (state.started && !state.over) {
      state.time -= dt;
      state.spawn -= dt;
      if (state.spawn <= 0) {
        state.spawn = 0.7;
        state.stars.push({
          x: width * (0.2 + Math.random() * 0.6),
          y: height * (0.22 + Math.random() * 0.35),
          gold: Math.random() > 0.82,
          got: false,
        });
      }
      if (state.time <= 0) {
        state.over = true;
        onEnd(state.score);
      }
    }
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#14205c");
    sky.addColorStop(1, "#ff8a3d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff6c2";
    ctx.beginPath();
    ctx.arc(width * 0.78, height * 0.16, 28, 0, Math.PI * 2);
    ctx.fill();
    const angle = Math.sin(performance.now() / 420) * 0.9;
    const pivotX = width * 0.5;
    const pivotY = height * 0.12;
    const rx = pivotX + Math.sin(angle) * width * 0.34;
    const ry = height * 0.42;
    ctx.strokeStyle = "#f4efe4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    for (const star of state.stars) {
      if (star.got) continue;
      ctx.fillStyle = star.gold ? "#fff1a8" : "#ffc400";
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.gold ? 16 : 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#7a5a48";
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(rx - 6, ry - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e23b3b";
    ctx.beginPath();
    ctx.moveTo(rx - 8, ry + 8);
    ctx.lineTo(rx - 26, ry + 28);
    ctx.lineTo(rx, ry + 16);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, 36);
    ctx.fillStyle = "#fff";
    ctx.font = "700 16px Outfit, sans-serif";
    ctx.fillText(`Score ${state.score}`, 12, 24);
    ctx.fillText(`${Math.max(0, Math.ceil(state.time))}s`, width - 48, 24);
    if (!state.started) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, height * 0.55, width, 64);
      ctx.fillStyle = "#fff";
      ctx.font = "700 20px Outfit, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Tap when he meets a star", width / 2, height * 0.55 + 40);
      ctx.textAlign = "left";
    }
  });
  return () => {
    stop();
    view.destroy();
  };
}
