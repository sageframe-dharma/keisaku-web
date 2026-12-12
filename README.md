# Keisaku

A project site for Andrew Todd Marcus’s Keisaku, with a six-project explorer, a diagram of its sources, and two screenshots from the local application.

## View the site

With Node.js 22 or newer installed, run:

```sh
npm ci
npm run build
```

Open `_site/index.html` in a browser. The project records, chain index, document passages, screenshots, and fonts work directly from disk. A reader can request the full text of an excerpted document from GitHub. For a preview that rebuilds after edits, run `npm run dev` and open the address Eleventy prints.

## Sources

The explorer reads `data/projects.json` at build time. Each entry links to the public Git revision used. See [the snapshot notes](data/README.md) for field definitions and how Keisaku handled missing session records.

The explorer opens with Sharibako’s seed. Choose a Kamae stage or an individual ho to read it in place. Each document also has a standalone reading page and a link to its pinned public original. The Project record view holds the project facts and session handoff.

The dashboard images show Keisaku’s Projects view and Ho chain pane rendered from isolated public copies of m4Bookmaker, Sharibako, and *, Actually. The chain pane shows Sharibako’s build documents. The capture uses the December 11 snapshot and Keisaku revision `0dc3388`.

The source illustration is in `art/plates.html`. The site serves a raster export so it also displays with JavaScript disabled.

## Check a change

```sh
npx playwright install chromium
npm run lint
npm test
```

The browser checks cover project selection, source links, dashboard image enlargement, keyboard use, phone layouts, and the page with JavaScript disabled. Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Google Chrome.
