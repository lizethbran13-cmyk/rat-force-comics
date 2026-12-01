export const ITEMS = [
  {
    id: "cape",
    name: "Captain Whiskers Cape",
    price: 30,
    kind: "wear",
    who: "luna",
    blurb: "A hero cape for Luna. It shows on your profile and on the team page.",
  },
  {
    id: "eyepatch",
    name: "Pi-rat's Eyepatch",
    price: 20,
    kind: "wear",
    who: "pirate",
    blurb: "A gold-trim eyepatch for Pi-rat. The fancy one.",
  },
  {
    id: "goggles",
    name: "Snowie's Goggles",
    price: 25,
    kind: "wear",
    who: "snow",
    blurb: "Upgraded goggles for Snowie, with a brighter glow.",
  },
  {
    id: "cheese-wheel",
    name: "Cheese Wheel",
    price: 15,
    kind: "decor",
    blurb: "Parks a cheese wheel on your comic shelf.",
  },
  {
    id: "gold-edge",
    name: "Gold Reader Theme",
    price: 20,
    kind: "theme",
    theme: "gold",
    blurb: "Draws a gold edge around the comic while you read.",
  },
  {
    id: "moon-edge",
    name: "Moon Reader Theme",
    price: 20,
    kind: "theme",
    theme: "moon",
    blurb: "Draws a moon-blue edge around the comic while you read.",
  },
];

export function findItem(id) {
  return ITEMS.find((item) => item.id === id) || null;
}

export function siblingIds(id) {
  const item = findItem(id);
  if (!item || item.kind === "wear") return [];
  return ITEMS.filter((other) => other.kind === item.kind && other.id !== id).map((other) => other.id);
}

export function equippedTheme(isEquipped) {
  const theme = ITEMS.find((item) => item.kind === "theme" && isEquipped(item.id));
  return theme?.theme || "";
}
