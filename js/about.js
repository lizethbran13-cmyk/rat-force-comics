import { itemEquipped } from "./store.js";
import { mountView, showFallback } from "./preview3d.js";

import { el, mountChrome } from "./ui.js";

mountChrome();

const team = [
  {
    id: "luna",
    name: "Luna",
    role: "Captain Whiskers · the leader",
    copy: "Luna keeps the other two brave and together. When the grand cheese goes missing, her paw is the first one on the roof.",
  },
  {
    id: "pirate",
    name: "Pi-rat",
    role: "The Rogue",
    copy: "One eye, one eyepatch, and a nose for a sneaky trail. Pi-rat slips through the alleys and still comes back for the team.",
  },
  {
    id: "snow",
    name: "Snowie",
    role: "The Brain",
    copy: "Goggles down, gadgets ready. Snowie builds the trackers and tools that get Rat Force in and out of trouble.",
  },
];

const root = document.querySelector("#team");
const stops = [];

function tick(model, time) {
  const parts = model.userData.parts;
  if (!parts) return;
  const fancyPatch = itemEquipped("eyepatch");
  const fancyGoggles = itemEquipped("goggles");
  parts.cape.visible = parts.kind === "luna" && itemEquipped("cape");
  parts.patch.visible = parts.kind === "pirate" && fancyPatch;
  parts.basicPatch.visible = parts.kind === "pirate" && !fancyPatch;
  parts.goggles.visible = parts.kind === "snow";
  if (parts.glass) parts.glass.emissiveIntensity = parts.kind === "snow" && fancyGoggles ? 1.4 : 0.35;
  model.position.y = Math.sin(time * 0.0022) * 0.05;
  model.rotation.y = Math.sin(time * 0.0008) * 0.7;
  parts.earL.rotation.z = Math.sin(time * 0.004) * 0.12;
  parts.earR.rotation.z = Math.sin(time * 0.004 + 0.4) * -0.12;
  const blink = Math.sin(time * 0.0025) > 0.985 ? 0.08 : 1;
  parts.eyeL.scale.y = blink;
  parts.eyeR.scale.y = blink;
}

for (const rat of team) {
  const canvas = el("canvas", { "aria-label": `${rat.name}, spinning` });
  const viewer = el("div", { class: "viewer" }, canvas);
  root.append(el("article", { class: "card team-card" },
    viewer,
    el("h2", {}, rat.name),
    el("p", { class: "role" }, rat.role),
    el("p", {}, rat.copy)
  ));
  const stop = mountView(canvas, { character: rat.id, tick });
  if (!stop) showFallback(canvas, rat.name);
  else stops.push(stop);
}

window.addEventListener("pagehide", () => stops.forEach((stop) => stop()));
