# Rat Force Comics

A static comic site for David and his family. It is plain HTML, CSS, and JavaScript, so GitHub Pages can serve it from the repository root with no build step.

After this is on `main`, the site is at <https://lizethbran13-cmyk.github.io/rat-force-comics/>.

## Turn on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the repository root whenever `main` changes.

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.

The next push to `main` (or the **Deploy GitHub Pages** action, run by hand) publishes the site.

If you would rather not use Actions: set **Source** to **Deploy from a branch**, branch **main**, folder **/ (root)**. A `.nojekyll` file is already in the root so Jekyll will not rewrite the files. Use only one of these two methods. If you deploy from the branch, disable `.github/workflows/pages.yml` so both do not try to publish.

To look at the site on your own computer, from the repository root:

```bash
python3 -m http.server 4173
```

Then open <http://127.0.0.1:4173>. Paths are relative, so the site also works when Pages hosts it in a project subpath.

## What is here

- **Home** shows the latest readable issue, the next Rat Force Fridays, and the series list.
- **Shelf** is a 3D shelf. Swipe to pan, then tap a book to pull it into the reader.
- **Reader** is a lit 3D book. Drag to orbit the closed comic, tap to open it, and swipe to curl a page around the spine. **Straight on** snaps to a flat reading view. **Panels** zooms into a band of the page. **Read Only** shows the same pages flat, with speech bubbles as HTML. The choice is remembered. If WebGL is missing, Read Only is used. **Full screen** uses the browser full-screen mode.
- The header carries a beta mark, and the first visit after the Grok Comics update opens What's New. A daily visit adds 5 Redo Points. Reading streaks and badges add a few more. Star Swing is the fourth arcade game.
- **Shop** sells comics and 3D accessories for Redo Points.
- **Arcade** has Cheese Catch, Maze Run, and Roof Runner.
- **Ideas** stores suggestions on this phone and can open a prefilled GitHub issue.
- **Team** introduces Luna, Pi-rat, and Snowie. There are three rats.

The interface is pure black (`#000`) and white, with one gold accent on buttons and the points chip. Color belongs to the comic art, the covers, the arcade, and the 3D pieces.

## Redo Points

Redo Points live in `localStorage` under `ratforce-redo-v1`. Nothing is sent to a server.

- A new reader starts with **40 Redo Points**.
- **Issue 1 is always free**, even if a price is written in the catalog. A price of 0 is free too.
- Finishing a comic (every page opened, once per comic) adds **15 Redo Points**.
- Arcade scores convert to Redo Points, capped at **25 Redo Points per day**:
  - Cheese Catch: 1 point per 20 score
  - Maze Run: 1 point per 15 score
  - Roof Runner: 1 point per 25 score
- Buying a comic or an accessory spends points. Purchases and equipped gear stay after a reload.
- Equipped shelf decorations show on the shelf. Equipped reader themes draw an edge on the book. Equipped wearables show on the team models.

## Release calendar

New Rat Force comics come out every other Friday. The first date on the calendar is **Friday, December 4, 2026**, then every 14 days. The home page lists the next dates. An issue in the catalog with `"status": "upcoming"` is named on its release date when the dates match.

## How another comic gets added

Do not replace `comics/sample-000`. Add a new folder and a row in `comics/index.json`. The site loads that file at runtime and skips an entry whose `comic.json` is not there yet (upcoming rows can stay, so the date still shows).

`comics/index.json`:

```json
{
  "series": [
    {
      "id": "rat-force",
      "title": "Rat Force",
      "description": "...",
      "cover": "path"
    }
  ],
  "comics": [
    {
      "id": "rat-force-001",
      "series": "rat-force",
      "issue": 1,
      "title": "...",
      "releaseDate": "YYYY-MM-DD",
      "price": 0,
      "cover": "comics/rat-force-001/cover.jpg",
      "description": "...",
      "status": "released"
    }
  ]
}
```

`status` is `"released"`, `"upcoming"`, or `"sample"`.

`comics/<id>/comic.json`:

```json
{
  "id": "...",
  "title": "...",
  "pages": [
    {
      "image": "comics/<id>/p01.jpg",
      "bubbles": [
        {
          "type": "speech",
          "speaker": "Luna",
          "text": "...",
          "x": 12,
          "y": 8,
          "w": 30,
          "tail": { "x": 20, "y": 30 }
        }
      ]
    }
  ]
}
```

`x`, `y`, `w`, and `tail` are percentages of the page width and height, from the top left. Bubble height grows with the text. `type` is `speech`, `thought`, `caption`, or `sfx`. `speaker` is a name or `null`. `tail` may be `null`.

Page art is a portrait JPG with the panels drawn in the picture and **no words**. Issue 1 is 3:4 (1152×1536). The reader sizes the book from each image’s own width and height. Speech, thought, and caption text is Comic Neue at 16px when the page is 1152px wide, and it scales with the page so the bubbles stay the height they were written for. The site draws every word so the text stays sharp and can be edited.

Optional `panels` on a page (`[{ "x", "y", "w", "h" }]`, same percentage space) tell **Panels** zoom where to land. Without them, the reader splits the page into three horizontal bands.

The sample issue `comics/sample-000` has `"status": "sample"`. It is hidden from the shelf once any other readable issue exists (anything that is not `sample` or `upcoming` and has a `comic.json`).

Cover and page paths in the JSON are relative to the site root, such as `comics/rat-force-001/cover.jpg`.
