import * as THREE from "three";
import { coverLabel } from "./pageart.js";

function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#8a4e2a");
  gradient.addColorStop(0.5, "#c47a45");
  gradient.addColorStop(1, "#6a3418");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#4a2412";
  for (let i = 0; i < 28; i += 1) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(0, 8 + i * 9);
    ctx.bezierCurveTo(140, 4 + i * 9, 300, 16 + i * 9, 512, 6 + i * 9);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function loadCover(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    new THREE.TextureLoader().load(url, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      resolve(texture);
    }, undefined, () => resolve(null));
  });
}

function makeLock() {
  const group = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc400, metalness: 0.8, roughness: 0.25, clearcoat: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), gold);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 8, 16, Math.PI), gold);
  shackle.position.y = 0.08;
  shackle.rotation.z = Math.PI;
  group.add(body, shackle);
  return group;
}

function makeCheese() {
  const group = new THREE.Group();
  const cheese = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.08, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xffc933, roughness: 0.45, clearcoat: 0.3 })
  );
  cheese.rotation.z = Math.PI / 2;
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: 0xc47d12, roughness: 0.6 })
  );
  hole.rotation.z = Math.PI / 2;
  hole.position.set(0.04, 0.04, 0.02);
  group.add(cheese, hole);
  return group;
}

export async function mountShelf(canvas, { books, decorated, onOpen, onLocked }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: false,
  });
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.15, 4.6);
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.6);
  key.position.set(2, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88b7ff, 0.8);
  rim.position.set(-4, 2, -2);
  scene.add(rim);
  scene.add(new THREE.PointLight(0xffc400, 6, 10));

  const wood = new THREE.MeshPhysicalMaterial({
    map: woodTexture(),
    roughness: 0.55,
    clearcoat: 0.18,
    clearcoatRoughness: 0.4,
  });
  const shelf = new THREE.Group();
  scene.add(shelf);
  for (const y of [0.35, -1.05]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 0.85), wood);
    plank.position.set(0, y, 0);
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.04, 0.04),
      new THREE.MeshPhysicalMaterial({ color: 0xffc400, metalness: 0.6, roughness: 0.3 })
    );
    lip.position.set(0, y + 0.06, 0.42);
    shelf.add(plank, lip);
  }
  for (const x of [-3.4, 3.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.7), wood);
    post.position.set(x, -0.6, 0);
    shelf.add(post);
  }

  const meshes = [];
  const span = Math.max(1.15, books.length > 1 ? 1.15 : 0);
  books.forEach((book, i) => {
    const row = i < 4 ? 0 : 1;
    const column = i % 4;
    const count = Math.min(4, books.length - row * 4);
    const x = (column - (count - 1) / 2) * span;
    const y = row === 0 ? 0.4 : -1.0;
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    group.userData.book = book;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 1.05, 0.14),
      new THREE.MeshStandardMaterial({ color: book.locked ? 0x1a2744 : 0xf4efe4, roughness: 0.6 })
    );
    body.position.y = 0.52;
    group.add(body);
    const cover = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 1.0),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.55, clearcoatRoughness: 0.25 })
    );
    cover.position.set(0, 0.52, 0.075);
    group.add(cover);
    if (book.locked) {
      const lock = makeLock();
      lock.position.set(0.2, 0.85, 0.16);
      lock.scale.setScalar(0.7);
      group.add(lock);
    }
    shelf.add(group);
    meshes.push({ group, cover, home: group.position.clone() });
    loadCover(book.cover).then((texture) => {
      if (texture) {
        cover.material.map = texture;
        cover.material.needsUpdate = true;
      } else {
        const label = new THREE.CanvasTexture(coverLabel(book.title, book.kicker || "Soon"));
        label.colorSpace = THREE.SRGBColorSpace;
        cover.material.map = label;
        cover.material.needsUpdate = true;
      }
    });
  });

  if (decorated) {
    const cheese = makeCheese();
    cheese.position.set(2.3, 0.52, 0.1);
    shelf.add(cheese);
  }

  let alive = true;
  let targetX = 0;
  let pull = null;
  const resize = () => {
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 520 ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let drag = null;

  canvas.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, y: event.clientY, moved: false, id: event.pointerId };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    targetX = Math.max(-2.4, Math.min(2.4, targetX - dx * 0.004));
    drag.x = event.clientX;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!drag || drag.moved || pull) {
      drag = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(meshes.map((item) => item.group), true);
    drag = null;
    if (!hits.length) return;
    let node = hits[0].object;
    while (node && !node.userData.book) node = node.parent;
    const chosen = meshes.find((item) => item.group === node);
    if (!chosen) return;
    const book = chosen.group.userData.book;
    if (book.locked) {
      chosen.group.userData.shake = 1;
      onLocked?.(book);
      return;
    }
    pull = { item: chosen, t: 0 };
  });

  const loop = () => {
    if (!alive) return;
    camera.position.x += (targetX - camera.position.x) * 0.08;
    camera.lookAt(camera.position.x, 0.2, 0);
    for (const item of meshes) {
      const shake = item.group.userData.shake || 0;
      item.group.position.x = item.home.x + Math.sin(performance.now() * 0.04) * shake * 0.03;
      if (shake) item.group.userData.shake = Math.max(0, shake - 0.04);
      const lifted = pull?.item === item;
      const aimY = item.home.y + (lifted ? 0.35 : 0);
      const aimZ = lifted ? 1.15 : 0;
      item.group.position.y += (aimY - item.group.position.y) * 0.12;
      item.group.position.z += (aimZ - item.group.position.z) * 0.1;
      item.group.rotation.y = lifted ? -0.35 : -0.18;
    }
    if (pull) {
      pull.t += 1;
      if (pull.t > 28) {
        const book = pull.item.group.userData.book;
        pull = null;
        onOpen?.(book);
      }
    }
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
