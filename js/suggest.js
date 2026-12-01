import { addSuggestion, getState, removeSuggestion, subscribe } from "./store.js";
import { el, mountChrome, toast } from "./ui.js";

mountChrome();

const form = document.querySelector("#idea-form");
const list = document.querySelector("#ideas");
const CATEGORIES = ["Story", "Character", "Gadget", "Arcade", "Art", "Other"];

function issueUrl(item) {
  const title = `Suggestion: ${item.category} — ${item.idea.slice(0, 60)}`;
  const body = [
    "### Suggestion",
    "",
    item.idea,
    "",
    `**Category:** ${item.category}`,
    item.name ? `**From:** ${item.name}` : "**From:** (anonymous)",
    "",
    "_Sent from the Rat Force Comics suggestion box._",
  ].join("\n");
  const url = new URL("https://github.com/lizethbran13-cmyk/rat-force-comics/issues/new");
  url.searchParams.set("title", title);
  url.searchParams.set("body", body);
  url.searchParams.set("labels", "suggestion");
  return url.toString();
}

function paint() {
  const items = getState().suggestions;
  if (!items.length) {
    list.replaceChildren(el("p", { class: "empty" }, "No ideas yet. The box is empty and waiting."));
    return;
  }
  list.replaceChildren(...items.map((item) => {
    const when = new Date(item.created);
    const stamp = Number.isNaN(when.getTime())
      ? ""
      : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(when);
    return el("article", { class: "sug" },
      el("header", {},
        el("span", {}, item.category),
        el("span", {}, item.name ? item.name : "Anonymous")
      ),
      el("p", {}, item.idea),
      el("p", {}, stamp),
      el("div", { class: "actions" },
        el("a", { class: "btn", href: issueUrl(item), target: "_blank", rel: "noreferrer" }, "Send to the team"),
        el("button", {
          class: "btn ghost",
          type: "button",
          onclick: () => removeSuggestion(item.id),
        }, "Remove")
      )
    );
  }));
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const idea = String(data.get("idea") || "").trim();
  if (!idea) {
    toast("Write an idea first.");
    return;
  }
  const category = CATEGORIES.includes(data.get("category")) ? data.get("category") : "Other";
  addSuggestion({ name: data.get("name"), idea, category });
  form.reset();
  toast("Saved on this phone.");
});

subscribe(paint);
paint();
