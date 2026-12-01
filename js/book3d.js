import * as THREE from "three";
import { paintPage } from "./pageart.js";

const PAGE_W = 1.72;

function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: false,
  });
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

function bend(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.curl = uniforms.curl;
    shader.uniforms.pageWidth = uniforms.pageWidth;
    if (!shader.vertexShader.includes("#include <begin_vertex>")) {
      console.error("page curl shader hook missed begin_vertex");
    }
    shader.vertexShader = `uniform float curl;\nuniform float pageWidth;\n${shader.vertexShader}`
      .replace(
        "#include <beginnormal_vertex>",
        `float thetaN = clamp(position.x / pageWidth, 0.0, 1.0) * curl;
        vec3 objectNormal = vec3(-sin(thetaN), 0.0, cos(thetaN));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`
      )
      .replace(
        "#include <begin_vertex>",
        `float thetaV = clamp(position.x / pageWidth, 0.0, 1.0) * curl;
        vec3 transformed = vec3(position.x * cos(thetaV), position.y, position.x * sin(thetaV));`
      );
  };
  material.customProgramCacheKey = () => `curl-${material.uuid}`;
}

function canvasTexture(canvas, renderer) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

async function textureFor(page, renderer, cache) {
  if (!page) return null;
  if (cache.has(page)) return cache.get(page);
  const painted = await paintPage(page, 1152);
  const texture = canvasTexture(painted.canvas, renderer);
  const value = { texture, aspect: painted.aspect };
  cache.set(page, value);
  return value;
}

export async function mountBook(canvas, options) {
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.08, 40);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4);
  key.position.set(2.4, 4.2, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ec8ff, 0.9);
  rim.position.set(-3.2, 1.6, -2.2);
  scene.add(rim);
  const fill = new THREE.PointLight(0xffc400, 4, 12);
  fill.position.set(0.2, 0.4, 2.4);
  scene.add(fill);

  const cache = new Map();
  const first = await textureFor(options.pages[options.start || 0], renderer, cache);
  const aspect = first?.aspect || 0.75;
  const pageH = PAGE_W / aspect;
  const uniforms = {
    curl: { value: 0 },
    pageWidth: { value: PAGE_W },
  };

  const book = new THREE.Group();
  scene.add(book);

  const edgeCanvas = document.createElement("canvas");
  edgeCanvas.width = 64;
  edgeCanvas.height = 256;
  const edgeCtx = edgeCanvas.getContext("2d");
  edgeCtx.fillStyle = "#f6f0e4";
  edgeCtx.fillRect(0, 0, 64, 256);
  for (let y = 4; y < 256; y += 5) {
    edgeCtx.fillStyle = y % 10 === 0 ? "#e4d8c4" : "#fffdf8";
    edgeCtx.fillRect(0, y, 64, 2);
  }
  const edgeTex = canvasTexture(edgeCanvas, renderer);
  edgeTex.wrapS = THREE.RepeatWrapping;
  edgeTex.wrapT = THREE.RepeatWrapping;

  const paperMat = new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.72, color: 0xfffaf2 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W * 0.985, pageH * 0.985, 0.16), paperMat);
  book.add(block);

  const theme = options.theme === "gold" ? 0xffc400 : options.theme === "moon" ? 0x3aa0ff : 0xf4efe4;
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: theme,
    roughness: 0.28,
    metalness: options.theme ? 0.65 : 0.05,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
  });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.045, pageH + 0.045, 0.02), rimMat);
  frame.position.z = 0.07;
  book.add(frame);

  let frontMap = first.texture;
  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontMap,
    roughness: 0.38,
    metalness: 0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
    side: THREE.FrontSide,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.85,
    side: THREE.BackSide,
  });
  bend(frontMat, uniforms);
  bend(backMat, uniforms);
  const pageGeo = new THREE.PlaneGeometry(PAGE_W, pageH, 36, 8);
  pageGeo.translate(PAGE_W / 2, 0, 0);
  const curlFront = new THREE.Mesh(pageGeo, frontMat);
  const curlBack = new THREE.Mesh(pageGeo, backMat);
  curlFront.position.set(-PAGE_W / 2, 0, 0.095);
  curlBack.position.copy(curlFront.position);
  book.add(curlFront, curlBack);

  const underMat = new THREE.MeshStandardMaterial({ map: frontMap, roughness: 0.5 });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, pageH), underMat);
  under.position.set(0, 0, 0.09);
  book.add(under);

  const coverTex = options.cover
    ? await new Promise((resolve) => {
        new THREE.TextureLoader().load(options.cover, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 8;
          resolve(tex);
        }, undefined, () => resolve(frontMap));
      })
    : frontMap;
  const coverMat = new THREE.MeshPhysicalMaterial({
    map: coverTex,
    roughness: 0.32,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const board = new THREE.MeshStandardMaterial({ color: 0x1a2744, roughness: 0.45 });
  const spineCanvas = document.createElement("canvas");
  spineCanvas.width = 128;
  spineCanvas.height = 512;
  const spineCtx = spineCanvas.getContext("2d");
  spineCtx.fillStyle = "#1b2a6b";
  spineCtx.fillRect(0, 0, 128, 512);
  spineCtx.fillStyle = "#ffc400";
  spineCtx.fillRect(0, 0, 10, 512);
  spineCtx.save();
  spineCtx.translate(78, 480);
  spineCtx.rotate(-Math.PI / 2);
  spineCtx.fillStyle = "#fff";
  spineCtx.font = "56px Bangers, Impact, sans-serif";
  spineCtx.fillText(options.title || "Rat Force", 0, 0);
  spineCtx.restore();
  const spineTex = canvasTexture(spineCanvas, renderer);
  const spineMat = new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.4 });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.04, pageH + 0.05, 0.035), [
    board, board, board, board, coverMat, board,
  ]);
  const hinge = new THREE.Group();
  hinge.position.set(-PAGE_W / 2, 0, 0.11);
  cover.position.set((PAGE_W + 0.04) / 2, 0, 0);
  hinge.add(cover);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.09, pageH + 0.05, 0.22), spineMat);
  spine.position.set(-PAGE_W / 2 - 0.02, 0, 0.02);
  book.add(hinge, spine);

  const backCanvas = document.createElement("canvas");
  backCanvas.width = 512;
  backCanvas.height = Math.round(512 / aspect);
  const backCtx = backCanvas.getContext("2d");
  backCtx.fillStyle = "#10203c";
  backCtx.fillRect(0, 0, backCanvas.width, backCanvas.height);
  backCtx.fillStyle = "#ffc400";
  backCtx.font = "72px Bangers, Impact, sans-serif";
  backCtx.textAlign = "center";
  backCtx.fillText("RAT FORCE", backCanvas.width / 2, backCanvas.height * 0.42);
  backCtx.fillStyle = "#fff";
  backCtx.font = "700 28px Outfit, sans-serif";
  backCtx.fillText(options.issue || "", backCanvas.width / 2, backCanvas.height * 0.55);
  const backCover = new THREE.Mesh(
    new THREE.BoxGeometry(PAGE_W + 0.04, pageH + 0.05, 0.03),
    new THREE.MeshPhysicalMaterial({
      map: canvasTexture(backCanvas, renderer),
      roughness: 0.4,
      clearcoat: 0.4,
    })
  );
  backCover.position.set(0, 0, -0.1);
  book.add(backCover);

  let index = Math.max(0, Math.min(options.start || 0, options.pages.length - 1));
  let mode = "closed";
  let coverAngle = 0;
  let coverTarget = 0;
  let curl = 0;
  let curlFrom = 0;
  let curlTo = 0;
  let curlT = 1;
  let busy = false;
  const orbit = { theta: 0.62, phi: 1.12, radius: 4.8, targetTheta: 0.62, targetPhi: 1.12, targetRadius: 4.8 };
  let alive = true;

  async function show(i) {
    index = i;
    const current = await textureFor(options.pages[i], renderer, cache);
    const next = options.pages[i + 1] ? await textureFor(options.pages[i + 1], renderer, cache) : current;
    frontMat.map = current.texture;
    frontMat.needsUpdate = true;
    underMat.map = next?.texture || current.texture;
    underMat.needsUpdate = true;
    options.onPage?.(index, options.pages.length);
  }
  await show(index);

  function placeCamera() {
    orbit.theta += (orbit.targetTheta - orbit.theta) * 0.12;
    orbit.phi += (orbit.targetPhi - orbit.phi) * 0.12;
    orbit.radius += (orbit.targetRadius - orbit.radius) * 0.12;
    const sin = Math.sin(orbit.phi);
    camera.position.set(
      orbit.radius * sin * Math.sin(orbit.theta),
      orbit.radius * Math.cos(orbit.phi) + 0.05,
      orbit.radius * sin * Math.cos(orbit.theta)
    );
    camera.lookAt(0, 0, 0);
  }

  function resize() {
    const width = canvas.clientWidth || 300;
    const height = canvas.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 520 ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function openBook() {
    if (mode !== "closed") return;
    mode = "open";
    coverTarget = Math.PI * 0.96;
    orbit.targetTheta = 0.18;
    orbit.targetPhi = 1.38;
    orbit.targetRadius = 3.35;
    options.onStatus?.("open");
  }

  function snapRead() {
    openBook();
    orbit.targetTheta = 0;
    orbit.targetPhi = Math.PI / 2;
    orbit.targetRadius = 2.85;
  }

  function focusBand(band) {
    snapRead();
    const shift = band === 0 ? 0.42 : band === 1 ? 0 : -0.42;
    book.position.y = shift;
    orbit.targetRadius = 1.85;
  }

  function turn(dir) {
    if (busy) return;
    if (mode === "closed") {
      openBook();
      return;
    }
    if (dir > 0 && index >= options.pages.length - 1) return;
    if (dir < 0 && index <= 0) return;
    busy = true;
    const nextIndex = index + dir;
    const prepare = dir > 0
      ? Promise.resolve()
      : textureFor(options.pages[nextIndex], renderer, cache).then((painted) => {
          frontMat.map = painted.texture;
          frontMat.needsUpdate = true;
          underMat.map = cache.get(options.pages[index]).texture;
          underMat.needsUpdate = true;
        });
    prepare.then(() => {
      curlFrom = dir > 0 ? 0 : Math.PI;
      curlTo = dir > 0 ? Math.PI : 0;
      curlT = 0;
      const started = performance.now();
      const duration = 1100;
      const step = (now) => {
        curlT = Math.min(1, (now - started) / duration);
        const eased = 1 - (1 - curlT) ** 3;
        curl = curlFrom + (curlTo - curlFrom) * eased;
        if (curlT < 1) requestAnimationFrame(step);
        else {
          const painted = cache.get(options.pages[nextIndex]);
          if (painted) {
            frontMat.map = painted.texture;
            frontMat.needsUpdate = true;
          }
          curl = 0;
          uniforms.curl.value = 0;
          show(nextIndex).then(() => { busy = false; });
        }
      };
      requestAnimationFrame(step);
    }).catch(() => { busy = false; });
  }

  let pointers = new Map();
  let pinch = 0;
  let lastTap = 0;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: false });
  });
  canvas.addEventListener("pointermove", (event) => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    const dx = event.clientX - point.x;
    const dy = event.clientY - point.y;
    if (Math.hypot(dx, dy) > 8) point.moved = true;
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinch) orbit.targetRadius = Math.min(7, Math.max(1.6, orbit.targetRadius * (pinch / dist)));
      pinch = dist;
      return;
    }
    if (!point.moved) return;
    if (mode === "open" && Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 18) return;
    orbit.targetTheta += dx * 0.007;
    orbit.targetPhi = Math.min(2.4, Math.max(0.45, orbit.targetPhi - dy * 0.005));
    point.x = event.clientX;
    point.y = event.clientY;
  });
  function endPointer(event) {
    const point = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    pinch = 0;
    if (!point || point.moved) {
      if (point?.moved && mode === "open") {
        const dx = event.clientX - point.x;
        if (dx < -36) turn(1);
        else if (dx > 36) turn(-1);
      }
      return;
    }
    const now = performance.now();
    if (now - lastTap < 280) {
      lastTap = 0;
      if (orbit.targetRadius < 2.3) snapRead();
      else {
        openBook();
        orbit.targetRadius = 1.9;
      }
      return;
    }
    lastTap = now;
    if (mode === "closed") {
      openBook();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const place = (event.clientX - rect.left) / rect.width;
    if (place < 0.28) turn(-1);
    else if (place > 0.66) turn(1);
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", (event) => pointers.delete(event.pointerId));

  const loop = () => {
    if (!alive) return;
    coverAngle += (coverTarget - coverAngle) * 0.08;
    hinge.rotation.y = -coverAngle;
    uniforms.curl.value = curl;
    canvas.dataset.curl = curl.toFixed(2);
    canvas.dataset.mode = mode;
    const reveal = mode === "open" ? Math.min(1, coverAngle / 1.2) : 0;
    curlFront.visible = curlBack.visible = under.visible = reveal > 0.35;
    block.position.z = 0;
    placeCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return {
    next: () => turn(1),
    prev: () => turn(-1),
    open: openBook,
    snap: snapRead,
    band: focusBand,
    destroy() {
      alive = false;
      observer.disconnect();
      renderer.dispose();
      cache.forEach((value) => value.texture.dispose());
    },
  };
}
