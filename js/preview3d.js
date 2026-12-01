import * as THREE from "three";

function mat(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.42,
    metalness: extra.metalness || 0.04,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    ...extra,
  });
}

function makeRat(kind) {
  const palette = {
    luna: { fur: 0xd7b89a, belly: 0xf6e7d4, eye: 0x2f6bff, podium: 0xe23b3b },
    pirate: { fur: 0x7a5a48, belly: 0xe7cbb0, eye: 0xf5c542, podium: 0x1f9d55 },
    snow: { fur: 0xf5f7fb, belly: 0xffffff, eye: 0x1a7bff, podium: 0x7a5cff },
  }[kind];
  const group = new THREE.Group();
  const fur = mat(palette.fur);
  const bellyMat = mat(palette.belly);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 28, 20), fur);
  body.scale.set(0.86, 1.05, 0.74);
  body.position.y = 0.12;
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), bellyMat);
  tummy.scale.set(0.75, 0.95, 0.42);
  tummy.position.set(0, 0.02, 0.28);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), fur);
  head.position.set(0, 0.74, 0.14);
  const earGeo = new THREE.SphereGeometry(0.15, 16, 12);
  const earL = new THREE.Mesh(earGeo, fur);
  earL.position.set(-0.22, 1.04, 0.02);
  const earR = new THREE.Mesh(earGeo, fur);
  earR.position.set(0.22, 1.04, 0.02);
  const innerMat = mat(0xf4a6b8);
  const inL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), innerMat);
  inL.position.set(-0.22, 1.02, 0.1);
  const inR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), innerMat);
  inR.position.set(0.22, 1.02, 0.1);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), bellyMat);
  snout.scale.set(1.15, 0.75, 1.25);
  snout.position.set(0, 0.64, 0.4);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mat(0xff5d8f));
  nose.position.set(0, 0.68, 0.52);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.02), mat(0xffffff));
  tooth.position.set(0.02, 0.58, 0.5);
  const tooth2 = tooth.clone();
  tooth2.position.x = -0.02;

  function eye(x) {
    const g = new THREE.Group();
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), mat(0xffffff));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mat(palette.eye));
    pupil.position.z = 0.042;
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), mat(0xffffff));
    shine.position.set(0.018, 0.018, 0.06);
    g.add(white, pupil, shine);
    g.position.set(x, 0.8, 0.4);
    return g;
  }
  const eyeL = eye(-0.12);
  const eyeR = eye(0.12);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.038, 8, 18, Math.PI * 1.2), fur);
  tail.position.set(0.02, 0.2, -0.36);
  tail.rotation.set(0.4, 0.4, -0.9);
  const footGeo = new THREE.SphereGeometry(0.1, 12, 10);
  const footL = new THREE.Mesh(footGeo, fur);
  footL.scale.set(1.35, 0.5, 1.6);
  footL.position.set(-0.18, -0.4, 0.14);
  const footR = footL.clone();
  footR.position.x = 0.18;

  const whiskerMat = mat(0xffffff);
  const whiskers = new THREE.Group();
  for (const side of [-1, 1]) {
    for (const lift of [-0.04, 0, 0.04]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 4), whiskerMat);
      w.rotation.z = Math.PI / 2;
      w.rotation.y = side * 0.3;
      w.position.set(side * 0.2, 0.64 + lift, 0.42);
      whiskers.add(w);
    }
  }

  group.add(body, tummy, head, earL, earR, inL, inR, snout, nose, tooth, tooth2, eyeL, eyeR, tail, footL, footR, whiskers);

  if (kind === "luna") {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 18), mat(0xe23b3b));
    scarf.rotation.x = Math.PI / 2.2;
    scarf.position.set(0, 0.4, 0.1);
    group.add(scarf);
  }
  if (kind === "pirate") {
    const bandana = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 4), mat(0x1f9d55));
    bandana.position.set(0, 1.08, 0);
    bandana.rotation.y = Math.PI / 4;
    group.add(bandana);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 16), mat(0xffc400, { metalness: 0.7, roughness: 0.25 }));
    hoop.position.set(0.28, 0.66, 0.18);
    hoop.rotation.y = 0.6;
    group.add(hoop);
  }

  const cape = new THREE.Group();
  const cloth = new THREE.Mesh(
    new THREE.ConeGeometry(0.48, 0.9, 18, 1, true),
    mat(0xe23b3b, { side: THREE.DoubleSide, roughness: 0.72 })
  );
  cloth.position.set(0, 0.18, -0.2);
  cloth.rotation.x = 0.35;
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.04, 8, 18),
    mat(0xffc400, { metalness: 0.45, roughness: 0.3 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.55, -0.02);
  cape.add(cloth, collar);
  cape.visible = false;
  group.add(cape);

  const patch = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 18), mat(0x111111));
  disc.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.08, 0.012, 8, 20),
    mat(0xffc400, { metalness: 0.65, roughness: 0.25 })
  );
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 24, Math.PI * 1.1), mat(0x111111));
  strap.rotation.z = Math.PI / 2;
  strap.rotation.y = 0.5;
  patch.add(disc, rim, strap);
  patch.position.set(-0.12, 0.8, 0.46);
  patch.visible = false;
  group.add(patch);

  const basicPatch = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), mat(0x141414));
  basicPatch.position.set(-0.12, 0.8, 0.49);
  basicPatch.visible = kind === "pirate";
  group.add(basicPatch);

  const frame = mat(0xff8a2a);
  const glass = mat(0x8ad8ff, { roughness: 0.12, metalness: 0.15, emissive: 0x083048, emissiveIntensity: 0.35 });
  const goggles = new THREE.Group();
  function lens(x) {
    const bit = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 8, 18), frame);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.066, 16), glass);
    pane.position.z = 0.012;
    bit.add(ring, pane);
    bit.position.x = x;
    return bit;
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), frame);
  bridge.rotation.z = Math.PI / 2;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 20, Math.PI), frame);
  band.rotation.x = Math.PI;
  band.position.set(0, 0.02, -0.12);
  goggles.add(lens(-0.11), lens(0.11), bridge, band);
  goggles.position.set(0, 0.8, 0.42);
  goggles.visible = kind === "snow";
  group.add(goggles);

  const podium = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 0.16, 28), mat(palette.podium));
  podium.position.y = -0.52;
  group.add(podium);

  group.userData.parts = { cape, patch, basicPatch, goggles, glass, eyeL, eyeR, earL, earR, kind };
  return group;
}

function makeItem(id) {
  const group = new THREE.Group();
  if (id === "cape") {
    const cloth = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 1.45, 22, 1, true),
      mat(0xe23b3b, { side: THREE.DoubleSide, roughness: 0.7 })
    );
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.07, 12, 24),
      mat(0xffc400, { metalness: 0.55, roughness: 0.28 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.68;
    group.add(cloth, collar);
  } else if (id === "eyepatch") {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 24), mat(0x161616));
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.045, 10, 28),
      mat(0xffc400, { metalness: 0.7, roughness: 0.22 })
    );
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 8, 28, Math.PI * 1.15), mat(0x111111));
    strap.rotation.z = 0.4;
    group.add(disc, rim, strap);
  } else if (id === "goggles") {
    const frame = mat(0xff8a2a);
    const glass = mat(0x7fd4ff, { roughness: 0.1, metalness: 0.2, emissive: 0x0a3a66, emissiveIntensity: 0.8 });
    function lens(x) {
      const bit = new THREE.Group();
      bit.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 10, 24), frame));
      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), glass);
      pane.position.z = 0.02;
      bit.add(pane);
      bit.position.x = x;
      return bit;
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8), frame);
    bridge.rotation.z = Math.PI / 2;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 24, Math.PI), frame);
    band.position.z = -0.08;
    group.add(lens(-0.36), lens(0.36), bridge, band);
  } else if (id === "cheese-wheel") {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.38, 32), mat(0xffc933, { roughness: 0.65 }));
    const rind = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 28), mat(0xe2a400));
    rind.rotation.x = Math.PI / 2;
    const holeMat = mat(0xc47d12);
    for (const [x, z] of [[0.2, 0.15], [-0.22, 0.05], [0.05, -0.24]]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 12), holeMat);
      hole.position.set(x, 0, z);
      group.add(hole);
    }
    group.add(wheel, rind);
  } else if (id === "gold-edge" || id === "moon-edge") {
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.18), mat(0xfffdf8));
    const coverColor = id === "gold-edge" ? 0xffc400 : 0x3aa0ff;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.22, 0.08), mat(coverColor, { metalness: 0.35, roughness: 0.35 }));
    cover.position.z = 0.1;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.22, 0.22), mat(coverColor, { metalness: 0.35, roughness: 0.35 }));
    spine.position.x = -0.46;
    group.add(pages, cover, spine);
  }
  return group;
}

export function mountView(canvas, { item, character, tick } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false,
    });
  } catch {
    return null;
  }
  const gl = renderer.getContext();
  if (!gl) {
    renderer.dispose();
    return null;
  }
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.55, character ? 4.4 : 3.6);
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ecbff, 0.85);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffd27a, 0.35);
  fill.position.set(0, 1, 3);
  scene.add(fill);

  const root = character ? makeRat(character) : makeItem(item);
  scene.add(root);

  let alive = true;
  const resize = () => {
    const width = canvas.clientWidth || 300;
    const height = canvas.clientHeight || 220;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let dragging = false;
  let lastX = 0;
  root.userData.yaw = 0;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (event) => {
    dragging = true;
    lastX = event.clientX;
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    root.userData.yaw += (event.clientX - lastX) * 0.01;
    lastX = event.clientX;
  });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointercancel", () => { dragging = false; });

  const loop = (time) => {
    if (!alive) return;
    if (!dragging) root.userData.yaw += 0.01;
    if (tick) tick(root, time);
    else root.rotation.x = Math.sin(time * 0.0007) * 0.18;
    root.rotation.y = root.userData.yaw;
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return () => {
    alive = false;
    observer.disconnect();
    renderer.dispose();
  };
}

export function showFallback(canvas, label) {
  const note = document.createElement("p");
  note.className = "viewer-fallback";
  note.textContent = label;
  canvas.replaceWith(note);
}
