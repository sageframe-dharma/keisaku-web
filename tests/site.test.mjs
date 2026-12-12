import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import libCoverage from "istanbul-lib-coverage";
import { chromium } from "playwright";
import v8ToIstanbul from "v8-to-istanbul";

const out = resolve("_site");
const projects = JSON.parse(await readFile("data/projects.json", "utf8")).projects;
const chains = JSON.parse(await readFile("data/chains.json", "utf8"));
const types = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const path = resolve(out, `.${req.url === "/" ? "/index.html" : req.url}`);
  try {
    assert.ok(path.startsWith(`${out}/`));
    const bytes = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)] });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});

test("public project site", async (t) => {
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await context.newPage();
  const faults = [];
  page.on("pageerror", (error) => faults.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) faults.push(response.url());
  });
  const coverage = [];
  async function checkpoint() {
    coverage.push(...(await page.coverage.stopJSCoverage()));
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
  }
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);

  await t.test(
    "the first demo opens Sharibako’s source, from its seed to an individual ho",
    async () => {
      const project = projects.find((item) => item.id === "sharibako");
      const docs = chains[project.id].documents;
      const seed = docs.find((doc) => doc.slot === 1);
      const design = docs.find((doc) => doc.slot === 2);
      const overview = docs.find((doc) => doc.slot === 4);
      const hos = docs.filter((doc) => doc.group === "ho");
      await page.locator(".hero .primary").click();
      const panel = page.getByRole("tabpanel");
      assert.equal(await panel.getAttribute("id"), "record-sharibako");
      const frame = panel.frameLocator("iframe");
      const checkOpen = async (doc) => {
        await frame.getByRole("heading", { level: 1, name: doc.title, exact: true }).waitFor();
        assert.ok((await frame.locator("#snapshot").textContent()).trim().length > 20);
        assert.equal(
          await frame.getByRole("link", { name: /Original on GitHub/ }).getAttribute("href"),
          doc.source,
        );
      };
      await checkOpen(seed);
      for (const doc of [design, overview, hos[0]]) {
        await panel.locator(`a.kx-stage[data-slot="${doc.slot}"]`).click();
        await checkOpen(doc);
      }
      await panel.getByLabel("Ho document", { exact: true }).selectOption({ index: 1 });
      await checkOpen(hos[1]);
      await checkpoint();
      await page.reload();
      await checkOpen(hos[1]);
    },
  );

  await t.test(
    "public amendments and overview-only steps keep their place in the chain",
    async () => {
      const panel = page.getByRole("tabpanel");
      await panel.locator('.kx-stage[data-slot="2"]').click();
      const amendments = chains.sharibako.documents.filter((doc) => doc.slot === 2);
      await panel.getByRole("combobox", { name: "Design document" }).selectOption(amendments[1].id);
      await panel
        .frameLocator("iframe")
        .getByRole("heading", { level: 1, name: amendments[1].title, exact: true })
        .waitFor();
      await panel.locator('.kx-stage[data-slot="5"]').click();
      await panel.locator(".kx-planned summary").click();
      assert.equal(await panel.locator(".kx-planned li").count(), chains.sharibako.planned.length);
      await page.getByRole("tab", { name: "m4Bookmaker", exact: true }).click();
      assert.equal(await panel.locator(".kx-missing").count(), 5);
      assert.equal(await panel.locator("a.kx-stage").count(), 1);
      await panel
        .frameLocator("iframe")
        .getByRole("heading", { level: 1, name: chains.m4bmaker.documents[0].title, exact: true })
        .waitFor();
    },
  );

  await t.test("every project links its displayed facts to public source revisions", async () => {
    assert.equal(await page.getByRole("tab").count(), projects.length);
    for (const entry of projects) {
      await page.getByRole("tab", { name: entry.name, exact: true }).click();
      const record = page.getByRole("tabpanel");
      await record.getByRole("link", { name: "Project record", exact: true }).click();
      assert.equal(await record.locator("h3").first().textContent(), entry.name);
      assert.ok((await record.textContent()).includes(entry.updated));
      assert.equal(
        await record.locator(".kx-facts a").getAttribute("href"),
        `${entry.repository}/commit/${entry.revision}`,
      );
      assert.equal(await record.locator(".kx-session-fields").count(), entry.stage ? 1 : 0);
      await record.locator(".kx-sources summary").click();
      const links = await record
        .locator(".kx-sources a")
        .evaluateAll((items) => items.map((a) => a.href));
      assert.deepEqual(
        links,
        entry.sources.map((s) => s.url),
      );
      for (const link of links)
        assert.match(
          link,
          /^https:\/\/github\.com\/sageframe-no-kaji\/[\w-]+\/(?:commit|blob)\/[a-f0-9]{40}/,
        );
    }
  });

  await t.test("keyboard selection, direct links and phone layout", async () => {
    await page.getByRole("tab", { selected: true }).press("Home");
    await page.getByRole("tab", { selected: true }).press("ArrowUp");
    assert.equal(
      await page.getByRole("tabpanel").getAttribute("id"),
      `record-${projects.at(-1).id}`,
    );
    await page.getByRole("tab", { selected: true }).press("ArrowDown");
    await page.getByRole("tab", { selected: true }).press("End");
    await page.getByRole("tab", { selected: true }).press("Space");
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      );
      if (width < 600) {
        await page.locator("#kx-choice").selectOption("record-star-actually");
        assert.equal(await page.getByRole("tabpanel").getAttribute("id"), "record-star-actually");
      }
    }
    await page.goto(`${url}/#record-sharibako`);
    assert.equal(await page.getByRole("tabpanel").getAttribute("id"), "record-sharibako");
  });

  await t.test(
    "full source loads on request and the offline excerpt survives a failure",
    async () => {
      const project = projects.find((entry) => entry.id === "sharibako");
      const doc = chains.sharibako.documents.find((entry) => entry.excerpt);
      const raw = `https://raw.githubusercontent.com/${project.repository.slice("https://github.com/".length)}/${project.revision}/${doc.path}`;
      const sample =
        "---\ntitle: Public source\n---\n# Build objective\n\nRead the [design](design.md).\n\n![drawing](figure.png)";
      let requests = 0;
      await page.route(raw, async (route) => {
        requests++;
        if (requests === 1) return route.fulfill({ status: 503, body: "Unavailable" });
        return route.fulfill({ contentType: "text/plain", body: sample });
      });
      await checkpoint();
      await page.goto(`${url}/documents/sharibako/${doc.id}.html`);
      const toggle = page.getByRole("button", { name: "Read full document" });
      assert.equal(requests, 0);
      const excerpt = await page.locator("#snapshot").textContent();
      await toggle.click();
      await page.getByRole("status").filter({ hasText: "excerpt is still shown" }).waitFor();
      assert.equal(await page.locator("#snapshot").textContent(), excerpt);
      // This failed response belongs to the simulated outage above.
      assert.equal(faults.pop(), raw);
      await toggle.click();
      await page.locator("#full-text").getByText("Build objective").waitFor();
      assert.match(
        await page.locator("#full-text a").getAttribute("href"),
        /github.com\/sageframe-no-kaji\/sharibako\/blob\//,
      );
      assert.equal(await page.locator("#full-text img").count(), 0);
      await page.getByText("Document metadata", { exact: true }).click();
      assert.match(await page.locator("#full-text pre").textContent(), /Public source/);
      await page.getByRole("button", { name: "Return to excerpt" }).click();
      assert.equal(await page.locator("#snapshot").textContent(), excerpt);
      await toggle.click();
      assert.equal(requests, 2);
      await page.unroute(raw);
      await checkpoint();
      await page.goto(url);
    },
  );

  await t.test("both dashboard photographs enlarge and close", async () => {
    for (const [i, link] of (await page.locator(".image-open").all()).entries()) {
      await link.click();
      const dialog = page.getByRole("dialog");
      assert.ok(await dialog.isVisible());
      assert.ok(
        await dialog.locator("img").evaluate(async (image) => {
          await image.decode();
          return image.naturalWidth > 1000;
        }),
      );
      if (i === 0) await page.keyboard.press("Escape");
      else await dialog.getByRole("button").click();
      assert.equal(await dialog.count(), 0);
    }
    await page.locator(".image-open").first().click();
    await page.mouse.click(0, 0);
    assert.equal(await page.getByRole("dialog").count(), 0);
  });

  await t.test("desktop and phone accessibility checks", async () => {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(`${url}/#chain-sharibako`);
      await page.getByRole("tabpanel").frameLocator("iframe").locator("#snapshot").waitFor();
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        result.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
        [],
      );
    }
  });

  await t.test("offline file and script-free reading", async () => {
    const file = pathToFileURL(resolve(out, "index.html")).href;
    const direct = await browser.newPage();
    await direct.goto(`${file}#record-m4bmaker`);
    assert.equal(await direct.getByRole("tabpanel").getAttribute("id"), "record-m4bmaker");
    await direct.getByRole("tab", { name: "Sharibako" }).click();
    assert.equal(await direct.getByRole("tabpanel").getAttribute("id"), "record-sharibako");
    await direct.goto(`${file}#chain-sharibako`);
    await direct.getByRole("tabpanel").frameLocator("iframe").locator("#snapshot").waitFor();
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(file);
    for (const article of await plain.locator(".kx-record").all())
      assert.ok(await article.isVisible());
    const firstHo = chains.sharibako.documents.find((doc) => doc.group === "ho");
    const localHo = `./documents/sharibako/${firstHo.id}.html`;
    assert.ok((await plain.locator(`a[href="${localHo}"]`).count()) >= 1);
    await plain.goto(new URL(localHo, file).href);
    assert.equal(await plain.locator("h1").textContent(), firstHo.title);
    await plain.goto(file);
    for (const image of await plain.locator("figure img").all()) {
      const src = await image.getAttribute("src");
      assert.ok((await stat(fileURLToPath(new URL(src, file)))).size > 0);
    }
    await plain.close();
    await direct.close();
  });

  await t.test("browser scripts exceed the 90 percent line coverage floor", async () => {
    const map = libCoverage.createCoverageMap({});
    const scripts = [...coverage, ...(await page.coverage.stopJSCoverage())];
    for (const script of scripts.filter(
      (s) =>
        s.url.startsWith(`${url}/assets/`) && s.url.endsWith(".js") && !s.url.includes("/vendor/"),
    )) {
      const filename = resolve(out, new URL(script.url).pathname.slice(1));
      const converter = v8ToIstanbul(filename, 0, { source: script.source });
      await converter.load();
      converter.applyCoverage(script.functions);
      map.merge(converter.toIstanbul());
    }
    assert.equal(map.files().length, 3);
    const lines = map.getCoverageSummary().lines;
    t.diagnostic(`Browser script line coverage ${lines.pct}% (${lines.covered}/${lines.total})`);
    for (const file of map.files()) {
      const fileCoverage = map.fileCoverageFor(file);
      t.diagnostic(`${file.split("/").at(-1)}: ${fileCoverage.toSummary().lines.pct}%`);
    }
    assert.ok(lines.pct >= 90);
  });
  assert.deepEqual(faults, []);
});
